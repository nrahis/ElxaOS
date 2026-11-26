// =================================
// ENHANCED ELXAOS PAINT PROGRAM
// =================================
class PaintProgram {
    constructor(windowManager, fileSystem, eventBus) {
        this.windowManager = windowManager;
        this.fileSystem = fileSystem;
        this.eventBus = eventBus;
        this.documents = new Map();
        this.activeDocumentId = null;
        this.documentCounter = 0;
        
        // Add this property to track original file paths
        this.documentPaths = new Map();
        this.eventBus.on('window.closed', ({ id }) => {
            const doc = this.documents.get(id);
            if (!doc) return;
            doc.listeners.abort();
            clearInterval(doc.sprayInterval);
            cancelAnimationFrame(doc.selAnimFrame);
            doc.textInput = null;
            this.documents.delete(id);
            this.documentPaths.delete(id);
            if (this.activeDocumentId === id) this.activeDocumentId = null;
            for (const dialog of document.querySelectorAll(`[data-paint-owner="${id}"]`)) dialog.remove();
        });
        
        // Drawing tools
        this.tools = {
            brush:      { name: 'Brush', shortcut: 'b',      actionId: 'brush',      cursor: 'crosshair' },
            pencil:     { name: 'Pencil', shortcut: 'p',     actionId: 'pencil',     cursor: 'crosshair' },
            eraser:     { name: 'Eraser', shortcut: 'e',     actionId: 'eraser',     cursor: 'crosshair' },
            spray:      { name: 'Spray', shortcut: 'a',      actionId: 'spray',      cursor: 'crosshair' },
            bucket:     { name: 'Fill', shortcut: 'f',       actionId: 'bucket',     cursor: 'crosshair' },
            eyedropper: { name: 'Eyedropper', shortcut: 'i', actionId: 'eyedropper', cursor: 'crosshair' },
            select:     { name: 'Select', shortcut: 's',     actionId: 'select',     cursor: 'default' },
            shapes:     { name: 'Shapes', shortcut: 'h',     actionId: 'shapes',     cursor: 'crosshair' },
            text:       { name: 'Text', shortcut: 't',       actionId: 'text-tool',  cursor: 'text' }
        };

        // Shape sub-types (used when shapes tool is active)
        this.shapeTypes = [
            { id: 'line',         icon: 'mdi-vector-line',            label: 'Line' },
            { id: 'rectangle',    icon: 'mdi-rectangle-outline',      label: 'Rectangle' },
            { id: 'rounded-rect', icon: 'mdi-rounded-corner',         label: 'Rounded Rect' },
            { id: 'circle',       icon: 'mdi-circle-outline',         label: 'Circle' },
            { id: 'triangle',     icon: 'mdi-triangle-outline',       label: 'Triangle' },
            { id: 'star',         icon: 'mdi-star-outline',           label: 'Star' },
        ];
        
        // Quick color presets
        this.quickColors = [
            '#000000', '#333333', '#666666', '#999999', '#cccccc', '#ffffff',
            '#800000', '#ff0000', '#ff6666', '#ffcccc',
            '#008000', '#00ff00', '#66ff66', '#ccffcc',
            '#000080', '#0000ff', '#6666ff', '#ccccff',
            '#808000', '#ffff00', '#ffff66', '#ffffcc',
            '#800080', '#ff00ff', '#ff66ff', '#ffccff',
            '#008080', '#00ffff', '#66ffff', '#ccffff',
            '#804000', '#ff8000', '#ffcc66', '#ffe6cc'
        ];
        
        // Default settings
        this.defaultSettings = {
            tool: 'brush',
            color: '#000000',
            backgroundColor: '#ffffff',
            brushSize: 5,
            activeShape: 'rectangle',
            shapeMode: 'outline', // 'outline' or 'fill'
            fontSize: 16,
            fontFamily: 'Arial',
            canvasWidth: 800,
            canvasHeight: 600
        };
    }

    launch() {
        this.createNewDocument();
    }

    createNewDocument(width = 800, height = 600, filename = null, image = null) {
        this.documentCounter++;
        const documentId = `paint-${Date.now()}-${this.documentCounter}`;
        const title = filename || `Untitled Image ${this.documentCounter}`;
        
        const document = {
            id: documentId,
            listeners: new AbortController(),
            filename: filename,
            saved: true,
            savedRevision: 0,
            nextRevision: 0,
            zoom: 100,
            settings: { ...this.defaultSettings },
            canvasWidth: width,
            canvasHeight: height,
            lastModified: new Date(),
            undoStack: [],
            redoStack: [],
            isDrawing: false,
            startX: 0,
            startY: 0,
            tempCanvas: null,
            textInput: null,
            // Spray state
            sprayInterval: null,
            // Selection state
            selection: null,        // {x, y, w, h}
            selectionData: null,    // Canvas containing the selected pixels
            selectionOrigin: null,
            selMoving: false,
            selMoveStart: null,     // {mx, my, sx, sy}
            selAnimFrame: null,
            selDashOffset: 0,
        };
        
        this.documents.set(documentId, document);
        this.activeDocumentId = documentId;
        
        const windowContent = this.createPaintInterface(documentId);
        
        const window = this.windowManager.createWindow(
            documentId,
            `${ElxaIcons.render('paint', 'ui')} ${ElxaUI.escapeText(title)}`,
            windowContent,
            { width: '1000px', height: '700px', x: '50px', y: '50px',
              beforeClose: () => this.confirmClose(documentId) }
        );
        
        this.setupEventHandlers(documentId);
        this.initializeCanvas(documentId, image);
        
        return documentId;
    }

