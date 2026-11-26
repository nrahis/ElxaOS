// =================================
// NOTEPAD — FULL REWRITE
// =================================
// Rich text editor with menu bar, formatting ribbon, find & replace,
// zoom, alignment, lists, and proper file management.
// Uses native contenteditable commands to preserve the browser editing history.

class NotepadProgram {
    constructor(windowManager, fileSystem, eventBus) {
        this.windowManager = windowManager;
        this.fileSystem = fileSystem;
        this.eventBus = eventBus;
        this.documentCounter = 0;

        // Per-window state keyed by windowId
        this.docs = new Map();
        this.eventBus.on('window.closed', ({ id }) => {
            const doc = this.docs.get(id);
            if (!doc) return;
            doc.listeners.abort();
            this.docs.delete(id);
        });

        // Fonts & sizes available in dropdowns
        this.fonts = [
            'Arial', 'Arial Black', 'Brush Script MT', 'Calibri', 'Cambria',
            'Comic Sans MS', 'Consolas', 'Copperplate', 'Courier New',
            'Cursive', 'Fantasy', 'Garamond', 'Georgia', 'Helvetica',
            'Impact', 'Ink Free', 'Lucida Console', 'Lucida Handwriting',
            'Lucida Sans', 'Monospace', 'Palatino Linotype', 'Papyrus',
            'Segoe UI', 'Segoe Print', 'Segoe Script', 'Tahoma',
            'Times New Roman', 'Trebuchet MS', 'Verdana'
        ];
        this.sizes = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72];