    createPaintInterface(documentId) {
        const paintDoc = this.documents.get(documentId);
        
        return `
            <div class="paint-container" data-document-id="${documentId}" data-tool="${paintDoc.settings.tool}">

                
                <!-- Menu Bar -->
                <div class="paint-menubar">
                    <div class="menu-item" data-action="new">${ElxaIcons.renderAction('new-file')} New</div>
                    <div class="menu-item" data-action="open">${ElxaIcons.renderAction('open')} Open</div>
                    <div class="menu-item" data-action="save">${ElxaIcons.renderAction('save')} Save</div>
                    <div class="menu-item" data-action="saveas">${ElxaIcons.renderAction('save')} Save As</div>
                    <div class="menu-item" data-action="export"><span class="mdi mdi-export elxa-icon-action"></span> Export</div>
                    <div class="menu-separator">|</div>
                    <button type="button" class="menu-item" data-action="undo" title="Undo (Ctrl+Z)" disabled>${ElxaIcons.renderAction('undo')} Undo</button>
                    <button type="button" class="menu-item" data-action="redo" title="Redo (Ctrl+Shift+Z)" disabled>${ElxaIcons.renderAction('redo')} Redo</button>
                    <div class="menu-item" data-action="clear">${ElxaIcons.renderAction('clear')} Clear</div>
                    <div class="menu-separator">|</div>
                    <div class="menu-item" data-action="resize">${ElxaIcons.renderAction('resize')} Resize</div>
                    <div class="menu-item" data-action="wallpaper"><span class="mdi mdi-wallpaper elxa-icon-action"></span> Set as Wallpaper</div>
                </div>
                
                <!-- Compact Toolbar -->
                <div class="paint-toolbar">
                    <div class="toolbar-section">
                        <label>Tools:</label>
                        <div class="tool-buttons">
                            ${Object.entries(this.tools).map(([key, tool]) => 
                                `<button class="tool-btn ${key === paintDoc.settings.tool ? 'active' : ''}" 
                                         data-tool="${key}" 
                                         title="${tool.name} (${tool.shortcut.toUpperCase()})" aria-label="${tool.name}">
                                    ${ElxaIcons.renderAction(tool.actionId)}
                                    </button>`
                            ).join('')}
                        </div>
                    </div>
                    
                    <div class="toolbar-section">
                        <label>Size:</label>
                        <div class="size-controls">
                            <input type="range" class="size-slider" min="1" max="50" value="${paintDoc.settings.brushSize}">
                            <span class="size-display">${paintDoc.settings.brushSize}px</span>
                        </div>
                    </div>
                    
                    <div class="toolbar-section paint-colors-section">
                        <div class="paint-current-colors-display">
                            <div class="paint-color-display-wrapper">
                                <div class="paint-primary-color paint-clickable-color" 
                                     style="background-color: ${paintDoc.settings.color}" 
                                     title="Click to choose primary color"
                                     data-color-type="primary"></div>
                                <div class="paint-secondary-color paint-clickable-color" 
                                     style="background-color: ${paintDoc.settings.backgroundColor}" 
                                     title="Click to choose background color"
                                     data-color-type="background"></div>
                            </div>
                            <button class="paint-swap-colors-btn" title="Swap Colors">${ElxaIcons.renderAction('swap')}</button>
                        </div>
                        <div class="paint-quick-colors-grid">
                            ${this.quickColors.map(color => 
                                `<div class="paint-quick-color-item" 
                                      style="background-color: ${color}" 
                                      data-color="${color}" 
                                      title="${color}"></div>`
                            ).join('')}
                        </div>
                    </div>
                </div>

                <!-- Tool Options Bar (contextual, below toolbar) -->
                <div class="paint-tool-options-bar" style="display:none;">
                    <!-- Shape sub-picker -->
                    <div class="tool-option-group shape-subpicker" style="display:none;">
                        <span class="tool-option-label">Shape:</span>
                        ${this.shapeTypes.map(s =>
                            `<button class="shape-type-btn ${s.id === paintDoc.settings.activeShape ? 'active' : ''}"
                                     data-shape="${s.id}" title="${s.label}">
                                <span class="mdi ${s.icon}"></span>
                             </button>`
                        ).join('')}
                        <span class="tool-option-sep">|</span>
                        <span class="tool-option-label">Mode:</span>
                        <button class="shape-mode-btn ${paintDoc.settings.shapeMode === 'outline' ? 'active' : ''}" data-mode="outline" title="Outline"><span class="mdi mdi-square-outline"></span></button>
                        <button class="shape-mode-btn ${paintDoc.settings.shapeMode === 'fill' ? 'active' : ''}" data-mode="fill" title="Filled"><span class="mdi mdi-square"></span></button>
                    </div>
                    <!-- Text options -->
                    <div class="tool-option-group text-subpicker" style="display:none;">
                        <span class="tool-option-label">Font:</span>
                        <select class="font-select" style="font-size: 10px; padding: 2px; background: var(--windowBg,white); color: var(--menuText,#333); border: 1px inset var(--windowBorder,#c0c0c0);">
                            <option value="Arial">Arial</option>
                            <option value="Times New Roman">Times</option>
                            <option value="Courier New">Courier</option>
                            <option value="Helvetica">Helvetica</option>
                        </select>
                        <input type="number" class="font-size-input" min="8" max="72" value="${paintDoc.settings.fontSize}" style="width:40px;padding:2px;font-size:10px;border:1px inset var(--windowBorder,#c0c0c0);background:var(--windowBg,white);color:var(--menuText,#333);">
                    </div>
                </div>
                
                <!-- Canvas Area -->
                <div class="canvas-area">
                    <div class="canvas-container" style="width: ${paintDoc.canvasWidth}px; height: ${paintDoc.canvasHeight}px;">
                        <canvas class="paint-canvas" 
                                width="${paintDoc.canvasWidth}" 
                                height="${paintDoc.canvasHeight}"
                                data-document-id="${documentId}">
                        </canvas>
                        <canvas class="temp-canvas" 
                                width="${paintDoc.canvasWidth}" 
                                height="${paintDoc.canvasHeight}"
                                style="position: absolute; top: 0; left: 0; pointer-events: none;">
                        </canvas>
                    </div>
                </div>
                
                <!-- Status Bar -->
                <div class="paint-statusbar">
                    <div class="status-info">
                        <span class="canvas-size">Canvas: ${paintDoc.canvasWidth}×${paintDoc.canvasHeight}</span>
                        <span class="mouse-pos">Position: 0, 0</span>
                        <span class="save-status">${paintDoc.saved ? (paintDoc.filename ? 'Saved' : 'New image') : 'Unsaved Changes'}</span>
                        <span class="current-tool">Tool: ${this.tools[paintDoc.settings.tool].name}</span>
                    </div>
                    <div class="zoom-controls">
                        <button class="zoom-btn" data-zoom="out" title="Zoom out" aria-label="Zoom out">${ElxaIcons.renderAction('zoom-out')}</button>
                        <span class="zoom-level">100%</span>
                        <button class="zoom-btn" data-zoom="in" title="Zoom in" aria-label="Zoom in">${ElxaIcons.renderAction('zoom-in')}</button>
                        <button class="zoom-btn" data-zoom="fit" title="Fit canvas to window" aria-label="Fit canvas to window">${ElxaIcons.renderAction('zoom-fit')}</button>
                    </div>
                </div>
            </div>
        `;
    }

    setupEventHandlers(documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const paintDoc = this.documents.get(documentId);
        const canvas = container.querySelector('.paint-canvas');
        const tempCanvas = container.querySelector('.temp-canvas');
        
        paintDoc.positionDisplay = container.querySelector('.mouse-pos');

        // Menu actions
        container.querySelectorAll('.menu-item').forEach(item => {
            item.addEventListener('click', () => {
                this.handleMenuAction(item.dataset.action, documentId);
            });
        });
        
        // Tool buttons
        container.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.selectTool(btn.dataset.tool, documentId);
            });
        });
        
        // Size slider
        const sizeSlider = container.querySelector('.size-slider');
        const sizeDisplay = container.querySelector('.size-display');
        sizeSlider.addEventListener('input', (e) => {
            const size = parseInt(e.target.value);
            paintDoc.settings.brushSize = size;
            sizeDisplay.textContent = `${size}px`;
        });
        
        // Shape sub-picker buttons
        container.querySelectorAll('.shape-type-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                paintDoc.settings.activeShape = btn.dataset.shape;
                container.querySelectorAll('.shape-type-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        // Shape mode buttons (outline/fill) in tool-options-bar
        container.querySelectorAll('.shape-mode-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                container.querySelectorAll('.shape-mode-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                paintDoc.settings.shapeMode = btn.dataset.mode;
            });
        });
        
        // Font options
        const fontSelect = container.querySelector('.font-select');
        const fontSizeInput = container.querySelector('.font-size-input');
        
        fontSelect.addEventListener('change', (e) => {
            paintDoc.settings.fontFamily = e.target.value;
        });
        
        fontSizeInput.addEventListener('input', (e) => {
            paintDoc.settings.fontSize = parseInt(e.target.value);
        });
        
        // Quick colors
        container.querySelectorAll('.paint-quick-color-item').forEach(colorBtn => {
            colorBtn.addEventListener('click', (e) => {
                this.setPrimaryColor(colorBtn.dataset.color, documentId);
            });
            
            colorBtn.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                this.setBackgroundColor(colorBtn.dataset.color, documentId);
            });
        });
        
        // Clickable color swatches
        container.querySelectorAll('.paint-clickable-color').forEach(colorSwatch => {
            colorSwatch.addEventListener('click', (e) => {
                this.openColorPicker(colorSwatch.dataset.colorType, documentId);
            });
        });
        
        // Swap colors button
        container.querySelector('.paint-swap-colors-btn').addEventListener('click', () => {
            this.swapColors(documentId);
        });
        
        // Canvas events
        this.setupCanvasEvents(canvas, tempCanvas, documentId);
        
        // Other controls
        this.setupOtherControls(documentId);
        
        // Update tool options visibility
        this.updateToolOptionsVisibility(documentId);
    }

    openColorPicker(colorType, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const paintDoc = this.documents.get(documentId);
        
        // Create a hidden color input
        const colorInput = document.createElement('input');
        colorInput.type = 'color';
        colorInput.style.position = 'absolute';
        colorInput.style.visibility = 'hidden';
        colorInput.style.width = '0';
        colorInput.style.height = '0';
        
        // Set current color
        if (colorType === 'primary') {
            colorInput.value = paintDoc.settings.color;
        } else {
            colorInput.value = paintDoc.settings.backgroundColor;
        }
        
        // Add to document temporarily
        container.appendChild(colorInput);
        colorInput.addEventListener('cancel', () => colorInput.remove(), { once: true });
        
        // Set up event handler
        colorInput.addEventListener('change', (e) => {
            const newColor = e.target.value;
            
            if (colorType === 'primary') {
                this.setPrimaryColor(newColor, documentId);
            } else {
                this.setBackgroundColor(newColor, documentId);
            }
            
            // Clean up
            colorInput.remove();
        }, { once: true });
        
        // Open the color picker
        colorInput.click();
    }

    setupOtherControls(documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        // Zoom controls
        container.querySelectorAll('.zoom-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.handleZoom(btn.dataset.zoom, documentId);
            });
        });
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (this.windowManager.activeWindow === documentId && !this.windowManager.windows.get(documentId)?.minimized) {
                this.handleKeyboardShortcuts(e, documentId);
            }
        }, { signal: this.documents.get(documentId).listeners.signal });
    }

    initializeCanvas(documentId, image) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const canvas = container.querySelector('.paint-canvas');
        const ctx = canvas.getContext('2d');
        const paintDoc = this.documents.get(documentId);
        
        if (image) {
            ctx.drawImage(image, 0, 0);
        } else {
            ctx.fillStyle = paintDoc.settings.backgroundColor;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // Save initial state for undo
        this.saveState(documentId, true);
        
        // Update tool options visibility
        this.updateToolOptionsVisibility(documentId);
    }

    selectTool(tool, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        if (!container) return;
        const paintDoc = this.documents.get(documentId);
        if (!paintDoc) return;
        
        if (paintDoc.isDrawing || paintDoc.selMoving) this.stopDrawing(documentId);

        // Commit any pending text before switching tools
        if (paintDoc.textInput && tool !== 'text') {
            this.commitText(documentId);
        }

        // Stamp any floating selection when leaving select tool
        if (paintDoc.settings.tool === 'select' && tool !== 'select') {
            if (paintDoc.selectionData) this.stampSelection(documentId);
            else this.cancelSelection(documentId);
        }
        
        paintDoc.settings.tool = tool;
        
        // Update UI
        container.querySelectorAll('.tool-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tool === tool);
        });
        
        // Update container data attribute for CSS
        container.dataset.tool = tool;
        
        // Update cursor
        const canvas = container.querySelector('.paint-canvas');
        canvas.style.cursor = this.tools[tool].cursor;
        
        // Update status
        container.querySelector('.current-tool').textContent = `Tool: ${this.tools[tool].name}`;
        
        // Show/hide tool options
        this.updateToolOptionsVisibility(documentId);
    }

    updateToolOptionsVisibility(documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const paintDoc = this.documents.get(documentId);
        const tool = paintDoc.settings.tool;

        const optionsBar = container.querySelector('.paint-tool-options-bar');
        const shapePicker = container.querySelector('.shape-subpicker');
        const textPicker = container.querySelector('.text-subpicker');

        shapePicker.style.display = 'none';
        textPicker.style.display = 'none';

        if (tool === 'shapes') {
            shapePicker.style.display = 'flex';
            optionsBar.style.display = 'flex';
        } else if (tool === 'text') {
            textPicker.style.display = 'flex';
            optionsBar.style.display = 'flex';
        } else {
            optionsBar.style.display = 'none';
        }
    }

    setupCanvasEvents(canvas, tempCanvas, documentId) {
        canvas.addEventListener('dragstart', (e) => e.preventDefault());
        canvas.addEventListener('selectstart', (e) => e.preventDefault());
        
        canvas.addEventListener('mousedown', (e) => {
            e.preventDefault();
            this.startDrawing(e, documentId);
        });
        
        canvas.addEventListener('mousemove', (e) => {
            e.preventDefault();
            this.draw(e, documentId);
        });
        
        canvas.addEventListener('mouseup', (e) => {
            e.preventDefault();
            this.stopDrawing(documentId);
        });
        
        canvas.addEventListener('mouseleave', () => {
            this.stopDrawing(documentId);
        });
        
        // Touch events
        canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const mouseEvent = {
                clientX: touch.clientX,
                clientY: touch.clientY,
                target: canvas,
                preventDefault: () => {}
            };
            this.startDrawing(mouseEvent, documentId);
        });
        
        canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const mouseEvent = {
                clientX: touch.clientX,
                clientY: touch.clientY,
                target: canvas,
                preventDefault: () => {}
            };
            this.draw(mouseEvent, documentId);
        });
        
        canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            this.stopDrawing(documentId);
        });
    }

    startDrawing(e, documentId) {
        const paintDoc = this.documents.get(documentId);
        const point = this.canvasPoint(e);
        paintDoc.startX = point.x;
        paintDoc.startY = point.y;
        
        const tool = paintDoc.settings.tool;
        
        if (tool === 'text') {
            this.placeTextInput(paintDoc.startX, paintDoc.startY, documentId);
            return;
        }

        if (tool === 'select') {
            this.startSelection(paintDoc.startX, paintDoc.startY, documentId);
            return;
        }
        
        if (tool === 'eyedropper') {
            this.pickColor(point.x, point.y, documentId);
            return;
        }

        paintDoc.isDrawing = true;

        if (tool === 'brush' || tool === 'pencil') {
            this.drawDot(paintDoc.startX, paintDoc.startY, documentId);
        } else if (tool === 'eraser') {
            this.erase(paintDoc.startX, paintDoc.startY, documentId);
        } else if (tool === 'bucket') {
            paintDoc.isDrawing = this.floodFill(point.x, point.y, documentId);
        } else if (tool === 'spray') {
            paintDoc._sprayX = point.x;
            paintDoc._sprayY = point.y;
            this.sprayDot(point.x, point.y, documentId);
            paintDoc.sprayInterval = setInterval(() => {
                if (paintDoc.isDrawing) {
                    this.sprayDot(paintDoc._sprayX, paintDoc._sprayY, documentId);
                }
            }, 30);
        }
    }

    draw(e, documentId) {
        const paintDoc = this.documents.get(documentId);
        const { x: currentX, y: currentY } = this.canvasPoint(e);
        const status = paintDoc.positionDisplay;
        status.textContent = `Position: ${Math.floor(currentX)}, ${Math.floor(currentY)}`;

        const tool = paintDoc.settings.tool;

        // Select: handle drag regardless of isDrawing flag
        if (tool === 'select') {
            this.updateSelection(currentX, currentY, documentId);
            return;
        }

        if (!paintDoc.isDrawing) return;
        
        if (tool === 'brush' || tool === 'pencil') {
            this.drawLine(paintDoc.startX, paintDoc.startY, currentX, currentY, documentId);
            paintDoc.startX = currentX;
            paintDoc.startY = currentY;
        } else if (tool === 'eraser') {
            this.eraseLine(paintDoc.startX, paintDoc.startY, currentX, currentY, documentId);
            paintDoc.startX = currentX;
            paintDoc.startY = currentY;
        } else if (tool === 'spray') {
            paintDoc._sprayX = currentX;
            paintDoc._sprayY = currentY;
            this.sprayDot(currentX, currentY, documentId);
        } else if (tool === 'shapes') {
            this.drawPreview(paintDoc.startX, paintDoc.startY, currentX, currentY, documentId);
        }
    }

    stopDrawing(documentId) {
        const paintDoc = this.documents.get(documentId);

        // Stop spray interval
        if (paintDoc.sprayInterval) {
            clearInterval(paintDoc.sprayInterval);
            paintDoc.sprayInterval = null;
        }

        const tool = paintDoc.settings.tool;

        // Select: commit selection on mouseup
        if (tool === 'select') {
            this.commitSelectionDrag(documentId);
            return;
        }

        if (!paintDoc.isDrawing) return;
        paintDoc.isDrawing = false;
        
        if (tool === 'shapes') {
            this.commitShape(documentId);
        }
        
        this.saveState(documentId);
    }

    drawDot(x, y, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const canvas = container.querySelector('.paint-canvas');
        const ctx = canvas.getContext('2d');
        const paintDoc = this.documents.get(documentId);
        
        const tool = paintDoc.settings.tool;
        const size = paintDoc.settings.brushSize;
        
        ctx.save();
        
        if (tool === 'pencil') {
            // Pencil: hard, pixel-perfect squares — 1px minimum for pixel feel
            ctx.fillStyle = paintDoc.settings.color;
            const s = Math.max(1, Math.floor(size * 0.6)); // pencil is thinner
            const half = Math.floor(s / 2);
            ctx.fillRect(Math.round(x) - half, Math.round(y) - half, s, s);
        } else {
            // Brush: soft round blob with radial gradient falloff
            const radius = size / 2;
            const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
            const color = paintDoc.settings.color;
            gradient.addColorStop(0,   color);
            gradient.addColorStop(0.5, color);
            gradient.addColorStop(1,   color + '00'); // fade to transparent
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, 2 * Math.PI);
            ctx.fill();
        }
        
        ctx.restore();
    }

    drawLine(x1, y1, x2, y2, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const canvas = container.querySelector('.paint-canvas');
        const ctx = canvas.getContext('2d');
        const paintDoc = this.documents.get(documentId);
        
        const tool = paintDoc.settings.tool;
        const size = paintDoc.settings.brushSize;
        
        ctx.save();
        ctx.strokeStyle = paintDoc.settings.color;
        
        if (tool === 'pencil') {
            // Pencil: hard, square caps, thinner effective width
            ctx.lineWidth = Math.max(1, Math.floor(size * 0.6));
            ctx.lineCap = 'square';
            ctx.lineJoin = 'miter';
            ctx.globalAlpha = 1.0;
        } else {
            // Brush: soft, round caps, slight transparency for layering feel
            ctx.lineWidth = size;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.globalAlpha = 0.85;
        }
        
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        
        ctx.restore();
    }

    erase(x, y, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const canvas = container.querySelector('.paint-canvas');
        const ctx = canvas.getContext('2d');
        const paintDoc = this.documents.get(documentId);
        
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(x, y, paintDoc.settings.brushSize / 2, 0, 2 * Math.PI);
        ctx.fill();
        ctx.restore();
    }

    eraseLine(x1, y1, x2, y2, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const canvas = container.querySelector('.paint-canvas');
        const ctx = canvas.getContext('2d');
        const paintDoc = this.documents.get(documentId);
        
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = paintDoc.settings.brushSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
    }

    drawPreview(startX, startY, currentX, currentY, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const tempCanvas = container.querySelector('.temp-canvas');
        const ctx = tempCanvas.getContext('2d');
        const paintDoc = this.documents.get(documentId);
        
        ctx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
        
        ctx.strokeStyle = paintDoc.settings.color;
        ctx.fillStyle = paintDoc.settings.color;
        ctx.lineWidth = paintDoc.settings.brushSize;
        ctx.lineCap = 'round';
        
        const shape = paintDoc.settings.activeShape;
        const mode = paintDoc.settings.shapeMode;
        const filled = mode === 'fill';

        if (shape === 'line') {
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(currentX, currentY);
            ctx.stroke();

        } else if (shape === 'rectangle') {
            const w = currentX - startX, h = currentY - startY;
            if (filled) ctx.fillRect(startX, startY, w, h);
            else ctx.strokeRect(startX, startY, w, h);

        } else if (shape === 'rounded-rect') {
            const w = currentX - startX, h = currentY - startY;
            const r = Math.min(12, Math.abs(w) / 4, Math.abs(h) / 4);
            ctx.beginPath();
            ctx.roundRect(startX, startY, w, h, r);
            if (filled) ctx.fill(); else ctx.stroke();

        } else if (shape === 'circle') {
            const radius = Math.sqrt(Math.pow(currentX - startX, 2) + Math.pow(currentY - startY, 2));
            ctx.beginPath();
            ctx.arc(startX, startY, radius, 0, 2 * Math.PI);
            if (filled) ctx.fill(); else ctx.stroke();

        } else if (shape === 'triangle') {
            const midX = (startX + currentX) / 2;
            ctx.beginPath();
            ctx.moveTo(midX, startY);
            ctx.lineTo(currentX, currentY);
            ctx.lineTo(startX, currentY);
            ctx.closePath();
            if (filled) ctx.fill(); else ctx.stroke();

        } else if (shape === 'star') {
            const cx = (startX + currentX) / 2;
            const cy = (startY + currentY) / 2;
            const outerR = Math.sqrt(Math.pow(currentX - startX, 2) + Math.pow(currentY - startY, 2)) / 2;
            const innerR = outerR * 0.4;
            const points = 5;
            ctx.beginPath();
            for (let i = 0; i < points * 2; i++) {
                const angle = (i * Math.PI) / points - Math.PI / 2;
                const r = i % 2 === 0 ? outerR : innerR;
                if (i === 0) ctx.moveTo(cx + r * Math.cos(angle), cy + r * Math.sin(angle));
                else ctx.lineTo(cx + r * Math.cos(angle), cy + r * Math.sin(angle));
            }
            ctx.closePath();
            if (filled) ctx.fill(); else ctx.stroke();
        }
    }

    commitShape(documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const canvas = container.querySelector('.paint-canvas');
        const tempCanvas = container.querySelector('.temp-canvas');
        const ctx = canvas.getContext('2d');
        const tempCtx = tempCanvas.getContext('2d');
        
        ctx.drawImage(tempCanvas, 0, 0);
        tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
    }

    // =================================
    //  SPRAY / AIRBRUSH
    // =================================
    sprayDot(x, y, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const canvas = container.querySelector('.paint-canvas');
        const ctx = canvas.getContext('2d');
        const paintDoc = this.documents.get(documentId);

        const radius = paintDoc.settings.brushSize * 2;
        const density = Math.max(8, paintDoc.settings.brushSize * 3);

        ctx.save();
        ctx.fillStyle = paintDoc.settings.color;
        for (let i = 0; i < density; i++) {
            const angle = Math.random() * 2 * Math.PI;
            // Gaussian-ish distribution by averaging two randoms
            const dist = ((Math.random() + Math.random()) / 2) * radius;
            const px = x + dist * Math.cos(angle);
            const py = y + dist * Math.sin(angle);
            ctx.globalAlpha = Math.random() * 0.5 + 0.3;
            ctx.fillRect(Math.round(px), Math.round(py), 1, 1);
        }
        ctx.restore();
    }

    // =================================
    //  SELECTION TOOL
    // =================================
    startSelection(x, y, documentId) {
        const paintDoc = this.documents.get(documentId);

        // If clicking inside an existing floating selection, start moving it
        if (paintDoc.selectionData && paintDoc.selection) {
            const s = paintDoc.selection;
            if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) {
                paintDoc.selMoving = true;
                paintDoc.selMoveStart = { mx: x, my: y, sx: s.x, sy: s.y };
                return;
            }
            // Clicked outside — stamp floating selection down first
            this.stampSelection(documentId);
        }

        // Cancel any existing marquee animation
        this.cancelSelectionAnim(documentId);

        paintDoc.selection = { x: Math.round(x), y: Math.round(y), w: 0, h: 0 };
        paintDoc.selectionData = null;
        paintDoc.selMoving = false;
        paintDoc.isDrawing = true;
    }

    updateSelection(x, y, documentId) {
        const paintDoc = this.documents.get(documentId);
        if (!paintDoc.selection) return;

        if (paintDoc.selMoving && paintDoc.selMoveStart) {
            // Move the floating selection
            const dx = x - paintDoc.selMoveStart.mx;
            const dy = y - paintDoc.selMoveStart.my;
            paintDoc.selection.x = Math.round(paintDoc.selMoveStart.sx + dx);
            paintDoc.selection.y = Math.round(paintDoc.selMoveStart.sy + dy);
            this.drawSelectionMarquee(documentId);
            return;
        }

        if (!paintDoc.isDrawing) return;

        // Resize the marquee
        const s = paintDoc.selection;
        s.w = Math.round(x - s.x);
        s.h = Math.round(y - s.y);
        this.drawSelectionMarquee(documentId);
    }

    commitSelectionDrag(documentId) {
        const paintDoc = this.documents.get(documentId);
        if (!paintDoc.selection) return;

        if (paintDoc.selMoving) {
            const start = paintDoc.selMoveStart;
            paintDoc.selMoving = false;
            paintDoc.selMoveStart = null;
            if (start.sx !== paintDoc.selection.x || start.sy !== paintDoc.selection.y) {
                this.saveState(documentId);
            }
            return;
        }

        if (!paintDoc.isDrawing) return;
        paintDoc.isDrawing = false;

        const s = paintDoc.selection;
        // Normalize negative w/h
        if (s.w < 0) { s.x += s.w; s.w = -s.w; }
        if (s.h < 0) { s.y += s.h; s.h = -s.h; }

        if (s.w < 2 || s.h < 2) {
            // Too small — cancel
            this.cancelSelection(documentId);
            return;
        }

        // Keep the artwork intact until the floating selection is placed.
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const canvas = container.querySelector('.paint-canvas');
        const selected = document.createElement('canvas');
        selected.width = s.w;
        selected.height = s.h;
        selected.getContext('2d').drawImage(canvas, -s.x, -s.y);
        paintDoc.selectionData = selected;
        paintDoc.selectionOrigin = { x: s.x, y: s.y, background: paintDoc.settings.backgroundColor };

        // Start marching ants animation
        this.startSelectionAnim(documentId);
    }

    drawSelectionMarquee(documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const tempCanvas = container.querySelector('.temp-canvas');
        const ctx = tempCanvas.getContext('2d');
        const paintDoc = this.documents.get(documentId);

        ctx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);

        this.paintSelection(ctx, paintDoc);

        const s = paintDoc.selection;
        if (!s) return;

        const offset = paintDoc.selDashOffset || 0;
        // Outer white line
        ctx.save();
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = offset;
        ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w, s.h);
        // Inner black line
        ctx.strokeStyle = 'black';
        ctx.lineDashOffset = offset + 4;
        ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w, s.h);
        ctx.restore();
    }

    startSelectionAnim(documentId) {
        const paintDoc = this.documents.get(documentId);
        const animate = () => {
            paintDoc.selDashOffset = ((paintDoc.selDashOffset || 0) + 0.5) % 8;
            this.drawSelectionMarquee(documentId);
            paintDoc.selAnimFrame = requestAnimationFrame(animate);
        };
        paintDoc.selAnimFrame = requestAnimationFrame(animate);
    }

    cancelSelectionAnim(documentId) {
        const paintDoc = this.documents.get(documentId);
        if (paintDoc.selAnimFrame) {
            cancelAnimationFrame(paintDoc.selAnimFrame);
            paintDoc.selAnimFrame = null;
        }
        // Clear temp canvas
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        if (container) {
            const tempCanvas = container.querySelector('.temp-canvas');
            if (tempCanvas) {
                tempCanvas.getContext('2d').clearRect(0, 0, tempCanvas.width, tempCanvas.height);
            }
        }
    }

    paintSelection(ctx, doc) {
        const origin = doc.selectionOrigin;
        const s = doc.selection;
        if (!origin || !s || (s.x === origin.x && s.y === origin.y)) return;
        ctx.fillStyle = origin.background;
        ctx.fillRect(origin.x, origin.y, s.w, s.h);
        ctx.drawImage(doc.selectionData, s.x, s.y);
    }

    stampSelection(documentId) {
        const doc = this.documents.get(documentId);
        const canvas = document.querySelector(`[data-document-id="${documentId}"] .paint-canvas`);
        this.paintSelection(canvas.getContext('2d'), doc);
        this.cancelSelection(documentId);
    }

    cancelSelection(documentId) {
        const doc = this.documents.get(documentId);
        doc.selection = null;
        doc.selectionOrigin = null;
        doc.selectionData = null;
        doc.selMoving = false;
        doc.selMoveStart = null;
        this.cancelSelectionAnim(documentId);
    }

    finishGesture(documentId) {
        const doc = this.documents.get(documentId);
        if (doc.isDrawing || doc.selMoving) this.stopDrawing(documentId);
        if (doc.textInput) this.commitText(documentId);
    }

    placeTextInput(x, y, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const canvasContainer = container.querySelector('.canvas-container');
        const paintDoc = this.documents.get(documentId);
        
        // Remove existing text input
        if (paintDoc.textInput) {
            this.commitText(documentId);
        }
        
        // Create text input
        const textInput = document.createElement('input');
        textInput.type = 'text';
        textInput.className = 'text-input';
        textInput.style.position = 'absolute';
        textInput.style.left = x + 'px';
        textInput.style.top = y + 'px';
        textInput.style.fontSize = paintDoc.settings.fontSize + 'px';
        textInput.style.fontFamily = paintDoc.settings.fontFamily;
        textInput.style.color = paintDoc.settings.color;
        textInput.style.background = 'rgba(255, 255, 255, 0.9)';
        textInput.style.border = '2px dashed #0066cc';
        textInput.style.outline = 'none';
        textInput.style.padding = '2px 4px';
        textInput.style.minWidth = '100px';
        textInput.style.zIndex = '10';
        textInput.placeholder = 'Type here...';
        textInput.value = '';
        
        canvasContainer.appendChild(textInput);
        paintDoc.textInput = textInput;
        
        // Focus immediately
        textInput.focus();
        
        // Handle committing text
        const commitHandler = () => {
            this.commitText(documentId);
        };
        
        // Commit on Enter
        textInput.addEventListener('keydown', (e) => {
            e.stopPropagation(); // Prevent paint shortcuts
            
            if (e.key === 'Enter') {
                e.preventDefault();
                commitHandler();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                textInput.remove();
                paintDoc.textInput = null;
            }
        });
        
        // Commit on click outside
        textInput.addEventListener('blur', (e) => {
            setTimeout(() => {
                if (paintDoc.textInput === textInput) {
                    commitHandler();
                }
            }, 100);
        });
        
        // Prevent canvas interaction while typing
        textInput.addEventListener('mousedown', (e) => {
            e.stopPropagation();
        });
        
        textInput.addEventListener('click', (e) => {
            e.stopPropagation();
        });
        
        // Auto-resize width as user types
        textInput.addEventListener('input', () => {
            const minWidth = Math.max(100, textInput.value.length * (paintDoc.settings.fontSize * 0.6) + 20);
            textInput.style.width = minWidth + 'px';
        });
    }

    commitText(documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const canvas = container.querySelector('.paint-canvas');
        const ctx = canvas.getContext('2d');
        const paintDoc = this.documents.get(documentId);
        const textInput = paintDoc.textInput;
        
        if (!textInput) return;
        
        const text = textInput.value.trim();
        
        if (!text) {
            textInput.remove();
            paintDoc.textInput = null;
            return;
        }
        
        const x = parseInt(textInput.style.left);
        const y = parseInt(textInput.style.top);
        
        ctx.save();
        ctx.font = `${paintDoc.settings.fontSize}px ${paintDoc.settings.fontFamily}`;
        ctx.fillStyle = paintDoc.settings.color;
        ctx.textBaseline = 'top';
        
        // Handle multi-line text
        const lines = text.split('\n');
        lines.forEach((line, index) => {
            if (line.trim()) {
                ctx.fillText(line, x, y + (index * paintDoc.settings.fontSize * 1.2));
            }
        });
        
        ctx.restore();
        
        // Clean up
        textInput.remove();
        paintDoc.textInput = null;
        
        this.saveState(documentId);
    }

    floodFill(x, y, documentId) {
        const canvas = document.querySelector(`[data-document-id="${documentId}"] .paint-canvas`);
        const ctx = canvas.getContext('2d');
        const { width, height } = canvas;
        x = Math.floor(x);
        y = Math.floor(y);
        if (x < 0 || x >= width || y < 0 || y >= height) return false;

        const color = this.hexToRgb(this.documents.get(documentId).settings.color);
        // Pack RGBA in the same native byte order as the ImageData pixel view.
        const rgba = Uint8Array.of(color.r, color.g, color.b, 255);
        const replacement = new Uint32Array(rgba.buffer)[0];

        // Try a small neighborhood first so filling an enclosed detail stays cheap.
        const probeWidth = Math.min(128, width);
        const probeHeight = Math.min(128, height);
        let left = Math.max(0, Math.min(x - 64, width - probeWidth));
        let top = Math.max(0, Math.min(y - 64, height - probeHeight));
        let image = ctx.getImageData(left, top, probeWidth, probeHeight);
        let bounds = this.fillScanlines(image, x - left, y - top, replacement);
        if (!bounds) return false;

        // A run touching an interior edge may continue outside the probe. The
        // probe is still private, so restart from the original canvas pixels.
        if ((bounds.left === 0 && left > 0) ||
            (bounds.top === 0 && top > 0) ||
            (bounds.right === probeWidth - 1 && left + probeWidth < width) ||
            (bounds.bottom === probeHeight - 1 && top + probeHeight < height)) {
            left = 0;
            top = 0;
            image = ctx.getImageData(0, 0, width, height);
            bounds = this.fillScanlines(image, x, y, replacement);
        }

        ctx.putImageData(image, left, top, bounds.left, bounds.top,
            bounds.right - bounds.left + 1, bounds.bottom - bounds.top + 1);
        return true;
    }

    fillScanlines(image, x, y, replacement) {
        const { width, height, data } = image;
        const pixels = new Uint32Array(data.buffer, data.byteOffset, data.byteLength / 4);
        const start = y * width + x;
        const target = pixels[start];
        if (target === replacement) return null;

        const bounds = { left: x, right: x, top: y, bottom: y };
        const pending = [start];
        // Each neighboring run needs just one seed. Recolored pixels mark visited runs.
        const queueRuns = (first, last) => {
            let index = first;
            while (index <= last) {
                if (pixels[index] === target) {
                    pending.push(index++);
                    while (index <= last && pixels[index] === target) index++;
                } else {
                    index++;
                }
            }
        };

        while (pending.length) {
            const seed = pending.pop();
            if (pixels[seed] !== target) continue;
            const row = Math.floor(seed / width);
            const rowStart = row * width;
            const rowEnd = rowStart + width - 1;
            let first = seed;
            let last = seed;
            while (first > rowStart && pixels[first - 1] === target) first--;
            while (last < rowEnd && pixels[last + 1] === target) last++;
            pixels.fill(replacement, first, last + 1);

            bounds.left = Math.min(bounds.left, first - rowStart);
            bounds.right = Math.max(bounds.right, last - rowStart);
            bounds.top = Math.min(bounds.top, row);
            bounds.bottom = Math.max(bounds.bottom, row);
            if (row > 0) queueRuns(first - width, last - width);
            if (row + 1 < height) queueRuns(first + width, last + width);
        }
        return bounds;
    }

    pickColor(x, y, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const canvas = container.querySelector('.paint-canvas');
        const ctx = canvas.getContext('2d');
        
        const imageData = ctx.getImageData(x, y, 1, 1);
        const data = imageData.data;
        
        const color = this.rgbToHex(data[0], data[1], data[2]);
        this.setPrimaryColor(color, documentId);
    }

    setPrimaryColor(color, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const paintDoc = this.documents.get(documentId);
        
        paintDoc.settings.color = color;
        
        const primaryColorEl = container.querySelector('.paint-primary-color');
        if (primaryColorEl) {
            primaryColorEl.style.backgroundColor = color;
        }
    }

    setBackgroundColor(color, documentId) {
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const paintDoc = this.documents.get(documentId);
        
        paintDoc.settings.backgroundColor = color;
        
        const secondaryColorEl = container.querySelector('.paint-secondary-color');
        if (secondaryColorEl) {
            secondaryColorEl.style.backgroundColor = color;
        }
    }

    swapColors(documentId) {
        const paintDoc = this.documents.get(documentId);
        const tempColor = paintDoc.settings.color;
        
        this.setPrimaryColor(paintDoc.settings.backgroundColor, documentId);
        this.setBackgroundColor(tempColor, documentId);
    }

    // Color conversion utilities
    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    }

    rgbToHex(r, g, b) {
        return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }

    // Menu actions and file operations
    handleMenuAction(action, documentId) {
        switch (action) {
            case 'new':
                this.showNewCanvasDialog(documentId);
                break;
            case 'open':
                this.showOpenDialog(documentId);
                break;
            case 'save':
                this.saveDocument(documentId);
                break;
            case 'saveas':
                this.showSaveAsDialog(documentId);
                break;
            case 'undo':
                this.undo(documentId);
                break;
            case 'redo':
                this.redo(documentId);
                break;
            case 'clear':
                this.clearCanvas(documentId);
                break;
            case 'resize':
                this.showResizeDialog(documentId);
                break;
            case 'export':
                this.showExportDialog(documentId);
                break;
            case 'wallpaper':
                this.setAsWallpaper(documentId);
                break;
        }
    }

    saveState(documentId, baseline = false) {
        const doc = this.documents.get(documentId);
        const canvas = document.querySelector(`[data-document-id="${documentId}"] .paint-canvas`);
        const image = document.createElement('canvas');
        image.width = canvas.width;
        image.height = canvas.height;
        const ctx = image.getContext('2d');
        ctx.drawImage(canvas, 0, 0);
        this.paintSelection(ctx, doc);

        const revision = ++doc.nextRevision;
        if (baseline) {
            doc.undoStack.length = 0;
            doc.savedRevision = revision;
        }
        doc.undoStack.push({ image, revision });
        doc.redoStack.length = 0;
        // Keep the most recent undo even for large imported pictures.
        let bytes = doc.undoStack.reduce((total, state) => total + state.image.width * state.image.height * 4, 0);
        while (doc.undoStack.length > 2 && (doc.undoStack.length > 50 || bytes > 64 * 1024 * 1024)) {
            const oldest = doc.undoStack.shift().image;
            bytes -= oldest.width * oldest.height * 4;
        }
        this.updateHistoryControls(documentId);
    }

    updateHistoryControls(documentId) {
        const doc = this.documents.get(documentId);
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        container.querySelector('[data-action="undo"]').disabled = doc.undoStack.length <= 1;
        container.querySelector('[data-action="redo"]').disabled = !doc.redoStack.length;
        doc.saved = doc.undoStack.at(-1).revision === doc.savedRevision;
        this.updateStatus(documentId);
        this.updateWindowTitle(documentId);
    }

    setCanvasSize(documentId, width, height) {
        const doc = this.documents.get(documentId);
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        for (const canvas of container.querySelectorAll('canvas')) {
            if (canvas.width !== width) canvas.width = width;
            if (canvas.height !== height) canvas.height = height;
        }
        const frame = container.querySelector('.canvas-container');
        frame.style.width = width + 'px';
        frame.style.height = height + 'px';
        doc.canvasWidth = width;
        doc.canvasHeight = height;
        container.querySelector('.canvas-size').textContent = `Canvas: ${width}×${height}`;
    }

    restoreHistory(documentId) {
        const doc = this.documents.get(documentId);
        this.cancelSelection(documentId);
        const { image } = doc.undoStack.at(-1);
        this.setCanvasSize(documentId, image.width, image.height);
        const canvas = document.querySelector(`[data-document-id="${documentId}"] .paint-canvas`);
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0);
        this.updateHistoryControls(documentId);
    }

    undo(documentId) {
        const doc = this.documents.get(documentId);
        this.finishGesture(documentId);
        if (doc.undoStack.length <= 1) return;
        doc.redoStack.push(doc.undoStack.pop());
        this.restoreHistory(documentId);
    }

    redo(documentId) {
        const doc = this.documents.get(documentId);
        this.finishGesture(documentId);
        if (!doc.redoStack.length) return;
        doc.undoStack.push(doc.redoStack.pop());
        this.restoreHistory(documentId);
    }

    currentArtwork(documentId) {
        this.finishGesture(documentId);
        return this.documents.get(documentId).undoStack.at(-1).image;
    }

    clearCanvas(documentId) {
        if (confirm('Are you sure you want to clear the canvas?')) {
            this.finishGesture(documentId);
            this.cancelSelection(documentId);
            const container = document.querySelector(`[data-document-id="${documentId}"]`);
            const canvas = container.querySelector('.paint-canvas');
            const ctx = canvas.getContext('2d');
            const paintDoc = this.documents.get(documentId);
            
            ctx.fillStyle = paintDoc.settings.backgroundColor;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            this.saveState(documentId);
        }
    }

    canvasPoint(event) {
        const canvas = event.target;
        const rect = canvas.getBoundingClientRect();
        return {
            x: (event.clientX - rect.left) * canvas.width / rect.width,
            y: (event.clientY - rect.top) * canvas.height / rect.height
        };
    }

    handleKeyboardShortcuts(e, documentId) {
        // Guard: if the paint window was closed, bail out
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        if (!container) return;

        if (e.target.closest?.('input, textarea, select, dialog, .file-dialog, [contenteditable="true"]')) return;
        if (e.altKey || e.isComposing) return;
        if (e.ctrlKey || e.metaKey) {
            switch(e.key.toLowerCase()) {
                case 's':
                    e.preventDefault();
                    this.handleMenuAction('save', documentId);
                    break;
                case 'n':
                    e.preventDefault();
                    this.handleMenuAction('new', documentId);
                    break;
                case 'o':
                    e.preventDefault();
                    this.handleMenuAction('open', documentId);
                    break;
                case 'z':
                    e.preventDefault();
                    if (e.shiftKey) {
                        this.redo(documentId);
                    } else {
                        this.undo(documentId);
                    }
                    break;
            }
        }
        
        if (e.ctrlKey || e.metaKey) return;
        const tool = Object.keys(this.tools).find(key => this.tools[key].shortcut === e.key.toLowerCase());
        if (tool) this.selectTool(tool, documentId);
    }

    handleZoom(direction, documentId) {
        const doc = this.documents.get(documentId);
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const frame = container.querySelector('.canvas-container');
        if (direction === 'fit') {
            const area = container.querySelector('.canvas-area');
            const style = getComputedStyle(area);
            const width = area.offsetWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
            const height = area.offsetHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
            doc.zoom = Math.max(1, Math.floor(100 * Math.min(width / frame.offsetWidth, height / frame.offsetHeight)));
        } else if (direction === 'in' && doc.zoom < 500) {
            doc.zoom = Math.min(500, doc.zoom + 25);
        } else if (direction === 'out' && doc.zoom > 25) {
            doc.zoom = Math.max(25, doc.zoom - 25);
        }
        frame.style.zoom = doc.zoom / 100;
        container.querySelector('.zoom-level').textContent = doc.zoom + '%';
    }

    updateStatus(documentId) {
        const paintDoc = this.documents.get(documentId);
        const container = document.querySelector(`[data-document-id="${documentId}"]`);
        const saveStatus = container.querySelector('.save-status');
        
        saveStatus.textContent = paintDoc.saved ? (paintDoc.filename ? 'Saved' : 'New image') : 'Unsaved Changes';
        saveStatus.className = `save-status ${paintDoc.saved ? 'saved' : 'unsaved'}`;
    }

    updateWindowTitle(documentId) {
        const paintDoc = this.documents.get(documentId);
        const windowElement = document.getElementById(`window-${documentId}`);
        if (!windowElement) return;
        
        const titleElement = windowElement.querySelector('.window-title');
        const title = paintDoc.filename || `Untitled Image ${documentId.split('-').pop()}`;
        const unsavedMarker = paintDoc.saved ? '' : '*';
        
        titleElement.innerHTML = `${ElxaIcons.render('paint', 'ui')} ${ElxaUI.escapeText(title)}${unsavedMarker}`;
    }

    // File operations (working implementations)
    showOpenDialog(documentId) {
        const files = this.fileSystem.listContents(['root', 'Pictures']);
        const imageFiles = files.filter(file => 
            file.name.endsWith('.png') || 
            file.name.endsWith('.jpg') || 
            file.name.endsWith('.jpeg') || 
            file.name.endsWith('.gif') || 
            file.name.endsWith('.bmp')
        );
        
        if (imageFiles.length === 0) {
            this.showMessage('No image files found in Pictures folder', 'info');
            return;
        }
        
        const dialog = document.createElement('div');
        dialog.className = 'file-dialog';
        dialog.innerHTML = `
            <div class="dialog-content">
                <div class="dialog-header">
                    <div class="dialog-title">${ElxaIcons.renderAction('open')} Open Image</div>
                    <div class="dialog-close" onclick="this.closest('.file-dialog').remove()">×</div>
                </div>
                <div class="dialog-body">
                    <div class="file-list">
                        ${imageFiles.map(file => {
                            let modifiedDate = 'Unknown';
                            if (file.modified) {
                                if (file.modified instanceof Date) {
                                    modifiedDate = file.modified.toLocaleDateString();
                                } else if (typeof file.modified === 'string') {
                                    try {
                                        modifiedDate = new Date(file.modified).toLocaleDateString();
                                    } catch (e) {
                                        modifiedDate = 'Unknown';
                                    }
                                }
                            }
                            
                            return `<div class="file-item" data-filename="${ElxaUI.escapeText(file.name)}">
                                ${ElxaIcons.renderFileType('.png', 'ui')} ${ElxaUI.escapeText(file.name)}
                                <div class="file-info">Modified: ${modifiedDate}</div>
                            </div>`;
                        }).join('')}
                    </div>
                    <div class="dialog-buttons">
                        <button class="open-btn" onclick="elxaOS.programs.paint.openSelectedFile('${documentId}')">Open</button>
                        <button class="dialog-button" onclick="this.closest('.file-dialog').remove()">Cancel</button>
                    </div>
                </div>
            </div>
        `;
        
        dialog.dataset.paintOwner = documentId;
        document.body.appendChild(dialog);
        
        // File selection
        dialog.querySelectorAll('.file-item').forEach(item => {
            item.addEventListener('click', () => {
                dialog.querySelectorAll('.file-item').forEach(i => i.classList.remove('selected'));
                item.classList.add('selected');
            });
            
            item.addEventListener('dblclick', () => {
                this.openFile(item.dataset.filename);
                dialog.remove();
            });
        });
    }

    openSelectedFile(documentId) {
        const dialog = document.querySelector('.file-dialog');
        const selected = dialog.querySelector('.file-item.selected');
        
        if (selected) {
            this.openFile(selected.dataset.filename);
            dialog.remove();
        } else {
            this.showMessage('Please select a file to open', 'warning');
        }
    }

    openFile(filename, path = null) {
        const filePath = path || ['root', 'Pictures'];
        
        console.log('Opening image file:', filename, 'from path:', filePath);
        
        const file = this.fileSystem.getFile(filePath, filename);
        if (!file) {
            this.showMessage(`File not found: ${filename}`, 'error');
            return;
        }
        
        const image = new Image();
        image.onload = () => {
            const id = this.createNewDocument(image.width, image.height, filename, image);
            this.documentPaths.set(id, [...filePath]);
            this.showMessage(`Opened ${filename}`, 'success');
        };
        image.onerror = () => this.showMessage('Error loading image file', 'error');
        image.src = file.content;
    }

    showPaintModal(documentId, dialog) {
        dialog.classList.add('file-dialog', 'paint-modal');
        dialog.dataset.paintOwner = documentId;
        document.body.appendChild(dialog);
        return new Promise(resolve => {
            dialog.addEventListener('close', () => {
                const choice = dialog.returnValue;
                dialog.remove();
                resolve(choice);
            }, { once: true });
            dialog.showModal();
        });
    }

    async confirmClose(documentId) {
        const doc = this.documents.get(documentId);
        while (doc.pendingSave) await doc.pendingSave;
        this.finishGesture(documentId);
        if (doc.saved) return true;
        const dialog = document.createElement('dialog');
        dialog.setAttribute('aria-label', 'Unsaved Paint drawing');
        dialog.innerHTML = `
            <div class="dialog-header">Paint</div>
            <form method="dialog" class="dialog-body">
                <p>Save changes to <strong></strong> before closing?</p>
                <div class="dialog-buttons">
                    <button class="save-btn" value="save" autofocus>Save</button>
                    <button class="dialog-button" value="discard">Discard</button>
                    <button class="dialog-button" value="cancel">Cancel</button>
                </div>
            </form>`;
        dialog.querySelector('strong').textContent = doc.filename || 'Untitled Image ' + documentId.split('-').pop();
        const choice = await this.showPaintModal(documentId, dialog);
        if (choice === 'discard') return true;
        if (choice !== 'save' || !await this.saveDocument(documentId)) return false;
        this.finishGesture(documentId);
        return doc.saved;
    }

    saveDocument(documentId) {
        const doc = this.documents.get(documentId);
        return doc.filename ? this.writeImage(documentId, doc.filename) : this.showSaveAsDialog(documentId);
    }

    async writeImage(documentId, filename) {
        const doc = this.documents.get(documentId);
        while (doc.pendingSave) await doc.pendingSave;
        const image = this.currentArtwork(documentId);
        const revision = doc.undoStack.at(-1).revision;
        const path = this.documentPaths.get(documentId) || ['root', 'Pictures'];
        const persist = async () => {
            try {
                const written = this.fileSystem.createFile(path, filename, image.toDataURL('image/png'));
                if (!written || !await this.fileSystem.whenSaved()) {
                    this.showMessage('Save failed. Check the folder and available space.', 'error');
                    return false;
                }
                doc.filename = filename;
                doc.savedRevision = revision;
                this.updateHistoryControls(documentId);
                this.showMessage(`Saved ${filename}`, 'success');
                return true;
            } catch (error) {
                this.showMessage('Could not save the drawing.', 'error');
                return false;
            }
        };
        const writing = persist();
        doc.pendingSave = writing;
        try {
            return await writing;
        } finally {
            if (doc.pendingSave === writing) doc.pendingSave = null;
        }
    }

    async showSaveAsDialog(documentId) {
        const doc = this.documents.get(documentId);
        const path = this.documentPaths.get(documentId) || ['root', 'Pictures'];
        const dialog = document.createElement('dialog');
        dialog.className = 'save-dialog';
        dialog.setAttribute('aria-label', 'Save Image As');
        dialog.innerHTML = `
            <div class="dialog-header">
                <span>Save Image As</span>
                <button type="button" class="dialog-close" aria-label="Close">×</button>
            </div>
            <form class="dialog-body">
                <div class="save-form">
                    <label>Filename <input class="filename-input" required autofocus></label>
                    <div class="save-location"></div>
                    <div class="format-info">Image will be saved in PNG format.</div>
                </div>
                <div class="dialog-buttons">
                    <button class="save-btn" type="submit">Save</button>
                    <button class="dialog-button" type="button">Cancel</button>
                </div>
            </form>`;
        const input = dialog.querySelector('input');
        input.value = doc.filename || 'Untitled.png';
        dialog.querySelector('.save-location').textContent = 'Save to: ' + path.at(-1) + ' folder';
        dialog.querySelector('.dialog-close').onclick = dialog.querySelector('.dialog-button').onclick = () => dialog.close();
        dialog.querySelector('form').onsubmit = event => {
            event.preventDefault();
            let filename = input.value.trim();
            if (!filename) return;
            if (!this.hasImageExtension(filename)) filename += '.png';
            if (this.fileSystem.getFile(path, filename) && !confirm('Overwrite "' + filename + '"?')) return;
            dialog.close(filename);
        };
        const closed = this.showPaintModal(documentId, dialog);
        input.select();
        const filename = await closed;
        return filename ? this.writeImage(documentId, filename) : false;
    }

    hasImageExtension(filename) {
        const imageExtensions = ['.png', '.jpg', '.jpeg', '.gif', '.bmp'];
        return imageExtensions.some(ext => filename.toLowerCase().endsWith(ext));
    }

    showMessage(text, type = 'info') {
        ElxaUI.showMessage(text, type);
    }

    showNewCanvasDialog(documentId) {
        const dialog = document.createElement('div');
        dialog.className = 'file-dialog new-canvas-dialog';
        dialog.innerHTML = `
            <div class="dialog-content">
                <div class="dialog-header">
                    <div class="dialog-title">${ElxaIcons.renderAction('new-file')} New Canvas</div>
                    <div class="dialog-close" onclick="this.closest('.file-dialog').remove()">×</div>
                </div>
                <div class="dialog-body">
                    <div class="save-form">
                        <label>Width:</label>
                        <input type="number" class="width-input" value="800" min="1" max="2000">
                        <label>Height:</label>
                        <input type="number" class="height-input" value="600" min="1" max="2000">
                        <div class="format-info">
                            ℹ️ Create a new blank canvas with specified dimensions
                        </div>
                    </div>
                    <div class="dialog-buttons">
                        <button class="save-btn" onclick="elxaOS.programs.paint.createNewWithDimensions()">Create</button>
                        <button class="dialog-button" onclick="this.closest('.file-dialog').remove()">Cancel</button>
                    </div>
                </div>
            </div>
        `;
        
        dialog.dataset.paintOwner = documentId;
        document.body.appendChild(dialog);
        
        const widthInput = dialog.querySelector('.width-input');
        widthInput.focus();
        widthInput.select();
    }

    createNewWithDimensions() {
        const dialog = document.querySelector('.new-canvas-dialog');
        const width = parseInt(dialog.querySelector('.width-input').value);
        const height = parseInt(dialog.querySelector('.height-input').value);
        
        if (width > 0 && height > 0 && width <= 2000 && height <= 2000) {
            this.createNewDocument(width, height);
            dialog.remove();
        } else {
            this.showMessage('Please enter valid dimensions (1-2000)', 'warning');
        }
    }

    showResizeDialog(documentId) {
        const paintDoc = this.documents.get(documentId);
        
        const dialog = document.createElement('div');
        dialog.className = 'file-dialog resize-dialog';
        dialog.innerHTML = `
            <div class="dialog-content">
                <div class="dialog-header">
                    <div class="dialog-title">${ElxaIcons.renderAction('resize')} Resize Canvas</div>
                    <div class="dialog-close" onclick="this.closest('.file-dialog').remove()">×</div>
                </div>
                <div class="dialog-body">
                    <div class="save-form">
                        <label>New Width:</label>
                        <input type="number" class="width-input" value="${paintDoc.canvasWidth}" min="1" max="2000">
                        <label>New Height:</label>
                        <input type="number" class="height-input" value="${paintDoc.canvasHeight}" min="1" max="2000">
                        <div class="format-info">
                            ⚠️ Resizing may crop or alter your image content
                        </div>
                    </div>
                    <div class="dialog-buttons">
                        <button class="save-btn" onclick="elxaOS.programs.paint.resizeCanvas('${documentId}')">Resize</button>
                        <button class="dialog-button" onclick="this.closest('.file-dialog').remove()">Cancel</button>
                    </div>
                </div>
            </div>
        `;
        
        dialog.dataset.paintOwner = documentId;
        document.body.appendChild(dialog);
        
        const widthInput = dialog.querySelector('.width-input');
        widthInput.focus();
        widthInput.select();
    }

    resizeCanvas(documentId) {
        const dialog = document.querySelector(`.resize-dialog[data-paint-owner="${documentId}"]`);
        const newWidth = parseInt(dialog.querySelector('.width-input').value);
        const newHeight = parseInt(dialog.querySelector('.height-input').value);
        
        if (newWidth > 0 && newHeight > 0 && newWidth <= 2000 && newHeight <= 2000) {
            const container = document.querySelector(`[data-document-id="${documentId}"]`);
            const canvas = container.querySelector('.paint-canvas');
            const ctx = canvas.getContext('2d');
            const paintDoc = this.documents.get(documentId);
            const previous = this.currentArtwork(documentId);
            if (newWidth !== previous.width || newHeight !== previous.height) {
                this.cancelSelection(documentId);
                this.setCanvasSize(documentId, newWidth, newHeight);
                ctx.fillStyle = paintDoc.settings.backgroundColor;
                ctx.fillRect(0, 0, newWidth, newHeight);
                // Preserve transparency within the previous image's bounds.
                ctx.clearRect(0, 0, previous.width, previous.height);
                ctx.drawImage(previous, 0, 0);
                this.saveState(documentId);
            }
            dialog.remove();
            this.showMessage(`Canvas resized to ${newWidth}×${newHeight}`, 'success');
        } else {
            this.showMessage('Please enter valid dimensions (1-2000)', 'warning');
        }
    }

    // =================================
    //  EXPORT (browser download)
    // =================================
    showExportDialog(documentId) {
        const paintDoc = this.documents.get(documentId);
        const scales = [1, 2, 4, 8];
        const baseName = (paintDoc.filename || 'untitled').replace(/\.[^.]+$/, '');

        const dialog = document.createElement('div');
        dialog.className = 'file-dialog export-dialog';
        dialog.innerHTML = `
            <div class="dialog-content">
                <div class="dialog-header">
                    <div class="dialog-title"><span class="mdi mdi-export"></span> Export as PNG</div>
                    <div class="dialog-close" onclick="this.closest('.file-dialog').remove()">×</div>
                </div>
                <div class="dialog-body">
                    <div class="save-form">
                        <label>Filename:</label>
                        <input type="text" class="filename-input export-filename" value="${ElxaUI.escapeText(baseName)}" spellcheck="false">
                        <label>Scale:</label>
                        <select class="export-scale-select" style="padding:4px 6px;font-size:11px;border:1px inset var(--windowBorder,#c0c0c0);background:var(--windowBg,white);color:var(--menuText,#333)">
                            ${scales.map(s => {
                                const w = paintDoc.canvasWidth * s;
                                const h = paintDoc.canvasHeight * s;
                                return `<option value="${s}"${s === 1 ? ' selected' : ''}>${s}x (${w} × ${h})</option>`;
                            }).join('')}
                        </select>
                        <div class="format-info">
                            ℹ️ Downloads a PNG file to your real computer
                        </div>
                    </div>
                    <div class="dialog-buttons">
                        <button class="save-btn export-confirm-btn">Export</button>
                        <button class="dialog-button" onclick="this.closest('.file-dialog').remove()">Cancel</button>
                    </div>
                </div>
            </div>
        `;

        dialog.dataset.paintOwner = documentId;
        document.body.appendChild(dialog);

        const filenameInput = dialog.querySelector('.export-filename');
        filenameInput.focus();
        filenameInput.select();

        dialog.querySelector('.export-confirm-btn').addEventListener('click', () => {
            const scale = parseInt(dialog.querySelector('.export-scale-select').value);
            let fname = filenameInput.value.trim() || 'untitled';
            if (!fname.toLowerCase().endsWith('.png')) fname += '.png';
            this.doExport(documentId, scale, fname);
            dialog.remove();
        });

        filenameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') dialog.querySelector('.export-confirm-btn').click();
        });
    }

    doExport(documentId, scale, filename) {
        const canvas = this.currentArtwork(documentId);

        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = canvas.width * scale;
        exportCanvas.height = canvas.height * scale;
        const ctx = exportCanvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(canvas, 0, 0, exportCanvas.width, exportCanvas.height);

        const link = document.createElement('a');
        link.download = filename;
        link.href = exportCanvas.toDataURL('image/png');
        link.click();

        this.showMessage(`Exported ${filename} (${scale}x)`, 'success');
    }

    // =================================
    //  SET AS WALLPAPER
    // =================================
    setAsWallpaper(documentId) {
        const canvas = this.currentArtwork(documentId);
        const dataURL = canvas.toDataURL('image/png');

        const desktop = document.querySelector('.desktop');
        if (desktop) {
            desktop.style.backgroundImage = `url(${dataURL})`;
            desktop.style.backgroundSize = 'cover';
            desktop.style.backgroundPosition = 'center';
        }

        this.showMessage('Wallpaper set from Paint!', 'success');
    }
}