        this.colors = [
            { n: 'Black',  v: '#000000' }, { n: 'Dark Red',   v: '#8B0000' },
            { n: 'Red',    v: '#FF0000' }, { n: 'Orange',     v: '#FFA500' },
            { n: 'Yellow', v: '#FFD700' }, { n: 'Green',      v: '#008000' },
            { n: 'Teal',   v: '#008080' }, { n: 'Blue',       v: '#0000FF' },
            { n: 'Purple', v: '#800080' }, { n: 'Pink',       v: '#FF69B4' },
            { n: 'Brown',  v: '#8B4513' }, { n: 'Gray',       v: '#808080' },
            { n: 'Silver', v: '#C0C0C0' }, { n: 'White',      v: '#FFFFFF' },
            { n: 'Cyan',   v: '#00FFFF' }, { n: 'Lime',       v: '#00FF00' }
        ];
    }

    // ===========================
    // LAUNCH & WINDOW CREATION
    // ===========================

    launch(content = '', filename = null, path = null) {
        this.documentCounter++;
        const wid = 'notepad-' + Date.now() + '-' + this.documentCounter;
        const title = filename || ('Untitled ' + this.documentCounter);

        this.docs.set(wid, {
            filename: filename,
            path: path || ['root', 'Documents'],
            saved: !!filename,
            dirty: false,
            editRevision: 0,
            hasFormatting: false,
            zoom: 100,
            listeners: new AbortController(),
            caret: null,
            pendingSize: null,
            redoSizes: []
        });

        const html = this._buildUI(wid);
        this.windowManager.createWindow(
            wid,
            ElxaIcons.render('notepad', 'ui') + ' ' + ElxaUI.escapeText(title),
            html,
            { width: '920px', height: '680px', x: '60px', y: '40px', beforeClose: () => this._confirmClose(wid) }
        );

        this._bind(wid);
        if (content) this._loadContent(wid, content);
        this._updateStatusBar(wid);

        // Focus editor
        const el = this._el(wid);
        if (el) el.querySelector('.np-editor').focus();
        this._updateToolbar(wid);

        return wid;
    }

    // Open a file from the filesystem (called externally, e.g. from file manager)
    openFile(filename, path) {
        const filePath = path || ['root', 'Documents'];
        const file = this.fileSystem.getFile(filePath, filename);
        if (!file) {
            ElxaUI.showMessage('File not found: ' + filename, 'error');
            return;
        }
        this.launch(file.content || '', filename, [...filePath]);
    }

    // ===========================
    // UI BUILDER
    // ===========================

    _buildUI(wid) {
        const fontOpts = this.fonts.map(f =>
            '<option value="' + f + '"' + (f === 'Arial' ? ' selected' : '') + '>' + f + '</option>'
        ).join('');

        const sizeOpts = this.sizes.map(s =>
            '<option value="' + s + '"' + (s === 14 ? ' selected' : '') + '>' + s + '</option>'
        ).join('');

        const colorSwatches = this.colors.map(c =>
            '<div class="np-swatch" data-color="' + c.v + '" style="background:' + c.v + (c.v === '#FFFFFF' ? ';border:1px solid #ccc' : '') + '" title="' + c.n + '"></div>'
        ).join('');

        const hlSwatches = '<div class="np-swatch" data-color="transparent" style="background:#fff;border:1px solid #999" title="None">\u00D7</div>' +
            this.colors.filter(c => c.v !== '#000000').map(c =>
                '<div class="np-swatch" data-color="' + c.v + '" style="background:' + c.v + '" title="' + c.n + '"></div>'
            ).join('');

        return '<div class="np-wrap" data-wid="' + wid + '">' +

            // ---- Menu Bar ----
            '<div class="np-menubar">' +
                '<div class="np-menu" data-menu="file"><span class="np-menu-label">File</span>' +
                    '<div class="np-dropdown">' +
                        '<div class="np-menu-item" data-action="new">' + ElxaIcons.renderAction('new-file') + ' New</div>' +
                        '<div class="np-menu-item" data-action="open">' + ElxaIcons.renderAction('open') + ' Open\u2026</div>' +
                        '<div class="np-menu-sep"></div>' +
                        '<div class="np-menu-item" data-action="save">' + ElxaIcons.renderAction('save') + ' Save<span class="np-shortcut">Ctrl+S</span></div>' +
                        '<div class="np-menu-item" data-action="saveas">' + ElxaIcons.renderAction('save') + ' Save As\u2026</div>' +
                        '<div class="np-menu-sep"></div>' +
                        '<div class="np-menu-item" data-action="export"><span class="mdi mdi-export"></span> Export\u2026</div>' +
                    '</div>' +
                '</div>' +
                '<div class="np-menu" data-menu="edit"><span class="np-menu-label">Edit</span>' +
                    '<div class="np-dropdown">' +
                        '<div class="np-menu-item" data-action="undo">' + ElxaIcons.renderAction('undo') + ' Undo<span class="np-shortcut">Ctrl+Z</span></div>' +
                        '<div class="np-menu-item" data-action="redo">' + ElxaIcons.renderAction('redo') + ' Redo<span class="np-shortcut">Ctrl+Y</span></div>' +
                        '<div class="np-menu-sep"></div>' +
                        '<div class="np-menu-item" data-action="find">' + ElxaIcons.renderAction('search') + ' Find & Replace<span class="np-shortcut">Ctrl+H</span></div>' +
                        '<div class="np-menu-sep"></div>' +
                        '<div class="np-menu-item" data-action="selectall">Select All<span class="np-shortcut">Ctrl+A</span></div>' +
                    '</div>' +
                '</div>' +
                '<div class="np-menu" data-menu="format"><span class="np-menu-label">Format</span>' +
                    '<div class="np-dropdown">' +
                        '<div class="np-menu-item" data-action="bold">' + ElxaIcons.renderAction('bold') + ' Bold<span class="np-shortcut">Ctrl+B</span></div>' +
                        '<div class="np-menu-item" data-action="italic">' + ElxaIcons.renderAction('italic') + ' Italic<span class="np-shortcut">Ctrl+I</span></div>' +
                        '<div class="np-menu-item" data-action="underline">' + ElxaIcons.renderAction('underline') + ' Underline<span class="np-shortcut">Ctrl+U</span></div>' +
                        '<div class="np-menu-item" data-action="strikethrough">Strikethrough</div>' +
                    '</div>' +
                '</div>' +
                '<div class="np-menu" data-menu="view"><span class="np-menu-label">View</span>' +
                    '<div class="np-dropdown">' +
                        '<div class="np-menu-item" data-action="zoomin">Zoom In<span class="np-shortcut">Ctrl++</span></div>' +
                        '<div class="np-menu-item" data-action="zoomout">Zoom Out<span class="np-shortcut">Ctrl+-</span></div>' +
                        '<div class="np-menu-item" data-action="zoomreset">Reset Zoom<span class="np-shortcut">Ctrl+0</span></div>' +
                    '</div>' +
                '</div>' +
            '</div>' +

            // ---- Formatting Ribbon ----
            '<div class="np-ribbon">' +
                // Font group
                '<div class="np-rgroup">' +
                    '<select class="np-font-sel" title="Font" onmousedown="event.stopPropagation()">' + fontOpts + '</select>' +
                    '<select class="np-size-sel" title="Size" onmousedown="event.stopPropagation()">' + sizeOpts + '</select>' +
                '</div>' +

                '<div class="np-rsep"></div>' +

                // Style group
                '<div class="np-rgroup">' +
                    '<button class="np-rbtn np-fmt-bold" data-cmd="bold" title="Bold (Ctrl+B)" onmousedown="event.preventDefault()">' + ElxaIcons.renderAction('bold') + '</button>' +
                    '<button class="np-rbtn np-fmt-italic" data-cmd="italic" title="Italic (Ctrl+I)" onmousedown="event.preventDefault()">' + ElxaIcons.renderAction('italic') + '</button>' +
                    '<button class="np-rbtn np-fmt-underline" data-cmd="underline" title="Underline (Ctrl+U)" onmousedown="event.preventDefault()">' + ElxaIcons.renderAction('underline') + '</button>' +
                    '<button class="np-rbtn np-fmt-strike" data-cmd="strikethrough" title="Strikethrough" onmousedown="event.preventDefault()"><span class="mdi mdi-format-strikethrough"></span></button>' +
                '</div>' +

                '<div class="np-rsep"></div>' +

                // Color group
                '<div class="np-rgroup">' +
                    '<div class="np-color-wrap">' +
                        '<button class="np-rbtn np-text-color-btn" title="Text Color" onmousedown="event.preventDefault()">' + ElxaIcons.renderAction('text-color') + '</button>' +
                        '<div class="np-palette np-text-palette">' + colorSwatches + '</div>' +
                    '</div>' +
                    '<div class="np-color-wrap">' +
                        '<button class="np-rbtn np-hl-color-btn" title="Highlight" onmousedown="event.preventDefault()">' + ElxaIcons.renderAction('highlight') + '</button>' +
                        '<div class="np-palette np-hl-palette">' + hlSwatches + '</div>' +
                    '</div>' +
                '</div>' +

                '<div class="np-rsep"></div>' +

                // Alignment group
                '<div class="np-rgroup">' +
                    '<button class="np-rbtn np-align-left active" data-align="justifyLeft" title="Align Left" onmousedown="event.preventDefault()"><span class="mdi mdi-format-align-left"></span></button>' +
                    '<button class="np-rbtn np-align-center" data-align="justifyCenter" title="Center" onmousedown="event.preventDefault()"><span class="mdi mdi-format-align-center"></span></button>' +
                    '<button class="np-rbtn np-align-right" data-align="justifyRight" title="Align Right" onmousedown="event.preventDefault()"><span class="mdi mdi-format-align-right"></span></button>' +
                    '<button class="np-rbtn np-align-justify" data-align="justifyFull" title="Justify" onmousedown="event.preventDefault()"><span class="mdi mdi-format-align-justify"></span></button>' +
                '</div>' +

                '<div class="np-rsep"></div>' +

                // List group
                '<div class="np-rgroup">' +
                    '<button class="np-rbtn" data-cmd="insertUnorderedList" title="Bullet List" onmousedown="event.preventDefault()"><span class="mdi mdi-format-list-bulleted"></span></button>' +
                    '<button class="np-rbtn" data-cmd="insertOrderedList" title="Numbered List" onmousedown="event.preventDefault()"><span class="mdi mdi-format-list-numbered"></span></button>' +
                '</div>' +
            '</div>' +

            // ---- Find & Replace Bar (hidden by default) ----
            '<div class="np-findbar" style="display:none">' +
                '<div class="np-find-row">' +
                    '<label>Find:</label>' +
                    '<input type="text" class="np-find-input" placeholder="Search text\u2026">' +
                    '<button class="np-find-btn" data-faction="findprev" title="Previous">\u25C0</button>' +
                    '<button class="np-find-btn" data-faction="findnext" title="Next">\u25B6</button>' +
                    '<span class="np-find-count"></span>' +
                '</div>' +
                '<div class="np-find-row">' +
                    '<label>Replace:</label>' +
                    '<input type="text" class="np-replace-input" placeholder="Replace with\u2026">' +
                    '<button class="np-find-btn" data-faction="replace">Replace</button>' +
                    '<button class="np-find-btn" data-faction="replaceall">Replace All</button>' +
                    '<button class="np-find-close" data-faction="closefind" title="Close">\u2715</button>' +
                '</div>' +
            '</div>' +

            // ---- Editor ----
            '<div class="np-editor-wrap">' +
                '<div class="np-editor" contenteditable="true" spellcheck="false" data-wid="' + wid + '"></div>' +
            '</div>' +

            // ---- Status Bar ----
            '<div class="np-statusbar">' +
                '<span class="np-status-left">Ready</span>' +
                '<span class="np-status-counts">Words: 0 &nbsp;|&nbsp; Chars: 0 &nbsp;|&nbsp; Lines: 1</span>' +
                '<span class="np-status-zoom">' +
                    '<button class="np-zoom-btn" data-action="zoomout" title="Zoom Out">\u2212</button>' +
                    '<span class="np-zoom-level">100%</span>' +
                    '<button class="np-zoom-btn" data-action="zoomin" title="Zoom In">+</button>' +
                '</span>' +
            '</div>' +

        '</div>';
    }

    // ===========================
    // HELPERS
    // ===========================

    _el(wid) {
        return document.querySelector('.np-wrap[data-wid="' + wid + '"]');
    }

    _editor(wid) {
        const w = this._el(wid);
        return w ? w.querySelector('.np-editor') : null;
    }

    _doc(wid) {
        return this.docs.get(wid);
    }

    _widFromEl(el) {
        const wrap = el.closest('.np-wrap');
        return wrap ? wrap.dataset.wid : null;
    }

    // ===========================
    // EVENT BINDING
    // ===========================

    _bind(wid) {
        const wrap = this._el(wid);
        if (!wrap) return;
        const editor = wrap.querySelector('.np-editor');
        const doc = this._doc(wid);

        // ---- Menu bar ----
        wrap.querySelectorAll('.np-menu').forEach(menu => {
            const label = menu.querySelector('.np-menu-label');
            const dd = menu.querySelector('.np-dropdown');
            label.addEventListener('click', (e) => {
                e.stopPropagation();
                // Close all other menus
                wrap.querySelectorAll('.np-dropdown.open').forEach(d => {
                    if (d !== dd) d.classList.remove('open');
                });
                dd.classList.toggle('open');
            });
        });

        document.addEventListener('click', (event) => {
            const menu = event.target.closest('.np-menu');
            wrap.querySelectorAll('.np-dropdown.open').forEach(open => {
                if (!menu?.contains(open)) open.classList.remove('open');
            });
            const palette = event.target.closest('.np-color-wrap');
            wrap.querySelectorAll('.np-palette.open').forEach(open => {
                if (!palette?.contains(open)) open.classList.remove('open');
            });
        }, { signal: doc.listeners.signal });

        // Keep the last selection in this note when a ribbon control takes focus.
        editor.addEventListener('blur', () => {
            const range = this._editorRange(editor);
            if (range) doc.caret = range.cloneRange();
        });
        wrap.querySelectorAll('.np-menu-label, .np-menu-item, .np-swatch').forEach(item => {
            item.addEventListener('mousedown', event => event.preventDefault());
        });

        // Menu item clicks
        wrap.querySelectorAll('.np-menu-item').forEach(item => {
            item.addEventListener('click', () => {
                wrap.querySelectorAll('.np-dropdown.open').forEach(d => d.classList.remove('open'));
                this._handleAction(wid, item.dataset.action);
            });
        });

        // ---- Ribbon: format buttons ----
        wrap.querySelectorAll('.np-rbtn[data-cmd]').forEach(btn => {
            btn.addEventListener('click', () => {
                this._execCmd(wid, btn.dataset.cmd);
            });
        });

        // ---- Ribbon: alignment ----
        wrap.querySelectorAll('.np-rbtn[data-align]').forEach(btn => {
            btn.addEventListener('click', () => {
                this._execCmd(wid, btn.dataset.align);
            });
        });

        const fontSel = wrap.querySelector('.np-font-sel');
        fontSel.addEventListener('change', () => this._execCmd(wid, 'fontName', fontSel.value));
        const sizeSel = wrap.querySelector('.np-size-sel');
        sizeSel.addEventListener('change', () => this._setFontSize(wid, Number(sizeSel.value)));

        this._bindPalette(wrap, '.np-text-color-btn', '.np-text-palette',
            color => this._execCmd(wid, 'foreColor', color));
        this._bindPalette(wrap, '.np-hl-color-btn', '.np-hl-palette',
            color => this._execCmd(wid, 'hiliteColor', color));

        // ---- Editor events ----
        editor.addEventListener('beforeinput', event => {
            if (event.inputType === 'historyUndo') this._rememberSizesForUndo(wid);
        });
        editor.addEventListener('input', (event) => {
            if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
                this._syncHistorySizes(wid, event.inputType);
                doc.pendingSize = null;
            } else {
                doc.redoSizes.length = 0;
            }
            if (doc.bulkEditing) return;
            if (doc.pendingSize && event.inputType?.startsWith('insert')) {
                if (this._finishFontSize(editor, doc.pendingSize)) doc.pendingSize = null;
                else if (event.inputType === 'insertParagraph' || event.inputType === 'insertLineBreak') {
                    const caret = this._editorRange(editor);
                    if (caret) doc.pendingSize.range = caret.cloneRange();
                }
            }
            this._markDirty(wid);
            this._updateStatusBar(wid);
        });

        editor.addEventListener('mouseup', () => this._updateToolbar(wid));
        editor.addEventListener('keyup', () => this._updateToolbar(wid));

        editor.addEventListener('keydown', (e) => this._onKeyDown(e, wid));

        editor.addEventListener('paste', (e) => {
            e.preventDefault();
            const text = e.clipboardData.getData('text/plain');
            document.execCommand('insertText', false, text);
            this._markDirty(wid);
        });

        // ---- Find bar ----
        wrap.querySelectorAll('[data-faction]').forEach(btn => {
            btn.addEventListener('click', () => this._handleFind(wid, btn.dataset.faction));
        });
        const findInput = wrap.querySelector('.np-find-input');
        findInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                this._handleFind(wid, e.shiftKey ? 'findprev' : 'findnext');
            }
            if (e.key === 'Escape') this._handleFind(wid, 'closefind');
        });
        const replaceInput = wrap.querySelector('.np-replace-input');
        replaceInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this._handleFind(wid, 'closefind');
        });

        // ---- Status bar zoom buttons ----
        wrap.querySelectorAll('.np-zoom-btn').forEach(btn => {
            btn.addEventListener('click', () => this._handleAction(wid, btn.dataset.action));
        });

        // ---- Font preview: render each option in its own typeface ----
        fontSel.querySelectorAll('option').forEach(opt => {
            opt.style.fontFamily = opt.value;
        });
    }

    _bindPalette(wrap, btnSel, paletteSel, onPick) {
        const btn = wrap.querySelector(btnSel);
        const palette = wrap.querySelector(paletteSel);

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = palette.classList.contains('open');
            // Close all palettes first
            wrap.querySelectorAll('.np-palette.open').forEach(p => p.classList.remove('open'));
            if (!isOpen) palette.classList.add('open');
        });

        palette.addEventListener('click', (e) => {
            const swatch = e.target.closest('.np-swatch');
            if (!swatch) return;
            onPick(swatch.dataset.color);
            palette.classList.remove('open');
        });
    }

    _editorRange(editor) {
        const sel = window.getSelection();
        if (!sel.rangeCount) return null;
        const range = sel.getRangeAt(0);
        return editor.contains(range.commonAncestorContainer) ? range : null;
    }

    _focusEditor(wid) {
        const editor = this._editor(wid);
        const range = this._editorRange(editor) || this._doc(wid).caret;
        editor.focus({ preventScroll: true });
        const current = this._editorRange(editor);
        if (range && editor.contains(range.commonAncestorContainer) &&
            (!current || current.compareBoundaryPoints(Range.START_TO_START, range) ||
                current.compareBoundaryPoints(Range.END_TO_END, range))) {
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
        }
        return this._editorRange(editor);
    }

    _execCmd(wid, cmd, val) {
        this._focusEditor(wid);
        if (cmd === 'undo') this._rememberSizesForUndo(wid);
        document.execCommand(cmd, false, val ?? null);
        if (cmd === 'undo') this._doc(wid).beforeUndo = null;
        this._updateToolbar(wid);
    }

    // Native redo can replay the browser's seven-size attribute on a reused font
    // element. Remember just the exact sizes an undo actually changed.
    _rememberSizesForUndo(wid) {
        const before = new Map();
        for (const font of this._editor(wid).querySelectorAll('font[style]')) {
            if (font.style.fontSize) before.set(font, font.style.fontSize);
        }
        this._doc(wid).beforeUndo = before;
    }

    _syncHistorySizes(wid, type) {
        const doc = this._doc(wid);
        const editor = this._editor(wid);
        if (type === 'historyUndo') {
            const changed = doc.beforeUndo || new Map();
            for (const [font, size] of changed) {
                if (font.style.fontSize === size && editor.contains(font)) changed.delete(font);
            }
            doc.redoSizes.push(changed);
            doc.beforeUndo = null;
        } else {
            for (const [font, size] of doc.redoSizes.pop() || []) {
                if (!editor.contains(font)) continue;
                font.style.fontSize = size;
                font.removeAttribute('size');
            }
        }
    }

    _setFontSize(wid, px) {
        const editor = this._editor(wid);
        const range = this._focusEditor(wid);
        if (!range || !this.sizes.includes(px)) return;
        const doc = this._doc(wid);
        const collapsed = range.collapsed;
        const node = range.startContainer;
        const element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
        // Use a distinguishable native size so the browser handles selections,
        // lists and undo. Convert its generated font runs to the exact pixel size.
        const marker = getComputedStyle(element).fontSize === '48px' ? '1' : '7';
        doc.pendingSize = null;
        if (!document.execCommand('fontSize', false, marker)) return;
        if (collapsed) {
            doc.pendingSize = { px, marker, range: this._editorRange(editor).cloneRange() };
        } else {
            this._finishFontSize(editor, { px, marker });
        }
        this._updateToolbar(wid);
    }

    _finishFontSize(editor, { px, marker }) {
        const runs = editor.querySelectorAll('font[size="' + marker + '"]');
        for (const run of runs) {
            run.style.fontSize = px + 'px';
            run.removeAttribute('size');
        }
        return runs.length > 0;
    }

    // ===========================
    // KEYBOARD HANDLER    // ===========================
    // KEYBOARD HANDLER
    // ===========================

    _onKeyDown(e, wid) {
        if (e.key === 'Tab') {
            e.preventDefault();
            document.execCommand('insertText', false, '    ');
            return;
        }

        if (e.ctrlKey || e.metaKey) {
            switch (e.key.toLowerCase()) {
                case 'b': e.preventDefault(); this._execCmd(wid, 'bold'); break;
                case 'i': e.preventDefault(); this._execCmd(wid, 'italic'); break;
                case 'u': e.preventDefault(); this._execCmd(wid, 'underline'); break;
                case 's': e.preventDefault(); this._handleAction(wid, 'save'); break;
                case 'h': e.preventDefault(); this._handleAction(wid, 'find'); break;
                case '=': case '+': e.preventDefault(); this._handleAction(wid, 'zoomin'); break;
                case '-': e.preventDefault(); this._handleAction(wid, 'zoomout'); break;
                case '0': e.preventDefault(); this._handleAction(wid, 'zoomreset'); break;
            }
        }
    }

    // ===========================
    // ACTION DISPATCHER
    // ===========================

    _handleAction(wid, action) {
        switch (action) {
            case 'new':           this.launch(); break;
            case 'open':          this._showOpenDialog(wid); break;
            case 'save':          this._save(wid); break;
            case 'saveas':        this._showSaveAsDialog(wid); break;
            case 'export':        this._showExportDialog(wid); break;
            case 'undo':          this._execCmd(wid, 'undo'); break;
            case 'redo':          this._execCmd(wid, 'redo'); break;
            case 'find':          this._toggleFind(wid); break;
            case 'selectall':     this._selectAll(wid); break;
            case 'bold':          this._execCmd(wid, 'bold'); break;
            case 'italic':        this._execCmd(wid, 'italic'); break;
            case 'underline':     this._execCmd(wid, 'underline'); break;
            case 'strikethrough': this._execCmd(wid, 'strikeThrough'); break;
            case 'zoomin':        this._zoom(wid, 10); break;
            case 'zoomout':       this._zoom(wid, -10); break;
            case 'zoomreset':     this._zoom(wid, 0); break;
        }
    }

    // ===========================
    // TOOLBAR STATE UPDATE
    // ===========================

    _updateToolbar(wid) {
        const wrap = this._el(wid);
        if (!wrap) return;
        const editor = wrap.querySelector('.np-editor');
        const sel = window.getSelection();
        if (sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (!editor.contains(range.startContainer)) return;

        let node = range.startContainer;
        if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
        const cs = window.getComputedStyle(node);

        // Bold / Italic / Underline / Strikethrough
        const isBold = document.queryCommandState('bold');
        const isItalic = document.queryCommandState('italic');
        const isUnder = document.queryCommandState('underline');
        const isStrike = document.queryCommandState('strikeThrough');

        wrap.querySelector('.np-fmt-bold').classList.toggle('active', isBold);
        wrap.querySelector('.np-fmt-italic').classList.toggle('active', isItalic);
        wrap.querySelector('.np-fmt-underline').classList.toggle('active', isUnder);
        wrap.querySelector('.np-fmt-strike').classList.toggle('active', isStrike);

        // Font family
        const family = (document.queryCommandValue('fontName') || cs.fontFamily)
            .split(',')[0].replace(/["']/g, '').trim();
        wrap.querySelector('.np-font-sel').value =
            this.fonts.find(font => font.toLowerCase() === family.toLowerCase()) || '';

        const doc = this._doc(wid);
        const pending = doc.pendingSize;
        if (pending && (!range.collapsed || range.compareBoundaryPoints(Range.START_TO_START, pending.range))) {
            doc.pendingSize = null;
        }
        const px = doc.pendingSize?.px ?? parseFloat(cs.fontSize);
        const snapped = this.sizes.reduce((prev, curr) =>
            Math.abs(curr - px) < Math.abs(prev - px) ? curr : prev
        );
        wrap.querySelector('.np-size-sel').value = snapped;

        // Alignment
        const align = cs.textAlign;
        wrap.querySelectorAll('.np-rbtn[data-align]').forEach(b => b.classList.remove('active'));
        if (align === 'center') wrap.querySelector('.np-align-center').classList.add('active');
        else if (align === 'right') wrap.querySelector('.np-align-right').classList.add('active');
        else if (align === 'justify') wrap.querySelector('.np-align-justify').classList.add('active');
        else wrap.querySelector('.np-align-left').classList.add('active');

        // Text color indicator
        wrap.querySelector('.np-text-color-btn').style.borderBottomColor = cs.color;
    }

    // ===========================
    // STATUS BAR
    // ===========================

    _updateStatusBar(wid) {
        const wrap = this._el(wid);
        if (!wrap) return;
        const editor = wrap.querySelector('.np-editor');
        const text = editor.innerText || '';
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;
        const chars = text.length;
        const lines = text.split('\n').length;

        wrap.querySelector('.np-status-counts').textContent =
            'Words: ' + words + '  |  Chars: ' + chars + '  |  Lines: ' + lines;
    }

    // ===========================
    // ZOOM
    // ===========================

    _zoom(wid, delta) {
        const doc = this._doc(wid);
        if (!doc) return;
        const editor = this._editor(wid);
        const wrap = this._el(wid);
        if (!editor || !wrap) return;

        if (delta === 0) {
            doc.zoom = 100;
        } else {
            doc.zoom = Math.max(50, Math.min(250, doc.zoom + delta));
        }

        editor.style.transform = 'scale(' + (doc.zoom / 100) + ')';
        editor.style.transformOrigin = 'top left';
        // Adjust width so text reflows properly
        editor.style.width = (10000 / doc.zoom) + '%';

        wrap.querySelector('.np-zoom-level').textContent = doc.zoom + '%';
    }

    // ===========================
    // DIRTY / TITLE MANAGEMENT
    // ===========================

    _markDirty(wid) {
        const doc = this._doc(wid);
        if (!doc) return;
        doc.editRevision++;
        if (doc.dirty) return;
        doc.dirty = true;
        doc.saved = false;
        this._updateTitle(wid);
    }

    _updateTitle(wid) {
        const doc = this._doc(wid);
        if (!doc) return;
        const winEl = document.getElementById('window-' + wid);
        if (!winEl) return;
        const titleEl = winEl.querySelector('.window-title');
        const name = doc.filename || ('Untitled ' + wid.split('-').pop());
        titleEl.innerHTML = ElxaIcons.render('notepad', 'ui') + ' ' + ElxaUI.escapeText(name) + (doc.saved ? '' : '*');
    }

    // ===========================
    // CONTENT LOAD
    // ===========================

    _loadContent(wid, content) {
        const editor = this._editor(wid);
        if (!editor) return;
        const doc = this._doc(wid);

        if (/\.(ps1|bat)$/i.test(doc.filename || '') || (doc.path[1] === window.elxaOS?.serviceUsb?.name && /\.txt$/i.test(doc.filename))) {
            editor.innerText = content;
            this._updateStatusBar(wid);
            return;
        }

        // Try .enote JSON wrapper first
        if (content.trimStart().startsWith('{')) {
            try {
                const parsed = JSON.parse(content);
                if (parsed.v && parsed.content !== undefined) {
                    editor.innerHTML = parsed.content;
                    this._normalizeLegacySizes(editor);
                    doc.hasFormatting = true;
                    this._updateStatusBar(wid);
                    return;
                }
            } catch (e) {
                // Not JSON — fall through to legacy handling
            }
        }

        if (this._hasRichFormatting(content)) {
            editor.innerHTML = content;
            this._normalizeLegacySizes(editor);
            doc.hasFormatting = true;
        } else {
            // Escape and convert newlines
            const safe = content
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/\n/g, '<br>');
            editor.innerHTML = safe;
        }
        this._updateStatusBar(wid);
    }

    _normalizeLegacySizes(editor) {
        // Preserve the appearance of older .enote files before reusing native size markers.
        for (const font of editor.querySelectorAll('font[size]')) {
            font.style.fontSize = getComputedStyle(font).fontSize;
            font.removeAttribute('size');
        }
    }

    _hasRichFormatting(html) {
        if (!html) return false;
        // Bare formatting tags — unambiguous, no further check needed
        if (/<(b|i|u|strong|em|strike|s)\b[^>]*>/i.test(html)) return true;
        // <font> tags with attributes (face, size, color) from execCommand
        if (/<font[^>]+(face|size|color)\s*=/i.test(html)) return true;
        // Ordered/unordered lists
        if (/<(ul|ol)\b/i.test(html)) return true;
        // Styled spans/divs/paragraphs — check for actual formatting CSS
        if (/<(span|div|p)[^>]*style\s*=/i.test(html)) {
            const fmtTest = /(color|background-color|font-weight:\s*bold|font-style:\s*italic|text-decoration:\s*(underline|line-through)|font-family:|font-size:|text-align:\s*(center|right|justify))/i;
            return fmtTest.test(html);
        }
        return false;
    }

    // ===========================
    // SELECT ALL
    // ===========================

    _selectAll(wid) {
        const editor = this._editor(wid);
        if (!editor) return;
        const range = document.createRange();
        range.selectNodeContents(editor);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
    }

    // ===========================
    // FIND & REPLACE
    // ===========================

    _toggleFind(wid) {
        const wrap = this._el(wid);
        if (!wrap) return;
        const bar = wrap.querySelector('.np-findbar');
        const isVisible = bar.style.display !== 'none';
        bar.style.display = isVisible ? 'none' : 'flex';
        if (!isVisible) {
            wrap.querySelector('.np-find-input').focus();
        }
    }

    _findMatches(editor, needle) {
        // Index inline runs together, keeping paragraph and list boundaries separate.
        const chunks = [];
        const runs = [];
        let length = 0;
        function visit(node) {
            if (node.nodeType === Node.TEXT_NODE) {
                if (node.length) {
                    runs.push({ node, start: length, end: length + node.length });
                    chunks.push(node.data);
                    length += node.length;
                }
                return;
            }
            const boundary = /^(BR|DIV|P|LI|H[1-6]|PRE|BLOCKQUOTE|TD|TH)$/.test(node.nodeName);
            if (boundary) { chunks.push('\n'); length++; }
            for (const child of node.childNodes) visit(child);
            if (boundary && node.nodeName !== 'BR') { chunks.push('\n'); length++; }
        }
        visit(editor);
        const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = new RegExp(escaped, 'gi');
        const matches = [];
        let index = 0;
        for (const found of chunks.join('').matchAll(pattern)) {
            const end = found.index + found[0].length;
            while (runs[index].end <= found.index) index++;
            const range = new Range();
            range.setStart(runs[index].node, found.index - runs[index].start);
            while (runs[index].end < end) index++;
            range.setEnd(runs[index].node, end - runs[index].start);
            matches.push(range);
        }
        return matches;
    }

    _handleFind(wid, action) {
        const wrap = this._el(wid);
        if (!wrap) return;
        const editor = wrap.querySelector('.np-editor');
        const findInput = wrap.querySelector('.np-find-input');
        const replaceInput = wrap.querySelector('.np-replace-input');
        const countEl = wrap.querySelector('.np-find-count');
        const needle = findInput.value;

        if (action === 'closefind') {
            wrap.querySelector('.np-findbar').style.display = 'none';
            this._focusEditor(wid);
            return;
        }
        if (!needle) return;
        const matches = this._findMatches(editor, needle);
        if (!matches.length) {
            countEl.textContent = 'Not found';
            return;
        }
        const current = this._focusEditor(wid);
        const select = range => {
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
        };
        const replace = () => {
            // An empty replacement deletes the match.
            const value = replaceInput.value;
            return value ? document.execCommand('insertText', false, value) : document.execCommand('delete');
        };

        if (action === 'replaceall') {
            // Work backwards through the original matches so replacements are never re-matched.
            const doc = this._doc(wid);
            let count = 0;
            doc.bulkEditing = true;
            try {
                for (let i = matches.length - 1; i >= 0; i--) {
                    select(matches[i]);
                    if (replace()) count++;
                }
            } finally {
                doc.bulkEditing = false;
                this._updateStatusBar(wid);
                this._updateToolbar(wid);
            }
            if (count) this._markDirty(wid);
            countEl.textContent = count + ' replaced';
            return;
        }

        const selected = current ? matches.findIndex(match =>
            !current.compareBoundaryPoints(Range.START_TO_START, match) &&
            !current.compareBoundaryPoints(Range.END_TO_END, match)) : -1;
        if (action === 'replace' && selected >= 0) {
            replace();
            if (matches.length > 1) select(matches[(selected + 1) % matches.length]);
            countEl.textContent = '1 replaced';
            return;
        }
        let next;
        if (action === 'findprev') {
            next = current && matches.findLast(match => match.compareBoundaryPoints(Range.START_TO_END, current) <= 0);
            next ||= matches[matches.length - 1];
        } else {
            next = current && matches.find(match => match.compareBoundaryPoints(Range.END_TO_START, current) >= 0);
            next ||= matches[0];
        }
        select(next);
        next.startContainer.parentElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        countEl.textContent = (matches.indexOf(next) + 1) + ' of ' + matches.length;
    }

    // ===========================
    // FILE: OPEN DIALOG
    // ===========================

    _showOpenDialog(wid) {
        const files = this.fileSystem.listContents(['root', 'Documents']);
        const textFiles = files.filter(f =>
            /\.(enote|txt|html|rtf|ps1)$/i.test(f.name)
        );

        if (textFiles.length === 0) {
            ElxaUI.showMessage('No text files in Documents folder', 'info');
            return;
        }

        const items = textFiles.map(f => {
            let modified = '';
            if (f.modified) {
                try { modified = new Date(f.modified).toLocaleDateString(); } catch(e) {}
            }
            return '<div class="np-dlg-file" data-fname="' + ElxaUI.escapeText(f.name) + '">' +
                '<span class="np-dlg-file-icon">' + ElxaIcons.getFileIcon(f.name, 'ui') + '</span>' +
                '<span class="np-dlg-file-name">' + ElxaUI.escapeText(f.name) + '</span>' +
                '<span class="np-dlg-file-date">' + modified + '</span>' +
            '</div>';
        }).join('');

        const dlg = document.createElement('div');
        dlg.className = 'np-dialog-overlay';
        dlg.innerHTML =
            '<div class="np-dialog">' +
                '<div class="np-dlg-titlebar">' +
                    '<span>' + ElxaIcons.renderAction('open') + ' Open File</span>' +
                    '<span class="np-dlg-close">\u2715</span>' +
                '</div>' +
                '<div class="np-dlg-body">' +
                    '<div class="np-dlg-filelist">' + items + '</div>' +
                    '<div class="np-dlg-buttons">' +
                        '<button class="np-dlg-btn np-dlg-primary np-open-btn" disabled>Open</button>' +
                        '<button class="np-dlg-btn np-dlg-cancel">Cancel</button>' +
                    '</div>' +
                '</div>' +
            '</div>';

        document.body.appendChild(dlg);

        let selected = null;
        dlg.querySelectorAll('.np-dlg-file').forEach(item => {
            item.addEventListener('click', () => {
                dlg.querySelectorAll('.np-dlg-file').forEach(i => i.classList.remove('selected'));
                item.classList.add('selected');
                selected = item.dataset.fname;
                dlg.querySelector('.np-open-btn').disabled = false;
            });
            item.addEventListener('dblclick', () => {
                this.openFile(item.dataset.fname);
                dlg.remove();
            });
        });

        dlg.querySelector('.np-open-btn').addEventListener('click', () => {
            if (selected) {
                this.openFile(selected);
                dlg.remove();
            }
        });
        dlg.querySelector('.np-dlg-cancel').addEventListener('click', () => dlg.remove());
        dlg.querySelector('.np-dlg-close').addEventListener('click', () => dlg.remove());
    }

    // ===========================
    // FILE: SAVE
    // ===========================

    async _confirmClose(wid) {
        const doc = this._doc(wid);
        if (doc.modal) return false;
        if (!doc.dirty) return true;

        const dialog = document.createElement('dialog');
        dialog.className = 'np-dialog';
        dialog.setAttribute('aria-label', 'Unsaved changes');
        dialog.innerHTML = `
            <div class="np-dlg-titlebar">Notepad</div>
            <form method="dialog" class="np-dlg-body">
                <p class="np-close-question">Save changes to <strong></strong> before closing?</p>
                <div class="np-dlg-buttons">
                    <button class="np-dlg-btn np-dlg-primary" value="save" autofocus>Save</button>
                    <button class="np-dlg-btn" value="discard">Discard</button>
                    <button class="np-dlg-btn" value="cancel">Cancel</button>
                </div>
            </form>`;
        dialog.querySelector('strong').textContent = doc.filename || 'Untitled ' + wid.split('-').pop();

        const choice = await this._showModal(wid, dialog);
        if (choice === 'discard') return true;
        if (choice === 'save' && await this._save(wid)) return true;
        this._focusEditor(wid);
        return false;
    }

    _showModal(wid, dialog) {
        const doc = this._doc(wid);
        if (doc.modal) return Promise.resolve('cancel');
        doc.modal = dialog;
        document.body.appendChild(dialog);
        return new Promise(resolve => {
            dialog.addEventListener('close', () => {
                doc.modal = null;
                dialog.remove();
                resolve(dialog.returnValue || 'cancel');
            }, { once: true });
            dialog.showModal();
        });
    }

    _save(wid) {
        const doc = this._doc(wid);
        if (!doc) return false;
        if (doc.filename) return this._writeFile(wid, doc.filename, doc.path);
        return this._showSaveAsDialog(wid);
    }

    async _writeFile(wid, filename, path) {
        const editor = this._editor(wid);
        const doc = this._doc(wid);
        if (!editor || !doc) return;

        let content;
        let finalName = filename;

        // Add default extension if none provided
        if (!finalName.includes('.')) {
            finalName += '.enote';
        }

        if (finalName.endsWith('.enote')) {
            // Native format: JSON wrapper around HTML content
            content = JSON.stringify({ v: 1, content: editor.innerHTML });
        } else if (/\.(txt|ps1|bat)$/i.test(finalName)) {
            // Plain text — strip all formatting
            content = editor.innerText || '';
        } else {
            // .html / .rtf / other — save raw HTML
            content = editor.innerHTML;
        }

        const revision = doc.editRevision;
        let written;
        try {
            const existing = this.fileSystem.getFile(path, finalName);
            written = existing
                ? this.fileSystem.updateFileContent(path, finalName, content)
                : this.fileSystem.createFile(path, finalName, content);
        } catch (error) {
            console.error('Notepad save failed', error);
        }
        if (!written) {
            ElxaUI.showMessage('Could not save ' + finalName + '. Check the folder and filename.', 'error');
            return false;
        }

        if (!await this.fileSystem.whenSaved()) return false;
        doc.filename = finalName;
        doc.path = path;
        doc.dirty = revision !== doc.editRevision;
        doc.saved = !doc.dirty;
        this._updateTitle(wid);
        ElxaUI.showMessage('Saved ' + finalName, 'success');
        return doc.saved;
    }

    // ===========================
    // FILE: SAVE AS DIALOG
    // ===========================

    async _showSaveAsDialog(wid) {
        const doc = this._doc(wid);
        if (!doc || doc.modal) return false;
        const editor = this._editor(wid);
        const hasFormat = this._hasRichFormatting(editor.innerHTML);
        const dialog = document.createElement('dialog');
        dialog.className = 'np-dialog';
        dialog.setAttribute('aria-label', 'Save As');
        dialog.innerHTML = `
            <div class="np-dlg-titlebar">
                <span>${ElxaIcons.renderAction('save')} Save As</span>
                <button type="button" class="np-dlg-close" aria-label="Cancel">×</button>
            </div>
            <form class="np-dlg-body">
                <div class="np-dlg-form">
                    <label class="np-dlg-label" for="np-name-${wid}">Filename</label>
                    <input id="np-name-${wid}" class="np-dlg-input np-save-name" autofocus>
                    <div class="np-dlg-hint np-save-location"></div>
                    <div class="np-save-error" role="alert" hidden></div>
                    ${hasFormat ? '<div class="np-dlg-hint">Use .enote to keep formatting. Plain text (.txt) keeps the words only.</div>' : ''}
                </div>
                <div class="np-dlg-buttons">
                    <button type="submit" class="np-dlg-btn np-dlg-primary np-save-btn">Save</button>
                    <button type="button" class="np-dlg-btn np-dlg-cancel">Cancel</button>
                </div>
            </form>`;

        const nameInput = dialog.querySelector('.np-save-name');
        nameInput.value = doc.filename || 'Untitled.enote';
        dialog.querySelector('.np-save-location').textContent = 'Save to: ' + doc.path.at(-1) + ' folder';
        dialog.querySelector('form').addEventListener('submit', async event => {
            event.preventDefault();
            const error = dialog.querySelector('.np-save-error');
            let name = nameInput.value.trim();
            if (!name) {
                error.textContent = 'Please enter a filename.';
                error.hidden = false;
                nameInput.focus();
                return;
            }
            if (!name.includes('.')) name += '.enote';
            if (this.fileSystem.getFile(doc.path, name) && !confirm('Overwrite "' + name + '"?')) return;
            if (await this._writeFile(wid, name, doc.path)) {
                dialog.close('saved');
            } else {
                error.textContent = 'Could not save this note. Check the folder and filename.';
                error.hidden = false;
            }
        });
        dialog.querySelector('.np-dlg-cancel').onclick = () => dialog.close('cancel');
        dialog.querySelector('.np-dlg-close').onclick = () => dialog.close('cancel');
        const result = this._showModal(wid, dialog);
        nameInput.select();
        return (await result) === 'saved';
    }

    // ===========================
    // RGB → HEX UTILITY
    // ===========================

    _rgbToHex(rgb) {
        if (!rgb || rgb.startsWith('#')) return rgb || '#000000';
        const m = rgb.match(/\d+/g);
        if (!m) return '#000000';
        return '#' + ((1 << 24) + (parseInt(m[0]) << 16) + (parseInt(m[1]) << 8) + parseInt(m[2])).toString(16).slice(1);
    }

    // ===========================
    // EXPORT
    // ===========================

    _showExportDialog(wid) {
        const doc = this._doc(wid);
        if (!doc) return;
        const baseName = (doc.filename || 'Untitled').replace(/\.[^.]+$/, '');

        const dlg = document.createElement('div');
        dlg.className = 'np-dialog-overlay';
        dlg.innerHTML =
            '<div class="np-dialog">' +
                '<div class="np-dlg-titlebar">' +
                    '<span><span class="mdi mdi-export"></span> Export Document</span>' +
                    '<span class="np-dlg-close">\u2715</span>' +
                '</div>' +
                '<div class="np-dlg-body">' +
                    '<div class="np-dlg-form">' +
                        '<label class="np-dlg-label">Filename:</label>' +
                        '<input type="text" class="np-dlg-input np-export-name" value="' + baseName + '">' +
                        '<label class="np-dlg-label" style="margin-top:8px">Format:</label>' +
                        '<div class="np-export-formats">' +
                            '<label class="np-export-opt"><input type="radio" name="np-exp-fmt-' + wid + '" value="html" checked> <span class="mdi mdi-language-html5"></span> HTML <span class="np-dlg-hint" style="display:inline;margin:0">(.html) \u2014 preserves all formatting</span></label>' +
                            '<label class="np-export-opt"><input type="radio" name="np-exp-fmt-' + wid + '" value="md"> <span class="mdi mdi-language-markdown"></span> Markdown <span class="np-dlg-hint" style="display:inline;margin:0">(.md) \u2014 bold, italic, lists</span></label>' +
                            '<label class="np-export-opt"><input type="radio" name="np-exp-fmt-' + wid + '" value="pdf"> <span class="mdi mdi-file-pdf-box"></span> PDF <span class="np-dlg-hint" style="display:inline;margin:0">(.pdf) \u2014 opens print dialog</span></label>' +
                        '</div>' +
                    '</div>' +
                    '<div class="np-dlg-buttons">' +
                        '<button class="np-dlg-btn np-dlg-primary np-export-btn"><span class="mdi mdi-export"></span> Export</button>' +
                        '<button class="np-dlg-btn np-dlg-cancel">Cancel</button>' +
                    '</div>' +
                '</div>' +
            '</div>';

        document.body.appendChild(dlg);

        const nameInput = dlg.querySelector('.np-export-name');
        nameInput.focus();
        nameInput.select();

        const doExport = () => {
            const name = nameInput.value.trim();
            if (!name) { ElxaUI.showMessage('Please enter a filename', 'warning'); return; }
            const fmt = dlg.querySelector('input[name="np-exp-fmt-' + wid + '"]:checked').value;
            dlg.remove();

            switch (fmt) {
                case 'html': this._exportHTML(wid, name); break;
                case 'md':   this._exportMarkdown(wid, name); break;
                case 'pdf':  this._exportPDF(wid, name); break;
            }
        };

        dlg.querySelector('.np-export-btn').addEventListener('click', doExport);
        nameInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') doExport(); });
        dlg.querySelector('.np-dlg-cancel').addEventListener('click', () => dlg.remove());
        dlg.querySelector('.np-dlg-close').addEventListener('click', () => dlg.remove());
    }

    _triggerDownload(filename, content, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = filename;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
    }

    // ---- HTML export ----
    _exportHTML(wid, name) {
        const editor = this._editor(wid);
        if (!editor) return;

        const html = '<!DOCTYPE html>\n<html lang="en">\n<head>\n' +
            '<meta charset="UTF-8">\n' +
            '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
            '<title>' + name + '</title>\n' +
            '<style>\n' +
            '  body { font-family: Arial, sans-serif; font-size: 14px; line-height: 1.5; max-width: 800px; margin: 2em auto; padding: 0 1em; color: #222; }\n' +
            '  ul, ol { padding-left: 2em; }\n' +
            '</style>\n' +
            '</head>\n<body>\n' +
            editor.innerHTML +
            '\n</body>\n</html>';

        this._triggerDownload(name + '.html', html, 'text/html');
        ElxaUI.showMessage('Exported ' + name + '.html', 'success');
    }

    // ---- Markdown export ----
    _exportMarkdown(wid, name) {
        const editor = this._editor(wid);
        if (!editor) return;

        const md = this._htmlToMarkdown(editor.innerHTML);
        this._triggerDownload(name + '.md', md, 'text/markdown');
        ElxaUI.showMessage('Exported ' + name + '.md', 'success');
    }

    _htmlToMarkdown(html) {
        // Work on a temporary element so we can walk the DOM
        const tmp = document.createElement('div');
        tmp.innerHTML = html;
        return this._nodeToMd(tmp).replace(/\n{3,}/g, '\n\n').trim();
    }

    _nodeToMd(node) {
        let result = '';

        for (const child of node.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) {
                result += child.textContent;
                continue;
            }
            if (child.nodeType !== Node.ELEMENT_NODE) continue;

            const tag = child.tagName.toLowerCase();
            const inner = this._nodeToMd(child);

            switch (tag) {
                case 'b': case 'strong':
                    result += '**' + inner + '**'; break;
                case 'i': case 'em':
                    result += '*' + inner + '*'; break;
                case 's': case 'strike': case 'del':
                    result += '~~' + inner + '~~'; break;
                case 'u':
                    // No native MD underline \u2014 keep text
                    result += inner; break;
                case 'br':
                    result += '\n'; break;
                case 'div': case 'p':
                    result += '\n' + inner + '\n'; break;
                case 'ul':
                    result += '\n' + this._listToMd(child, false) + '\n'; break;
                case 'ol':
                    result += '\n' + this._listToMd(child, true) + '\n'; break;
                case 'li':
                    result += inner; break;
                case 'font': case 'span':
                    // Strip styling, keep text
                    result += inner; break;
                default:
                    result += inner;
            }
        }
        return result;
    }

    _listToMd(listEl, ordered) {
        let items = [];
        let idx = 1;
        for (const li of listEl.children) {
            if (li.tagName.toLowerCase() !== 'li') continue;
            const text = this._nodeToMd(li).trim();
            items.push(ordered ? (idx++ + '. ' + text) : ('- ' + text));
        }
        return items.join('\n');
    }

    // ---- PDF export (print dialog) ----
    _exportPDF(wid, name) {
        const editor = this._editor(wid);
        if (!editor) return;

        const printHtml = '<!DOCTYPE html><html><head>' +
            '<title>' + name + '</title>' +
            '<style>' +
            'body { font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; margin: 0; padding: 2em; color: #000; }' +
            'ul, ol { padding-left: 2em; }' +
            '@media print { body { margin: 0; padding: 0; } }' +
            '</style>' +
            '</head><body>' +
            editor.innerHTML +
            '</body></html>';

        const printWin = window.open('', '_blank', 'width=800,height=600');
        if (!printWin) {
            ElxaUI.showMessage('Pop-up blocked \u2014 please allow pop-ups and try again', 'error');
            return;
        }
        printWin.document.write(printHtml);
        printWin.document.close();
        printWin.focus();
        // Small delay for content to render before print dialog
        setTimeout(() => printWin.print(), 300);
    }
}
