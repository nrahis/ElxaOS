// =============================================================
// PIXEL STUDIO — Pixel Art Editor Program
// No external dependencies — pure Canvas API
// =============================================================

class PixelStudioProgram {
    constructor(windowManager, fileSystem, eventBus) {
        this.windowManager = windowManager;
        this.fileSystem = fileSystem;
        this.eventBus = eventBus;

        // Canvas state
        this._width = 32;
        this._height = 32;
        this._zoom = 12;
        this._panX = 0;
        this._panY = 0;
        this._showGrid = true;
        this._windowId = null;

        // Layers: array of { name, canvas, ctx, visible, opacity }
        this._layers = [];
        this._activeLayerIdx = 0;

        // Tools
        this._tool = 'pencil';       // pencil|eraser|fill|line|rect|ellipse|eyedropper|select
        this._brushSize = 1;
        this._shapeFilled = false;

        // Drawing state
        this._isDrawing = false;
        this._drawStart = null;       // {x,y} for line/rect/ellipse
        this._lastPixel = null;       // last drawn pixel for pencil/eraser drag

        // Selection
        this._selection = null;       // {x,y,w,h} or null
        this._selectionData = null;   // ImageData of floating selection
        this._selMoving = false;
        this._selMoveStart = null;
        this._selectionAnimFrame = null;
        this._selectionDashOffset = 0;

        // Clipboard
        this._clipboard = null;       // { imageData, w, h }

        // Colors
        this._fgColor = '#000000';
        this._bgColor = '#ffffff';
        this._recentColors = [];

        // Palette
        this._currentPalette = 'PICO-8';

        // Undo/Redo
        this._undoStack = [];
        this._redoStack = [];
        this._maxUndo = 50;

        // Tile preview
        this._tilePreviewVisible = false;

        // File state
        this._filename = null;
        this._saved = true;

        // DOM refs
        this._el = null;
        this._canvasArea = null;
        this._canvasWrapper = null;
        this._bgCanvas = null;
        this._mainCanvas = null;
        this._gridCanvas = null;
        this._previewCanvas = null;
        this._tileCanvas = null;
        this._statusBar = null;

        // Panning
        this._isPanning = false;
        this._panStart = null;
    }

    // =============================================================
    //  PALETTES
    // =============================================================
    static PALETTES = {
        'PICO-8': [
            '#000000','#1D2B53','#7E2553','#008751',
            '#AB5236','#5F574F','#C2C3C7','#FFF1E8',
            '#FF004D','#FFA300','#FFEC27','#00E436',
            '#29ADFF','#83769C','#FF77A8','#FFCCAA'
        ],
        'GameBoy Classic': [
            '#0f380f','#306230','#8bac0f','#9bbc0f'
        ],
        'GameBoy Pocket': [
            '#000000','#545454','#a9a9a9','#ffffff'
        ],
        'NES': [
            '#7C7C7C','#0000FC','#0000BC','#4428BC','#940084','#A80020','#A81000','#881400',
            '#503000','#007800','#006800','#005800','#004058','#000000','#000000','#000000',
            '#BCBCBC','#0078F8','#0058F8','#6844FC','#D800CC','#E40058','#F83800','#E45C10',
            '#AC7C00','#00B800','#00A800','#00A844','#008888','#000000','#000000','#000000',
            '#F8F8F8','#3CBCFC','#6888FC','#9878F8','#F878F8','#F85898','#F87858','#FCA044',
            '#F8B800','#B8F818','#58D854','#58F898','#00E8D8','#787878','#000000','#000000',
            '#FCFCFC','#A4E4FC','#B8B8F8','#D8B8F8','#F8B8F8','#F8A4C0','#F0D0B0','#FCE0A8',
            '#F8D878','#D8F878','#B8F8B8','#B8F8D8','#00FCFC','#F8D8F8','#000000','#000000'
        ],
        'Endesga 32': [
            '#be4a2f','#d77643','#ead4aa','#e4a672','#b86f50','#733e39','#3e2731','#a22633',
            '#e43b44','#f77622','#feae34','#fee761','#63c74d','#3e8948','#265c42','#193c3e',
            '#124e89','#0099db','#2ce8f5','#ffffff','#c0cbdc','#8b9bb4','#5a6988','#3a4466',
            '#262b44','#181425','#ff0044','#68386c','#b55088','#f6757a','#e8b796','#c28569'
        ],
        'Sweetie 16': [
            '#1a1c2c','#5d275d','#b13e53','#ef7d57','#ffcd75','#a7f070','#38b764','#257179',
            '#29366f','#3b5dc9','#41a6f6','#73eff7','#f4f4f4','#94b0c2','#566c86','#333c57'
        ],
        'Resurrect 64': [
            '#2e222f','#3e3546','#625565','#966c6c','#ab947a','#694f62','#7f708a','#9babb2',
            '#c7dcd0','#ffffff','#6e2727','#b33831','#ea4f36','#f57d4a','#ae2334','#e83b3b',
            '#fb6b1d','#f79617','#f9c22b','#7a3045','#9e4539','#cd683d','#e6904e','#fbb954',
            '#4c3e24','#676633','#a2a947','#d5e04b','#fbff86','#165a4c','#239063','#1ebc73',
            '#91db69','#cddf6c','#313638','#374e4a','#547e64','#92a984','#b2ba90','#0b5e65',
            '#0b8a8f','#0eaf9b','#30e1b9','#8ff8e2','#323353','#484a77','#4d65b4','#4d9be6',
            '#8fd3ff','#45293f','#6b3e75','#905ea9','#a884f3','#eaaded','#753c54','#a24b6f',
            '#cf657f','#ed8099','#831c5d','#c32454','#f04f78','#f68181','#fca790','#fdcbb0'
        ],
        'Grayscale': [
            '#000000','#111111','#222222','#333333','#444444','#555555','#666666','#777777',
            '#888888','#999999','#aaaaaa','#bbbbbb','#cccccc','#dddddd','#eeeeee','#ffffff'
        ],
        '1-Bit': [
            '#000000','#ffffff'
        ],
        'Endesga 64': [
            '#ff0040','#131313','#1b1b1b','#272727','#3d3d3d','#5d5d5d','#858585','#b4b4b4',
            '#ffffff','#c7cfdd','#92a1b9','#657392','#424c6e','#2a2f4e','#1a1932','#0e071b',
            '#1c121c','#391f21','#5d2c28','#8a4836','#bf6f4a','#e69c69','#f6ca9f','#f9e6cf',
            '#edab50','#e07438','#c64524','#8e251d','#ff5000','#ed7614','#ffa214','#ffc825',
            '#ffeb57','#d3fc7e','#99e65f','#5ac54f','#33984b','#1e6f50','#134c4c','#0c2e44',
            '#00396d','#0069aa','#0098dc','#00cdf9','#0cf1ff','#94fdff','#fdd2ed','#f389f5',
            '#db3ffd','#7a09fa','#3003d9','#0c0293','#03193f','#3b1443','#622461','#93388f',
            '#ca52c9','#c85086','#f68187','#f5555d','#ea323c','#c42430','#891e2b','#571c27'
        ],
        'Apollo': [
            '#172038','#253a5e','#3c5e8b','#4f8fba','#73bed3','#a4dddb','#19332d','#25562e',
            '#468232','#75a743','#a8ca58','#d0da91','#4d2b32','#7a4841','#ad7757','#c09473',
            '#d7b594','#e7d5b3','#341c27','#602c2c','#884b2b','#be772b','#de9e41','#e8c170',
            '#241527','#411d31','#752438','#a53030','#cf573c','#da863e','#1e1d39','#402751',
            '#7a367b','#a23e8c','#c65197','#df84a5','#090a14','#10141f','#232b35','#374158',
            '#566b78','#7a9199','#a0b9ba','#c0d1cc','#dfe0e8','#fcfcfc'
        ]
    };

    // =============================================================
    //  LAUNCH
    // =============================================================
    launch() {
        var windowId = 'pixel-studio-' + Date.now();
        this._windowId = windowId;

        var content = '<div class="pixel-studio-app ps-app" id="' + windowId + '-app">Loading...</div>';

        this.windowManager.createWindow(
            windowId,
            '<span class="mdi mdi-palette elxa-icon-ui"></span> Pixel Studio',
            content,
            { width: '920px', height: '660px', storeApp: true }
        );

        // Handle window close via eventBus
        if (this.eventBus) {
            var self = this;
            var onClosed = function(data) {
                if (data.id === windowId) {
                    self._onClose();
                    self.eventBus.off('window.closed', onClosed);
                }
            };
            this.eventBus.on('window.closed', onClosed);
        }

        // Build the actual UI into the container
        var appEl = document.getElementById(windowId + '-app');
        if (!appEl) return;
        appEl.innerHTML = this._createUI();
        this._el = appEl;

        this._cacheDOM();
        this._initCanvas(this._width, this._height);
        this._loadPalette(this._currentPalette);
        this._setupEventListeners();
        this._renderLayersPanel();
        this._updateColorUI();
        this._updateStatusBar();

        return windowId;
    }

    // =============================================================
    //  UI CREATION
    // =============================================================
    _createUI() {
        return `
            <!-- Toolbar -->
            <div class="ps-toolbar">
                <div class="ps-toolbar-group">
                    <button class="ps-toolbar-btn" data-action="new"><span class="mdi mdi-file-plus"></span> New</button>
                    <button class="ps-toolbar-btn" data-action="open"><span class="mdi mdi-folder-open"></span> Open</button>
                    <button class="ps-toolbar-btn" data-action="save"><span class="mdi mdi-content-save"></span> Save</button>
                    <button class="ps-toolbar-btn" data-action="saveas"><span class="mdi mdi-content-save-edit"></span> Save As</button>
                    <button class="ps-toolbar-btn" data-action="export"><span class="mdi mdi-export"></span> Export</button>
                </div>
                <div class="ps-toolbar-group">
                    <button class="ps-toolbar-btn" data-action="undo" title="Undo (Ctrl+Z)"><span class="mdi mdi-undo"></span></button>
                    <button class="ps-toolbar-btn" data-action="redo" title="Redo (Ctrl+Y)"><span class="mdi mdi-redo"></span></button>
                </div>
                <div class="ps-toolbar-group ps-brush-indicator">
                    <span class="ps-toolbar-label">Size:</span>
                    <button class="ps-brush-size-btn active" data-brush="1"><span class="ps-brush-dot" style="width:4px;height:4px"></span></button>
                    <button class="ps-brush-size-btn" data-brush="2"><span class="ps-brush-dot" style="width:6px;height:6px"></span></button>
                    <button class="ps-brush-size-btn" data-brush="3"><span class="ps-brush-dot" style="width:9px;height:9px"></span></button>
                </div>
                <div class="ps-toolbar-group">
                    <button class="ps-toolbar-btn" data-action="toggle-fill" title="Shape Fill"><span class="mdi mdi-square-outline"></span> <span class="ps-fill-label">Outline</span></button>
                </div>
                <div class="ps-toolbar-group">
                    <button class="ps-toolbar-btn" data-action="toggle-grid" title="Toggle Grid"><span class="mdi mdi-grid"></span> Grid</button>
                </div>
                <div class="ps-toolbar-group">
                    <button class="ps-toolbar-btn" data-action="toggle-tile" title="Tile Preview"><span class="mdi mdi-view-grid-plus"></span> Tile</button>
                </div>
                <div class="ps-toolbar-group" style="margin-left:auto">
                    <button class="ps-toolbar-btn" data-action="zoom-out"><span class="mdi mdi-minus"></span></button>
                    <span class="ps-zoom-label" style="color:#999;font-size:10px;min-width:36px;text-align:center">800%</span>
                    <button class="ps-toolbar-btn" data-action="zoom-in"><span class="mdi mdi-plus"></span></button>
                    <button class="ps-toolbar-btn" data-action="zoom-fit" title="Fit to view"><span class="mdi mdi-fit-to-screen"></span></button>
                </div>
            </div>

            <!-- Body -->
            <div class="ps-body">
                <!-- Tool sidebar -->
                <div class="ps-tool-sidebar">
                    <button class="ps-tool-btn active" data-tool="pencil" title="Pencil (B)"><span class="mdi mdi-pencil"></span></button>
                    <button class="ps-tool-btn" data-tool="eraser" title="Eraser (E)"><span class="mdi mdi-eraser"></span></button>
                    <button class="ps-tool-btn" data-tool="fill" title="Fill Bucket (G)"><span class="mdi mdi-format-color-fill"></span></button>
                    <button class="ps-tool-btn" data-tool="eyedropper" title="Eyedropper (I)"><span class="mdi mdi-eyedropper"></span></button>
                    <div class="ps-tool-divider"></div>
                    <button class="ps-tool-btn" data-tool="line" title="Line (L)"><span class="mdi mdi-vector-line"></span></button>
                    <button class="ps-tool-btn" data-tool="rect" title="Rectangle (R)"><span class="mdi mdi-square-outline"></span></button>
                    <button class="ps-tool-btn" data-tool="ellipse" title="Ellipse (O)"><span class="mdi mdi-circle-outline"></span></button>
                    <div class="ps-tool-divider"></div>
                    <button class="ps-tool-btn" data-tool="select" title="Select (M)"><span class="mdi mdi-selection"></span></button>
                </div>

                <!-- Canvas area -->
                <div class="ps-canvas-area">
                    <div class="ps-canvas-wrapper">
                        <canvas class="ps-canvas-bg"></canvas>
                        <canvas class="ps-canvas-main"></canvas>
                        <canvas class="ps-canvas-grid"></canvas>
                        <canvas class="ps-canvas-preview"></canvas>
                    </div>
                    <!-- Tile preview panel (floating) -->
                    <div class="ps-tile-panel">
                        <div class="ps-tile-panel-header">
                            <span>Tile Preview</span>
                            <div>
                                <button data-action="tile-wallpaper" title="Set as wallpaper"><span class="mdi mdi-wallpaper"></span></button>
                                <button data-action="close-tile"><span class="mdi mdi-close"></span></button>
                            </div>
                        </div>
                        <div class="ps-tile-canvas-wrap">
                            <canvas class="ps-tile-canvas"></canvas>
                        </div>
                    </div>
                </div>

                <!-- Right panel -->
                <div class="ps-right-panel">
                    <!-- Color -->
                    <div class="ps-panel-section">
                        <div class="ps-panel-header">Color</div>
                        <div class="ps-color-current">
                            <div class="ps-color-boxes">
                                <div class="ps-color-fg" style="background:#000000"></div>
                                <div class="ps-color-bg" style="background:#ffffff"></div>
                                <button class="ps-color-swap" title="Swap (X)"><span class="mdi mdi-swap-vertical" style="font-size:10px"></span></button>
                            </div>
                            <div class="ps-color-inputs">
                                <input type="text" class="ps-hex-input" value="#000000" maxlength="7" spellcheck="false">
                                <div class="ps-slider-row"><label>R</label><input type="range" class="ps-slider-r" min="0" max="255" value="0"><span class="ps-slider-val ps-val-r">0</span></div>
                                <div class="ps-slider-row"><label>G</label><input type="range" class="ps-slider-g" min="0" max="255" value="0"><span class="ps-slider-val ps-val-g">0</span></div>
                                <div class="ps-slider-row"><label>B</label><input type="range" class="ps-slider-b" min="0" max="255" value="0"><span class="ps-slider-val ps-val-b">0</span></div>
                            </div>
                        </div>
                        <div class="ps-recent-colors"></div>
                    </div>
                    <!-- Palette -->
                    <div class="ps-panel-section">
                        <div class="ps-panel-header">Palette</div>
                        <div class="ps-palette-selector">
                            <select class="ps-palette-select"></select>
                        </div>
                        <div class="ps-palette-grid"></div>
                    </div>
                    <!-- Layers -->
                    <div class="ps-panel-section">
                        <div class="ps-panel-header">Layers <span class="ps-layer-count"></span></div>
                        <div class="ps-layers-list"></div>
                        <div class="ps-layer-actions">
                            <button class="ps-layer-action-btn" data-layer-action="add" title="Add layer"><span class="mdi mdi-plus"></span></button>
                            <button class="ps-layer-action-btn" data-layer-action="duplicate" title="Duplicate"><span class="mdi mdi-content-copy"></span></button>
                            <button class="ps-layer-action-btn" data-layer-action="merge" title="Merge down"><span class="mdi mdi-arrow-collapse-down"></span></button>
                            <button class="ps-layer-action-btn" data-layer-action="delete" title="Delete"><span class="mdi mdi-delete"></span></button>
                            <button class="ps-layer-action-btn" data-layer-action="up" title="Move up"><span class="mdi mdi-arrow-up"></span></button>
                            <button class="ps-layer-action-btn" data-layer-action="down" title="Move down"><span class="mdi mdi-arrow-down"></span></button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Status bar -->
            <div class="ps-status-bar">
                <span class="ps-status-pos">0, 0</span>
                <span class="ps-status-size">32 x 32</span>
                <span class="ps-status-zoom">800%</span>
                <span class="ps-status-tool">Pencil</span>
            </div>
        `;
    }

    // =============================================================
    //  DOM CACHING
    // =============================================================
    _cacheDOM() {
        var el = this._el;
        this._canvasArea = el.querySelector('.ps-canvas-area');
        this._canvasWrapper = el.querySelector('.ps-canvas-wrapper');
        this._bgCanvas = el.querySelector('.ps-canvas-bg');
        this._mainCanvas = el.querySelector('.ps-canvas-main');
        this._gridCanvas = el.querySelector('.ps-canvas-grid');
        this._previewCanvas = el.querySelector('.ps-canvas-preview');
        this._tilePanel = el.querySelector('.ps-tile-panel');
        this._tileCanvas = el.querySelector('.ps-tile-canvas');
        this._statusBar = el.querySelector('.ps-status-bar');
    }

    // =============================================================
    //  CANVAS INITIALIZATION
    // =============================================================
    _initCanvas(w, h) {
        this._width = w;
        this._height = h;

        // Size art-resolution canvases (bg, main, preview)
        var artCanvases = [this._bgCanvas, this._mainCanvas, this._previewCanvas];
        for (var i = 0; i < artCanvases.length; i++) {
            artCanvases[i].width = w;
            artCanvases[i].height = h;
        }
        // Grid canvas sized separately in _drawGrid

        // Create initial layer
        this._layers = [];
        this._addLayer('Layer 1', false);
        this._activeLayerIdx = 0;

        // Clear undo
        this._undoStack = [];
        this._redoStack = [];

        // Clear selection
        this._clearSelection();

        // Auto-fit zoom
        this._autoFitZoom();

        // Draw backgrounds
        this._drawCheckerboard();
        this._drawGrid();
        this._composite();
        this._updateWrapperTransform();
    }

    _autoFitZoom() {
        if (!this._canvasArea) return;
        var areaW = this._canvasArea.clientWidth || 600;
        var areaH = this._canvasArea.clientHeight || 400;
        var fitW = Math.floor((areaW * 0.85) / this._width);
        var fitH = Math.floor((areaH * 0.85) / this._height);
        this._zoom = Math.max(1, Math.min(fitW, fitH, 64));
        this._panX = 0;
        this._panY = 0;
    }

    _updateWrapperTransform() {
        var z = this._zoom;
        var w = this._width * z;
        var h = this._height * z;
        var wrapper = this._canvasWrapper;
        wrapper.style.width = w + 'px';
        wrapper.style.height = h + 'px';
        wrapper.style.left = 'calc(50% + ' + this._panX + 'px)';
        wrapper.style.top = 'calc(50% + ' + this._panY + 'px)';
        wrapper.style.marginLeft = (-w / 2) + 'px';
        wrapper.style.marginTop = (-h / 2) + 'px';

        // Scale art canvases via CSS (NOT the grid canvas — it's display-res)
        var artCanvases = [this._bgCanvas, this._mainCanvas, this._previewCanvas];
        for (var i = 0; i < artCanvases.length; i++) {
            artCanvases[i].style.width = w + 'px';
            artCanvases[i].style.height = h + 'px';
        }
        // Grid canvas gets sized in _drawGrid to display resolution
        this._gridCanvas.style.width = w + 'px';
        this._gridCanvas.style.height = h + 'px';

        // Update zoom label
        var pct = Math.round(z * 100);
        var zLabel = this._el.querySelector('.ps-zoom-label');
        if (zLabel) zLabel.textContent = pct + '%';
        var sZoom = this._el.querySelector('.ps-status-zoom');
        if (sZoom) sZoom.textContent = pct + '%';
    }

    // =============================================================
    //  CHECKERBOARD (transparency indicator)
    // =============================================================
    _drawCheckerboard() {
        var ctx = this._bgCanvas.getContext('2d');
        var w = this._width, h = this._height;
        for (var y = 0; y < h; y++) {
            for (var x = 0; x < w; x++) {
                var cell = x + y;
                ctx.fillStyle = (cell % 2 === 0) ? '#cccccc' : '#999999';
                ctx.fillRect(x, y, 1, 1);
            }
        }
    }

    // =============================================================
    //  GRID OVERLAY — drawn at display resolution for crisp 1px lines
    // =============================================================
    _drawGrid() {
        var z = this._zoom;
        var displayW = this._width * z;
        var displayH = this._height * z;

        // Resize grid canvas to display resolution
        this._gridCanvas.width = displayW;
        this._gridCanvas.height = displayH;

        var ctx = this._gridCanvas.getContext('2d');
        ctx.clearRect(0, 0, displayW, displayH);

        if (!this._showGrid || z < 4) return;

        // When grid is on, grid interval = brushSize so the grid shows aligned cells
        var step = this._brushSize;

        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;

        ctx.beginPath();
        for (var x = 0; x <= this._width; x += step) {
            var px = Math.round(x * z) + 0.5;
            ctx.moveTo(px, 0);
            ctx.lineTo(px, displayH);
        }
        for (var y = 0; y <= this._height; y += step) {
            var py = Math.round(y * z) + 0.5;
            ctx.moveTo(0, py);
            ctx.lineTo(displayW, py);
        }
        ctx.stroke();

        // Draw selection marquee on the grid canvas too
        if (this._selection) {
            this._drawSelectionOutline(ctx, z);
        }
    }

    _drawSelectionOutline(ctx, z) {
        var s = this._selection;
        if (!s) return;
        var x = s.x * z, y = s.y * z, w = s.w * z, h = s.h * z;

        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -this._selectionDashOffset;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, w, h);
        ctx.strokeStyle = '#000000';
        ctx.lineDashOffset = -(this._selectionDashOffset + 4);
        ctx.strokeRect(x + 0.5, y + 0.5, w, h);
        ctx.restore();
    }

    _startSelectionAnim() {
        if (this._selectionAnimFrame) return;
        var self = this;
        var animate = function() {
            self._selectionDashOffset = (self._selectionDashOffset + 0.5) % 8;
            self._drawGrid();
            self._selectionAnimFrame = requestAnimationFrame(animate);
        };
        this._selectionAnimFrame = requestAnimationFrame(animate);
    }

    _stopSelectionAnim() {
        if (this._selectionAnimFrame) {
            cancelAnimationFrame(this._selectionAnimFrame);
            this._selectionAnimFrame = null;
        }
    }

    // =============================================================
    //  COMPOSITE — flatten all visible layers onto mainCanvas
    // =============================================================
    _composite() {
        var ctx = this._mainCanvas.getContext('2d');
        ctx.clearRect(0, 0, this._width, this._height);
        for (var i = 0; i < this._layers.length; i++) {
            var layer = this._layers[i];
            if (!layer.visible) continue;
            ctx.globalAlpha = layer.opacity;
            ctx.drawImage(layer.canvas, 0, 0);
        }
        ctx.globalAlpha = 1;

        // Draw floating selection on composite
        if (this._selection && this._selectionData) {
            ctx.putImageData(this._selectionData, this._selection.x, this._selection.y);
        }

        // Update tile preview if visible
        if (this._tilePreviewVisible) this._updateTilePreview();
    }

    // =============================================================
    //  COORDINATE CONVERSION & SNAPPING
    // =============================================================
    _screenToPixel(clientX, clientY) {
        var rect = this._canvasWrapper.getBoundingClientRect();
        var x = Math.floor((clientX - rect.left) / this._zoom);
        var y = Math.floor((clientY - rect.top) / this._zoom);
        return { x: x, y: y };
    }

    // When grid is on, snap coordinates to brushSize grid
    _snap(pos) {
        if (!this._showGrid || this._brushSize <= 1) return pos;
        var s = this._brushSize;
        return {
            x: Math.floor(pos.x / s) * s,
            y: Math.floor(pos.y / s) * s
        };
    }

    _inBounds(x, y) {
        return x >= 0 && x < this._width && y >= 0 && y < this._height;
    }

    // =============================================================
    //  PIXEL OPERATIONS
    // =============================================================
    _getActiveCtx() {
        var layer = this._layers[this._activeLayerIdx];
        return layer ? layer.ctx : null;
    }

    _plotPixel(ctx, x, y, color) {
        if (!this._inBounds(x, y)) return;
        if (color === 'erase') {
            ctx.clearRect(x, y, 1, 1);
        } else {
            ctx.fillStyle = color;
            ctx.fillRect(x, y, 1, 1);
        }
    }

    _plotBrush(ctx, cx, cy, color) {
        var s = this._brushSize;
        if (s === 1) {
            this._plotPixel(ctx, cx, cy, color);
            return;
        }
        var offset = Math.floor((s - 1) / 2);
        for (var dy = 0; dy < s; dy++) {
            for (var dx = 0; dx < s; dx++) {
                this._plotPixel(ctx, cx - offset + dx, cy - offset + dy, color);
            }
        }
    }

    _getPixelColor(x, y) {
        var ctx = this._mainCanvas.getContext('2d');
        var d = ctx.getImageData(x, y, 1, 1).data;
        if (d[3] === 0) return null;
        return '#' + ((1 << 24) + (d[0] << 16) + (d[1] << 8) + d[2]).toString(16).slice(1);
    }

    // =============================================================
    //  DRAWING TOOLS
    // =============================================================
    _doPencil(x, y) {
        var ctx = this._getActiveCtx();
        if (!ctx) return;
        this._plotBrush(ctx, x, y, this._fgColor);
        this._composite();
    }

    _doEraser(x, y) {
        var ctx = this._getActiveCtx();
        if (!ctx) return;
        this._plotBrush(ctx, x, y, 'erase');
        this._composite();
    }

    _doLine(last, cur) {
        var pCtx = this._previewCanvas.getContext('2d');
        pCtx.clearRect(0, 0, this._width, this._height);
        var self = this;
        var color = this._fgColor;
        this._bresenham(last.x, last.y, cur.x, cur.y, function(px, py) {
            self._plotBrushOnCtx(pCtx, px, py, color);
        });
    }

    _commitLine(start, end) {
        var ctx = this._getActiveCtx();
        if (!ctx) return;
        var color = this._fgColor;
        var self = this;
        this._bresenham(start.x, start.y, end.x, end.y, function(px, py) {
            self._plotBrush(ctx, px, py, color);
        });
        this._previewCanvas.getContext('2d').clearRect(0, 0, this._width, this._height);
        this._composite();
    }

    _doRect(start, end, preview) {
        var targetCtx = preview
            ? this._previewCanvas.getContext('2d')
            : this._getActiveCtx();
        if (!targetCtx) return;
        if (preview) targetCtx.clearRect(0, 0, this._width, this._height);

        var x0 = Math.min(start.x, end.x);
        var y0 = Math.min(start.y, end.y);
        var x1 = Math.max(start.x, end.x);
        var y1 = Math.max(start.y, end.y);
        var color = this._fgColor;

        if (this._shapeFilled) {
            for (var yy = y0; yy <= y1; yy++) {
                for (var xx = x0; xx <= x1; xx++) {
                    this._plotPixel(targetCtx, xx, yy, color);
                }
            }
        } else {
            for (var xx = x0; xx <= x1; xx++) {
                this._plotPixel(targetCtx, xx, y0, color);
                this._plotPixel(targetCtx, xx, y1, color);
            }
            for (var yy = y0; yy <= y1; yy++) {
                this._plotPixel(targetCtx, x0, yy, color);
                this._plotPixel(targetCtx, x1, yy, color);
            }
        }

        if (!preview) {
            this._previewCanvas.getContext('2d').clearRect(0, 0, this._width, this._height);
            this._composite();
        }
    }

    _doEllipse(start, end, preview) {
        var targetCtx = preview
            ? this._previewCanvas.getContext('2d')
            : this._getActiveCtx();
        if (!targetCtx) return;
        if (preview) targetCtx.clearRect(0, 0, this._width, this._height);

        var x0 = Math.min(start.x, end.x);
        var y0 = Math.min(start.y, end.y);
        var x1 = Math.max(start.x, end.x);
        var y1 = Math.max(start.y, end.y);
        var cx = (x0 + x1) / 2;
        var cy = (y0 + y1) / 2;
        var rx = (x1 - x0) / 2;
        var ry = (y1 - y0) / 2;
        var color = this._fgColor;

        if (rx < 0.5 || ry < 0.5) {
            this._plotPixel(targetCtx, Math.round(cx), Math.round(cy), color);
        } else if (this._shapeFilled) {
            for (var yy = y0; yy <= y1; yy++) {
                for (var xx = x0; xx <= x1; xx++) {
                    var dx = (xx - cx) / rx;
                    var dy = (yy - cy) / ry;
                    if (dx * dx + dy * dy <= 1.0) {
                        this._plotPixel(targetCtx, xx, yy, color);
                    }
                }
            }
        } else {
            this._midpointEllipse(targetCtx, Math.round(cx), Math.round(cy), Math.round(rx), Math.round(ry), color);
        }

        if (!preview) {
            this._previewCanvas.getContext('2d').clearRect(0, 0, this._width, this._height);
            this._composite();
        }
    }

    _midpointEllipse(ctx, cx, cy, rx, ry, color) {
        if (rx === 0 && ry === 0) { this._plotPixel(ctx, cx, cy, color); return; }
        if (rx === 0) {
            for (var y = -ry; y <= ry; y++) this._plotPixel(ctx, cx, cy + y, color);
            return;
        }
        if (ry === 0) {
            for (var x = -rx; x <= rx; x++) this._plotPixel(ctx, cx + x, cy, color);
            return;
        }

        var x = 0, y = ry;
        var rx2 = rx * rx, ry2 = ry * ry;
        var twoRx2 = 2 * rx2, twoRy2 = 2 * ry2;
        var px = 0, py = twoRx2 * y;
        var p = Math.round(ry2 - rx2 * ry + 0.25 * rx2);

        this._plot4(ctx, cx, cy, x, y, color);
        while (px < py) {
            x++; px += twoRy2;
            if (p < 0) { p += ry2 + px; }
            else { y--; py -= twoRx2; p += ry2 + px - py; }
            this._plot4(ctx, cx, cy, x, y, color);
        }
        p = Math.round(ry2 * (x + 0.5) * (x + 0.5) + rx2 * (y - 1) * (y - 1) - rx2 * ry2);
        while (y > 0) {
            y--; py -= twoRx2;
            if (p > 0) { p += rx2 - py; }
            else { x++; px += twoRy2; p += rx2 - py + px; }
            this._plot4(ctx, cx, cy, x, y, color);
        }
    }

    _plot4(ctx, cx, cy, x, y, color) {
        this._plotPixel(ctx, cx + x, cy + y, color);
        this._plotPixel(ctx, cx - x, cy + y, color);
        this._plotPixel(ctx, cx + x, cy - y, color);
        this._plotPixel(ctx, cx - x, cy - y, color);
    }

    _doFloodFill(startX, startY) {
        var ctx = this._getActiveCtx();
        if (!ctx || !this._inBounds(startX, startY)) return;

        var w = this._width, h = this._height;
        var imageData = ctx.getImageData(0, 0, w, h);
        var data = imageData.data;

        var targetIdx = (startY * w + startX) * 4;
        var targetR = data[targetIdx], targetG = data[targetIdx + 1];
        var targetB = data[targetIdx + 2], targetA = data[targetIdx + 3];

        var fillRGB = this._hexToRGB(this._fgColor);
        if (targetR === fillRGB.r && targetG === fillRGB.g && targetB === fillRGB.b && targetA === 255) return;

        var stack = [[startX, startY]];
        var visited = new Uint8Array(w * h);

        while (stack.length > 0) {
            var p = stack.pop();
            var px = p[0], py = p[1];
            if (px < 0 || px >= w || py < 0 || py >= h) continue;
            var vi = py * w + px;
            if (visited[vi]) continue;

            var idx = vi * 4;
            if (data[idx] !== targetR || data[idx + 1] !== targetG ||
                data[idx + 2] !== targetB || data[idx + 3] !== targetA) continue;

            visited[vi] = 1;
            data[idx] = fillRGB.r;
            data[idx + 1] = fillRGB.g;
            data[idx + 2] = fillRGB.b;
            data[idx + 3] = 255;

            stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
        }

        ctx.putImageData(imageData, 0, 0);
        this._composite();
    }

    _doEyedropper(x, y) {
        var color = this._getPixelColor(x, y);
        if (color) {
            this._setForegroundColor(color);
        }
    }

    // =============================================================
    //  SELECTION TOOL
    // =============================================================
    _clearSelection() {
        if (this._selection && this._selectionData) {
            // Stamp floating selection back onto the active layer
            this._stampSelection();
        }
        this._selection = null;
        this._selectionData = null;
        this._selMoving = false;
        this._selMoveStart = null;
        this._stopSelectionAnim();
        this._drawGrid();
        this._composite();
    }

    _stampSelection() {
        // Put the floating selection data back onto the active layer
        if (!this._selection || !this._selectionData) return;
        var ctx = this._getActiveCtx();
        if (!ctx) return;
        ctx.putImageData(this._selectionData, this._selection.x, this._selection.y);
    }

    _startSelection(pos) {
        // If we had a previous floating selection, stamp it first
        if (this._selectionData) {
            this._saveUndo();
            this._stampSelection();
            this._selectionData = null;
        }
        this._selection = { x: pos.x, y: pos.y, w: 0, h: 0 };
        this._selMoving = false;
    }

    _updateSelection(pos) {
        if (!this._selection || this._selMoving) return;
        var s = this._selection;
        s.w = pos.x - s.x;
        s.h = pos.y - s.y;
        this._drawGrid();
    }

    _finalizeSelection() {
        if (!this._selection) return;
        var s = this._selection;
        // Normalize negative width/height
        if (s.w < 0) { s.x += s.w; s.w = -s.w; }
        if (s.h < 0) { s.y += s.h; s.h = -s.h; }
        // Clamp to bounds
        s.x = Math.max(0, s.x);
        s.y = Math.max(0, s.y);
        s.w = Math.min(this._width - s.x, s.w);
        s.h = Math.min(this._height - s.y, s.h);

        if (s.w <= 0 || s.h <= 0) {
            this._selection = null;
            this._stopSelectionAnim();
            this._drawGrid();
            return;
        }

        this._startSelectionAnim();
    }

    _liftSelection() {
        // Cut the selected region from the active layer into a floating selection
        if (!this._selection || this._selectionData) return;
        var s = this._selection;
        var ctx = this._getActiveCtx();
        if (!ctx) return;

        this._saveUndo();
        this._selectionData = ctx.getImageData(s.x, s.y, s.w, s.h);
        // Clear the source region on the layer
        ctx.clearRect(s.x, s.y, s.w, s.h);
        this._composite();
    }

    _isInsideSelection(pos) {
        if (!this._selection) return false;
        var s = this._selection;
        var nx = s.w < 0 ? s.x + s.w : s.x;
        var ny = s.h < 0 ? s.y + s.h : s.y;
        var nw = Math.abs(s.w);
        var nh = Math.abs(s.h);
        return pos.x >= nx && pos.x < nx + nw && pos.y >= ny && pos.y < ny + nh;
    }

    _deleteSelection() {
        if (!this._selection) return;
        if (this._selectionData) {
            // Just discard the floating selection
            this._selectionData = null;
        } else {
            // Clear the selected region on the active layer
            this._saveUndo();
            var s = this._selection;
            var ctx = this._getActiveCtx();
            if (ctx) ctx.clearRect(s.x, s.y, s.w, s.h);
        }
        this._selection = null;
        this._stopSelectionAnim();
        this._drawGrid();
        this._composite();
    }

    _copySelection() {
        if (!this._selection) return;
        var s = this._selection;
        if (s.w <= 0 || s.h <= 0) return;

        if (this._selectionData) {
            // Copy the floating selection data
            this._clipboard = {
                imageData: new ImageData(
                    new Uint8ClampedArray(this._selectionData.data),
                    this._selectionData.width,
                    this._selectionData.height
                ),
                w: s.w,
                h: s.h
            };
        } else {
            // Copy from the active layer
            var ctx = this._getActiveCtx();
            if (!ctx) return;
            this._clipboard = {
                imageData: ctx.getImageData(s.x, s.y, s.w, s.h),
                w: s.w,
                h: s.h
            };
        }

        if (typeof elxaOS !== 'undefined' && elxaOS.showToast) {
            elxaOS.showToast('Copied ' + s.w + 'x' + s.h + ' selection', 'info');
        }
    }

    _cutSelection() {
        if (!this._selection) return;
        this._copySelection();
        this._deleteSelection();
    }

    _pasteClipboard() {
        if (!this._clipboard) return;
        // Stamp any existing floating selection
        if (this._selectionData) {
            this._stampSelection();
        }
        this._saveUndo();

        var cb = this._clipboard;
        // Paste as a new floating selection at top-left
        this._selection = { x: 0, y: 0, w: cb.w, h: cb.h };
        this._selectionData = new ImageData(
            new Uint8ClampedArray(cb.imageData.data),
            cb.imageData.width,
            cb.imageData.height
        );

        // Switch to select tool so user can move it
        this._setToolByKey('select');
        this._startSelectionAnim();
        this._composite();
        this._drawGrid();
    }

    // =============================================================
    //  BRESENHAM LINE
    // =============================================================
    _bresenham(x0, y0, x1, y1, plot) {
        var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
        var sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
        var err = dx - dy;
        while (true) {
            plot(x0, y0);
            if (x0 === x1 && y0 === y1) break;
            var e2 = 2 * err;
            if (e2 > -dy) { err -= dy; x0 += sx; }
            if (e2 < dx) { err += dx; y0 += sy; }
        }
    }

    _plotBrushOnCtx(ctx, cx, cy, color) {
        var s = this._brushSize;
        if (s === 1) { this._plotPixel(ctx, cx, cy, color); return; }
        var offset = Math.floor((s - 1) / 2);
        for (var dy = 0; dy < s; dy++) {
            for (var dx = 0; dx < s; dx++) {
                this._plotPixel(ctx, cx - offset + dx, cy - offset + dy, color);
            }
        }
    }

    _interpolateDraw(prev, cur, drawFn) {
        if (!prev) { drawFn.call(this, cur.x, cur.y); return; }
        var self = this;
        this._bresenham(prev.x, prev.y, cur.x, cur.y, function(px, py) {
            drawFn.call(self, px, py);
        });
    }

    // =============================================================
    //  COLOR MANAGEMENT
    // =============================================================
    _setForegroundColor(hex) {
        hex = hex.toLowerCase();
        this._fgColor = hex;
        this._addRecentColor(hex);
        this._updateColorUI();
    }

    _setBackgroundColor(hex) {
        hex = hex.toLowerCase();
        this._bgColor = hex;
        this._updateColorUI();
    }

    _swapColors() {
        var tmp = this._fgColor;
        this._fgColor = this._bgColor;
        this._bgColor = tmp;
        this._updateColorUI();
    }

    _addRecentColor(hex) {
        hex = hex.toLowerCase();
        var idx = this._recentColors.indexOf(hex);
        if (idx !== -1) this._recentColors.splice(idx, 1);
        this._recentColors.unshift(hex);
        if (this._recentColors.length > 16) this._recentColors.pop();
        this._renderRecentColors();
    }

    _updateColorUI() {
        if (!this._el) return;
        var fgBox = this._el.querySelector('.ps-color-fg');
        var bgBox = this._el.querySelector('.ps-color-bg');
        var hexInput = this._el.querySelector('.ps-hex-input');
        if (fgBox) fgBox.style.background = this._fgColor;
        if (bgBox) bgBox.style.background = this._bgColor;
        if (hexInput && document.activeElement !== hexInput) hexInput.value = this._fgColor;

        var rgb = this._hexToRGB(this._fgColor);
        var rSlider = this._el.querySelector('.ps-slider-r');
        var gSlider = this._el.querySelector('.ps-slider-g');
        var bSlider = this._el.querySelector('.ps-slider-b');
        if (rSlider) rSlider.value = rgb.r;
        if (gSlider) gSlider.value = rgb.g;
        if (bSlider) bSlider.value = rgb.b;

        var rVal = this._el.querySelector('.ps-val-r');
        var gVal = this._el.querySelector('.ps-val-g');
        var bVal = this._el.querySelector('.ps-val-b');
        if (rVal) rVal.textContent = rgb.r;
        if (gVal) gVal.textContent = rgb.g;
        if (bVal) bVal.textContent = rgb.b;
    }

    _hexToRGB(hex) {
        var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 0, g: 0, b: 0 };
    }

    _rgbToHex(r, g, b) {
        return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }

    // =============================================================
    //  PALETTE MANAGEMENT
    // =============================================================
    _loadPalette(name) {
        this._currentPalette = name;
        this._renderPalette();
        var select = this._el.querySelector('.ps-palette-select');
        if (select) select.value = name;
    }

    _renderPalette() {
        var grid = this._el.querySelector('.ps-palette-grid');
        var select = this._el.querySelector('.ps-palette-select');
        if (!grid || !select) return;

        select.innerHTML = '';
        var names = Object.keys(PixelStudioProgram.PALETTES);
        for (var i = 0; i < names.length; i++) {
            var opt = document.createElement('option');
            opt.value = names[i];
            opt.textContent = names[i];
            if (names[i] === this._currentPalette) opt.selected = true;
            select.appendChild(opt);
        }

        var colors = PixelStudioProgram.PALETTES[this._currentPalette] || [];
        grid.innerHTML = '';
        for (var i = 0; i < colors.length; i++) {
            var swatch = document.createElement('div');
            swatch.className = 'ps-palette-swatch';
            swatch.style.background = colors[i];
            swatch.dataset.color = colors[i];
            grid.appendChild(swatch);
        }
    }

    _renderRecentColors() {
        var container = this._el.querySelector('.ps-recent-colors');
        if (!container) return;
        container.innerHTML = '';
        for (var i = 0; i < this._recentColors.length; i++) {
            var swatch = document.createElement('div');
            swatch.className = 'ps-recent-swatch';
            swatch.style.background = this._recentColors[i];
            swatch.dataset.color = this._recentColors[i];
            container.appendChild(swatch);
        }
    }

    // =============================================================
    //  LAYERS
    // =============================================================
    _addLayer(name, saveUndo) {
        if (this._layers.length >= 8) return;
        if (saveUndo !== false) this._saveUndo();

        var canvas = document.createElement('canvas');
        canvas.width = this._width;
        canvas.height = this._height;
        var ctx = canvas.getContext('2d');

        var layer = {
            name: name || ('Layer ' + (this._layers.length + 1)),
            canvas: canvas,
            ctx: ctx,
            visible: true,
            opacity: 1.0
        };

        this._layers.splice(this._activeLayerIdx + (this._layers.length > 0 ? 1 : 0), 0, layer);
        if (this._layers.length > 1) this._activeLayerIdx = Math.min(this._activeLayerIdx + 1, this._layers.length - 1);

        this._renderLayersPanel();
        this._composite();
    }

    _removeLayer(idx) {
        if (this._layers.length <= 1) return;
        this._saveUndo();
        this._layers.splice(idx, 1);
        if (this._activeLayerIdx >= this._layers.length) {
            this._activeLayerIdx = this._layers.length - 1;
        }
        this._renderLayersPanel();
        this._composite();
    }

    _duplicateLayer(idx) {
        if (this._layers.length >= 8) return;
        this._saveUndo();
        var src = this._layers[idx];
        var canvas = document.createElement('canvas');
        canvas.width = this._width;
        canvas.height = this._height;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(src.canvas, 0, 0);

        var layer = {
            name: src.name + ' copy',
            canvas: canvas,
            ctx: ctx,
            visible: src.visible,
            opacity: src.opacity
        };
        this._layers.splice(idx + 1, 0, layer);
        this._activeLayerIdx = idx + 1;
        this._renderLayersPanel();
        this._composite();
    }

    _mergeDown(idx) {
        if (idx <= 0 || idx >= this._layers.length) return;
        this._saveUndo();
        var upper = this._layers[idx];
        var lower = this._layers[idx - 1];
        lower.ctx.globalAlpha = upper.opacity;
        lower.ctx.drawImage(upper.canvas, 0, 0);
        lower.ctx.globalAlpha = 1;
        this._layers.splice(idx, 1);
        this._activeLayerIdx = idx - 1;
        this._renderLayersPanel();
        this._composite();
    }

    _moveLayerUp(idx) {
        if (idx >= this._layers.length - 1) return;
        this._saveUndo();
        var tmp = this._layers[idx];
        this._layers[idx] = this._layers[idx + 1];
        this._layers[idx + 1] = tmp;
        this._activeLayerIdx = idx + 1;
        this._renderLayersPanel();
        this._composite();
    }

    _moveLayerDown(idx) {
        if (idx <= 0) return;
        this._saveUndo();
        var tmp = this._layers[idx];
        this._layers[idx] = this._layers[idx - 1];
        this._layers[idx - 1] = tmp;
        this._activeLayerIdx = idx - 1;
        this._renderLayersPanel();
        this._composite();
    }

    _selectLayer(idx) {
        this._activeLayerIdx = idx;
        this._renderLayersPanel();
    }

    _toggleLayerVisibility(idx) {
        this._layers[idx].visible = !this._layers[idx].visible;
        this._renderLayersPanel();
        this._composite();
    }

    _renderLayersPanel() {
        var list = this._el.querySelector('.ps-layers-list');
        var countEl = this._el.querySelector('.ps-layer-count');
        if (!list) return;
        if (countEl) countEl.textContent = '(' + this._layers.length + '/8)';

        list.innerHTML = '';
        for (var i = this._layers.length - 1; i >= 0; i--) {
            var layer = this._layers[i];
            var item = document.createElement('div');
            item.className = 'ps-layer-item' + (i === this._activeLayerIdx ? ' active' : '') + (layer.visible ? '' : ' layer-hidden');
            item.dataset.layerIdx = i;
            item.innerHTML =
                '<button class="ps-layer-vis' + (layer.visible ? '' : ' ps-vis-off') + '" data-layer-vis="' + i + '">' +
                    '<span class="mdi ' + (layer.visible ? 'mdi-eye' : 'mdi-eye-off') + '"></span>' +
                '</button>' +
                '<span class="ps-layer-name">' + layer.name + '</span>' +
                '<span class="ps-layer-opacity">' + Math.round(layer.opacity * 100) + '%</span>';
            list.appendChild(item);
        }
    }

    // =============================================================
    //  UNDO / REDO
    // =============================================================
    _saveUndo() {
        var snapshot = [];
        for (var i = 0; i < this._layers.length; i++) {
            var l = this._layers[i];
            snapshot.push({
                name: l.name,
                visible: l.visible,
                opacity: l.opacity,
                imageData: l.ctx.getImageData(0, 0, this._width, this._height)
            });
        }
        this._undoStack.push({
            layers: snapshot,
            activeIdx: this._activeLayerIdx
        });
        if (this._undoStack.length > this._maxUndo) this._undoStack.shift();
        this._redoStack = [];
        this._saved = false;
    }

    _undo() {
        if (this._undoStack.length === 0) return;
        var current = [];
        for (var i = 0; i < this._layers.length; i++) {
            var l = this._layers[i];
            current.push({
                name: l.name,
                visible: l.visible,
                opacity: l.opacity,
                imageData: l.ctx.getImageData(0, 0, this._width, this._height)
            });
        }
        this._redoStack.push({ layers: current, activeIdx: this._activeLayerIdx });

        var snap = this._undoStack.pop();
        this._restoreSnapshot(snap);
    }

    _redo() {
        if (this._redoStack.length === 0) return;
        var current = [];
        for (var i = 0; i < this._layers.length; i++) {
            var l = this._layers[i];
            current.push({
                name: l.name,
                visible: l.visible,
                opacity: l.opacity,
                imageData: l.ctx.getImageData(0, 0, this._width, this._height)
            });
        }
        this._undoStack.push({ layers: current, activeIdx: this._activeLayerIdx });

        var snap = this._redoStack.pop();
        this._restoreSnapshot(snap);
    }

    _restoreSnapshot(snap) {
        this._layers = [];
        for (var i = 0; i < snap.layers.length; i++) {
            var s = snap.layers[i];
            var canvas = document.createElement('canvas');
            canvas.width = this._width;
            canvas.height = this._height;
            var ctx = canvas.getContext('2d');
            ctx.putImageData(s.imageData, 0, 0);
            this._layers.push({
                name: s.name,
                canvas: canvas,
                ctx: ctx,
                visible: s.visible,
                opacity: s.opacity
            });
        }
        this._activeLayerIdx = snap.activeIdx;
        this._renderLayersPanel();
        this._composite();
    }

    // =============================================================
    //  ZOOM
    // =============================================================
    _setZoom(z) {
        this._zoom = Math.max(1, Math.min(64, z));
        this._updateWrapperTransform();
        this._drawGrid();
    }

    _zoomIn() { this._setZoom(this._zoom + Math.max(1, Math.floor(this._zoom * 0.25))); }
    _zoomOut() { this._setZoom(this._zoom - Math.max(1, Math.floor(this._zoom * 0.25))); }

    // =============================================================
    //  TILE PREVIEW
    // =============================================================
    _toggleTilePreview() {
        this._tilePreviewVisible = !this._tilePreviewVisible;
        if (this._tilePanel) {
            this._tilePanel.classList.toggle('visible', this._tilePreviewVisible);
        }
        if (this._tilePreviewVisible) this._updateTilePreview();
    }

    _updateTilePreview() {
        if (!this._tileCanvas || !this._tilePreviewVisible) return;
        var repeat = 6;
        var tileW = this._width * repeat;
        var tileH = this._height * repeat;
        var maxDim = 260;
        var scale = Math.min(maxDim / tileW, maxDim / tileH, 1);
        this._tileCanvas.width = Math.round(tileW * scale);
        this._tileCanvas.height = Math.round(tileH * scale);
        this._tileCanvas.style.width = this._tileCanvas.width + 'px';
        this._tileCanvas.style.height = this._tileCanvas.height + 'px';

        var ctx = this._tileCanvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        var cellW = this._tileCanvas.width / repeat;
        var cellH = this._tileCanvas.height / repeat;
        for (var ty = 0; ty < repeat; ty++) {
            for (var tx = 0; tx < repeat; tx++) {
                ctx.drawImage(this._mainCanvas, tx * cellW, ty * cellH, cellW, cellH);
            }
        }
    }

    _setAsWallpaper() {
        var repeat = 16;
        var tileCanvas = document.createElement('canvas');
        tileCanvas.width = this._width * repeat;
        tileCanvas.height = this._height * repeat;
        var ctx = tileCanvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        for (var ty = 0; ty < repeat; ty++) {
            for (var tx = 0; tx < repeat; tx++) {
                ctx.drawImage(this._mainCanvas, tx * this._width, ty * this._height);
            }
        }
        var dataURL = tileCanvas.toDataURL('image/png');

        var desktop = document.querySelector('.desktop');
        if (desktop) {
            desktop.style.backgroundImage = 'url(' + dataURL + ')';
            desktop.style.backgroundSize = 'cover';
            desktop.style.backgroundPosition = 'center';
        }

        if (typeof elxaOS !== 'undefined' && elxaOS.showToast) {
            elxaOS.showToast('Wallpaper set from Pixel Studio!', 'success');
        }
    }

    // =============================================================
    //  FILE SAVE / OPEN (Pictures folder)
    // =============================================================
    _saveDocument() {
        if (this._filename) {
            this._doSave(this._filename);
        } else {
            this._showSaveAsDialog();
        }
    }

    async _doSave(filename) {
        if (!this.fileSystem) {
            if (typeof elxaOS !== 'undefined' && elxaOS.fileSystem) {
                this.fileSystem = elxaOS.fileSystem;
            } else {
                alert('File system not available.');
                return;
            }
        }

        // Flatten to PNG
        var imageData = this._mainCanvas.toDataURL('image/png');
        var savePath = ['root', 'Pictures'];

        if (!this.fileSystem.createFile(savePath, filename, imageData)) {
            ElxaUI.showMessage('Save failed. Check the folder and filename.', 'error');
            return;
        }

        this._filename = filename;
        this._saved = true;
        if (!await this.fileSystem.whenSaved()) { this._saved = false; return; }

        if (typeof elxaOS !== 'undefined' && elxaOS.showToast) {
            elxaOS.showToast('Saved ' + filename, 'success');
        }
    }

    _showSaveAsDialog() {
        var defaultName = this._filename || ('pixel-art-' + this._width + 'x' + this._height + '.png');
        var html = '<div class="ps-new-dialog">' +
            '<h3><span class="mdi mdi-content-save"></span> Save As</h3>' +
            '<label>Filename</label>' +
            '<input type="text" class="ps-save-filename" value="' + ElxaUI.escapeText(defaultName) + '" spellcheck="false">' +
            '<div style="color:#888;font-size:10px;margin-bottom:8px">Saves to Pictures folder as PNG</div>' +
            '<div class="ps-dialog-btns">' +
            '<button class="ps-dialog-btn ps-btn-cancel" data-action="cancel-dialog">Cancel</button>' +
            '<button class="ps-dialog-btn ps-btn-primary" data-action="confirm-saveas">Save</button>' +
            '</div></div>';
        this._showDialog(html);

        var input = this._el.querySelector('.ps-save-filename');
        if (input) { input.focus(); input.select(); }
    }

    _doSaveAs() {
        var input = this._el.querySelector('.ps-save-filename');
        if (!input) return;
        var filename = input.value.trim();
        if (!filename) return;
        if (!filename.toLowerCase().endsWith('.png')) filename += '.png';
        this._doSave(filename);
        this._dismissDialog();
    }

    _showOpenDialog() {
        if (!this.fileSystem) {
            if (typeof elxaOS !== 'undefined' && elxaOS.fileSystem) {
                this.fileSystem = elxaOS.fileSystem;
            } else {
                alert('File system not available.');
                return;
            }
        }

        var files = this.fileSystem.listContents(['root', 'Pictures']);
        var imageFiles = files.filter(function(f) {
            return f.name.endsWith('.png') || f.name.endsWith('.jpg') || f.name.endsWith('.jpeg');
        });

        if (imageFiles.length === 0) {
            alert('No image files found in Pictures folder.');
            return;
        }

        var html = '<div class="ps-new-dialog" style="min-width:280px">' +
            '<h3><span class="mdi mdi-folder-open"></span> Open from Pictures</h3>' +
            '<div class="ps-open-file-list" style="max-height:200px;overflow-y:auto;margin-bottom:10px">';
        for (var i = 0; i < imageFiles.length; i++) {
            html += '<div class="ps-open-file-item" data-filename="' + ElxaUI.escapeText(imageFiles[i].name) + '" ' +
                'style="padding:4px 6px;cursor:pointer;border-radius:3px;font-size:11px;display:flex;align-items:center;gap:4px">' +
                '<span class="mdi mdi-file-image" style="color:#7a7aff"></span> ' + ElxaUI.escapeText(imageFiles[i].name) + '</div>';
        }
        html += '</div>' +
            '<div class="ps-dialog-btns">' +
            '<button class="ps-dialog-btn ps-btn-cancel" data-action="cancel-dialog">Cancel</button>' +
            '<button class="ps-dialog-btn ps-btn-primary" data-action="confirm-open">Open</button>' +
            '</div></div>';

        this._showDialog(html);

        // File selection highlighting
        var list = this._el.querySelector('.ps-open-file-list');
        if (list) {
            list.addEventListener('click', function(e) {
                var item = e.target.closest('.ps-open-file-item');
                if (!item) return;
                list.querySelectorAll('.ps-open-file-item').forEach(function(el) {
                    el.style.background = '';
                });
                item.style.background = '#5a5aaa';
                item.classList.add('selected');
            });
        }
    }

    _doOpen() {
        var selected = this._el.querySelector('.ps-open-file-item.selected');
        if (!selected) { alert('Please select a file.'); return; }
        var filename = selected.dataset.filename;

        var file = this.fileSystem.getFile(['root', 'Pictures'], filename);
        if (!file) { alert('File not found: ' + filename); return; }

        var self = this;
        var img = new Image();
        img.onload = function() {
            // Resize canvas to image dimensions (clamped to max 128)
            var w = Math.min(img.width, 128);
            var h = Math.min(img.height, 128);
            self._initCanvas(w, h);
            // Draw image onto layer 1
            var ctx = self._getActiveCtx();
            if (ctx) {
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(img, 0, 0, w, h);
            }
            self._filename = filename;
            self._saved = true;
            self._composite();
            self._renderLayersPanel();
            self._updateStatusBar();
            self._dismissDialog();

            if (typeof elxaOS !== 'undefined' && elxaOS.showToast) {
                elxaOS.showToast('Opened ' + filename, 'success');
            }
        };
        img.onerror = function() {
            alert('Error loading image file.');
        };
        img.src = file.content;
    }

    // =============================================================
    //  EXPORT
    // =============================================================
    _showExportDialog() {
        var scales = [1, 2, 4, 8, 16];
        var html = '<div class="ps-new-dialog">' +
            '<h3>Export as PNG</h3>' +
            '<label>Scale</label>' +
            '<select class="ps-export-scale">';
        for (var i = 0; i < scales.length; i++) {
            var s = scales[i];
            var w = this._width * s;
            var h = this._height * s;
            html += '<option value="' + s + '"' + (s === 4 ? ' selected' : '') + '>' + s + 'x (' + w + ' x ' + h + ')</option>';
        }
        html += '</select>' +
            '<div class="ps-dialog-btns">' +
            '<button class="ps-dialog-btn ps-btn-cancel" data-action="cancel-dialog">Cancel</button>' +
            '<button class="ps-dialog-btn ps-btn-primary" data-action="confirm-export">Export</button>' +
            '</div></div>';

        this._showDialog(html);
    }

    _doExport(scale) {
        var exportCanvas = document.createElement('canvas');
        exportCanvas.width = this._width * scale;
        exportCanvas.height = this._height * scale;
        var ctx = exportCanvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this._mainCanvas, 0, 0, exportCanvas.width, exportCanvas.height);

        var link = document.createElement('a');
        link.download = 'pixel-art-' + this._width + 'x' + this._height + '-' + scale + 'x.png';
        link.href = exportCanvas.toDataURL('image/png');
        link.click();

        this._dismissDialog();
    }

    // =============================================================
    //  NEW PROJECT DIALOG
    // =============================================================
    _showNewDialog() {
        var sizes = [8, 16, 32, 48, 64, 96, 128];
        var html = '<div class="ps-new-dialog">' +
            '<h3>New Canvas</h3>' +
            '<label>Width</label>' +
            '<select class="ps-new-width">';
        for (var i = 0; i < sizes.length; i++) {
            html += '<option value="' + sizes[i] + '"' + (sizes[i] === 32 ? ' selected' : '') + '>' + sizes[i] + ' px</option>';
        }
        html += '</select>' +
            '<label>Height</label>' +
            '<select class="ps-new-height">';
        for (var i = 0; i < sizes.length; i++) {
            html += '<option value="' + sizes[i] + '"' + (sizes[i] === 32 ? ' selected' : '') + '>' + sizes[i] + ' px</option>';
        }
        html += '</select>' +
            '<div class="ps-dialog-btns">' +
            '<button class="ps-dialog-btn ps-btn-cancel" data-action="cancel-dialog">Cancel</button>' +
            '<button class="ps-dialog-btn ps-btn-primary" data-action="confirm-new">Create</button>' +
            '</div></div>';

        this._showDialog(html);
    }

    _showDialog(html) {
        this._dismissDialog();
        var overlay = document.createElement('div');
        overlay.className = 'ps-dialog-overlay';
        overlay.style.cssText = 'position:absolute;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.4);z-index:199;';
        overlay.innerHTML = html;
        this._el.appendChild(overlay);
    }

    _dismissDialog() {
        var existing = this._el.querySelector('.ps-dialog-overlay');
        if (existing) existing.remove();
    }

    // =============================================================
    //  STATUS BAR
    // =============================================================
    _updateStatusBar() {
        if (!this._statusBar) return;
        var sSize = this._el.querySelector('.ps-status-size');
        if (sSize) sSize.textContent = this._width + ' x ' + this._height;
    }

    _updateStatusPos(x, y) {
        var sPos = this._el.querySelector('.ps-status-pos');
        if (sPos) sPos.textContent = (this._inBounds(x, y) ? x + ', ' + y : '\u2014');
    }

    _updateStatusTool() {
        var names = {
            pencil: 'Pencil', eraser: 'Eraser', fill: 'Fill Bucket',
            line: 'Line', rect: 'Rectangle', ellipse: 'Ellipse',
            eyedropper: 'Eyedropper', select: 'Select'
        };
        var sTool = this._el.querySelector('.ps-status-tool');
        if (sTool) sTool.textContent = names[this._tool] || this._tool;
    }

    // =============================================================
    //  EVENT LISTENERS
    // =============================================================
    _setupEventListeners() {
        var self = this;
        var el = this._el;

        // ---- Toolbar buttons ----
        el.addEventListener('click', function(e) {
            var btn = e.target.closest('[data-action]');
            if (btn) {
                var action = btn.dataset.action;
                switch (action) {
                    case 'new': self._showNewDialog(); break;
                    case 'open': self._showOpenDialog(); break;
                    case 'save': self._saveDocument(); break;
                    case 'saveas': self._showSaveAsDialog(); break;
                    case 'export': self._showExportDialog(); break;
                    case 'undo': self._undo(); break;
                    case 'redo': self._redo(); break;
                    case 'toggle-grid':
                        self._showGrid = !self._showGrid;
                        self._drawGrid();
                        break;
                    case 'toggle-fill':
                        self._shapeFilled = !self._shapeFilled;
                        var lbl = el.querySelector('.ps-fill-label');
                        if (lbl) lbl.textContent = self._shapeFilled ? 'Filled' : 'Outline';
                        var icon = btn.querySelector('.mdi');
                        if (icon) {
                            icon.className = 'mdi ' + (self._shapeFilled ? 'mdi-square' : 'mdi-square-outline');
                        }
                        break;
                    case 'toggle-tile': self._toggleTilePreview(); break;
                    case 'tile-wallpaper': self._setAsWallpaper(); break;
                    case 'close-tile':
                        self._tilePreviewVisible = false;
                        if (self._tilePanel) self._tilePanel.classList.remove('visible');
                        break;
                    case 'zoom-in': self._zoomIn(); break;
                    case 'zoom-out': self._zoomOut(); break;
                    case 'zoom-fit': self._autoFitZoom(); self._updateWrapperTransform(); self._drawGrid(); break;
                    case 'confirm-new':
                        var wSel = el.querySelector('.ps-new-width');
                        var hSel = el.querySelector('.ps-new-height');
                        if (wSel && hSel) {
                            self._initCanvas(parseInt(wSel.value), parseInt(hSel.value));
                            self._filename = null;
                            self._saved = true;
                            self._renderLayersPanel();
                            self._updateStatusBar();
                        }
                        self._dismissDialog();
                        break;
                    case 'confirm-export':
                        var scaleSel = el.querySelector('.ps-export-scale');
                        if (scaleSel) self._doExport(parseInt(scaleSel.value));
                        break;
                    case 'confirm-saveas':
                        self._doSaveAs();
                        break;
                    case 'confirm-open':
                        self._doOpen();
                        break;
                    case 'cancel-dialog': self._dismissDialog(); break;
                }
            }

            // Tool buttons
            var toolBtn = e.target.closest('[data-tool]');
            if (toolBtn) {
                // Commit any floating selection when switching away from select
                if (self._tool === 'select' && toolBtn.dataset.tool !== 'select') {
                    self._clearSelection();
                }
                self._tool = toolBtn.dataset.tool;
                el.querySelectorAll('.ps-tool-btn').forEach(function(b) { b.classList.remove('active'); });
                toolBtn.classList.add('active');
                self._updateStatusTool();
                self._updateCursor();
            }

            // Brush size — also redraw grid when it changes (grid interval = brushSize)
            var brushBtn = e.target.closest('[data-brush]');
            if (brushBtn) {
                self._brushSize = parseInt(brushBtn.dataset.brush);
                el.querySelectorAll('.ps-brush-size-btn').forEach(function(b) { b.classList.remove('active'); });
                brushBtn.classList.add('active');
                self._drawGrid();
            }

            // Layer visibility — check FIRST before layer select
            var visBtn = e.target.closest('[data-layer-vis]');
            if (visBtn) {
                e.stopPropagation();
                self._toggleLayerVisibility(parseInt(visBtn.dataset.layerVis));
                return;
            }

            // Layer actions — check before generic layer select
            var layerAction = e.target.closest('[data-layer-action]');
            if (layerAction) {
                var act = layerAction.dataset.layerAction;
                var ai = self._activeLayerIdx;
                switch (act) {
                    case 'add': self._addLayer(); break;
                    case 'duplicate': self._duplicateLayer(ai); break;
                    case 'merge': self._mergeDown(ai); break;
                    case 'delete': self._removeLayer(ai); break;
                    case 'up': self._moveLayerUp(ai); break;
                    case 'down': self._moveLayerDown(ai); break;
                }
            }

            // Layer select (only if we didn't hit vis or action buttons above)
            var layerItem = e.target.closest('.ps-layer-item');
            if (layerItem) {
                self._selectLayer(parseInt(layerItem.dataset.layerIdx));
            }

            // Palette swatch click
            var swatch = e.target.closest('.ps-palette-swatch, .ps-recent-swatch');
            if (swatch && swatch.dataset.color) {
                self._setForegroundColor(swatch.dataset.color);
            }

            // Color swap
            if (e.target.closest('.ps-color-swap')) {
                self._swapColors();
            }
        });

        // ---- Palette selector ----
        var palSelect = el.querySelector('.ps-palette-select');
        if (palSelect) {
            palSelect.addEventListener('change', function() {
                self._loadPalette(palSelect.value);
            });
        }

        // ---- Hex input ----
        var hexInput = el.querySelector('.ps-hex-input');
        if (hexInput) {
            hexInput.addEventListener('change', function() {
                var val = hexInput.value.trim();
                if (!val.startsWith('#')) val = '#' + val;
                if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                    self._setForegroundColor(val);
                }
            });
        }

        // ---- RGB sliders ----
        ['r', 'g', 'b'].forEach(function(ch) {
            var slider = el.querySelector('.ps-slider-' + ch);
            if (slider) {
                slider.addEventListener('input', function() {
                    var r = parseInt(el.querySelector('.ps-slider-r').value);
                    var g = parseInt(el.querySelector('.ps-slider-g').value);
                    var b = parseInt(el.querySelector('.ps-slider-b').value);
                    self._setForegroundColor(self._rgbToHex(r, g, b));
                });
            }
        });

        // ---- Canvas mouse events ----
        var area = this._canvasArea;

        area.addEventListener('mousedown', function(e) {
            // Ensure window keeps keyboard focus
            var win = document.getElementById('window-' + self._windowId);
            if (win) win.focus();

            if (e.button === 1 || (e.button === 0 && e.altKey)) {
                self._isPanning = true;
                self._panStart = { x: e.clientX - self._panX, y: e.clientY - self._panY };
                area.style.cursor = 'grabbing';
                e.preventDefault();
                return;
            }

            if (e.button !== 0) return;
            var rawPos = self._screenToPixel(e.clientX, e.clientY);

            // --- Select tool ---
            if (self._tool === 'select') {
                if (self._selection && self._isInsideSelection(rawPos)) {
                    // Start moving the selection
                    if (!self._selectionData) self._liftSelection();
                    self._selMoving = true;
                    self._selMoveStart = { x: rawPos.x, y: rawPos.y };
                    self._isDrawing = true;
                } else {
                    // Start new selection (stamps any existing floating selection)
                    self._startSelection(rawPos);
                    self._isDrawing = true;
                }
                return;
            }

            // Snap for drawing tools when grid is on
            var pos = self._snap(rawPos);

            if (self._tool === 'eyedropper') {
                self._doEyedropper(rawPos.x, rawPos.y);
                return;
            }
            if (self._tool === 'fill') {
                self._saveUndo();
                self._doFloodFill(rawPos.x, rawPos.y);
                self._addRecentColor(self._fgColor);
                return;
            }

            self._isDrawing = true;
            self._drawStart = pos;
            self._lastPixel = pos;

            if (self._tool === 'pencil' || self._tool === 'eraser') {
                self._saveUndo();
                if (self._tool === 'pencil') self._doPencil(pos.x, pos.y);
                else self._doEraser(pos.x, pos.y);
            }
        });

        area.addEventListener('mousemove', function(e) {
            var rawPos = self._screenToPixel(e.clientX, e.clientY);
            self._updateStatusPos(rawPos.x, rawPos.y);

            if (self._isPanning) {
                self._panX = e.clientX - self._panStart.x;
                self._panY = e.clientY - self._panStart.y;
                self._updateWrapperTransform();
                return;
            }

            if (!self._isDrawing) return;

            // --- Select tool ---
            if (self._tool === 'select') {
                if (self._selMoving && self._selection) {
                    var dx = rawPos.x - self._selMoveStart.x;
                    var dy = rawPos.y - self._selMoveStart.y;
                    self._selection.x += dx;
                    self._selection.y += dy;
                    self._selMoveStart = { x: rawPos.x, y: rawPos.y };
                    self._composite();
                    self._drawGrid();
                } else {
                    self._updateSelection(rawPos);
                }
                return;
            }

            var pos = self._snap(rawPos);

            if (self._tool === 'pencil') {
                self._interpolateDraw(self._lastPixel, pos, self._doPencil);
                self._lastPixel = pos;
            } else if (self._tool === 'eraser') {
                self._interpolateDraw(self._lastPixel, pos, self._doEraser);
                self._lastPixel = pos;
            } else if (self._tool === 'line') {
                self._doLine(self._drawStart, pos);
            } else if (self._tool === 'rect') {
                self._doRect(self._drawStart, pos, true);
            } else if (self._tool === 'ellipse') {
                self._doEllipse(self._drawStart, pos, true);
            }
        });

        var mouseUpHandler = function(e) {
            if (self._isPanning) {
                self._isPanning = false;
                self._updateCursor();
                return;
            }

            if (!self._isDrawing) return;
            self._isDrawing = false;

            // --- Select tool ---
            if (self._tool === 'select') {
                if (self._selMoving) {
                    self._selMoving = false;
                } else {
                    self._finalizeSelection();
                }
                return;
            }

            var rawPos = self._screenToPixel(e.clientX, e.clientY);
            var pos = self._snap(rawPos);

            if (self._tool === 'line') {
                self._saveUndo();
                self._commitLine(self._drawStart, pos);
            } else if (self._tool === 'rect') {
                self._saveUndo();
                self._doRect(self._drawStart, pos, false);
            } else if (self._tool === 'ellipse') {
                self._saveUndo();
                self._doEllipse(self._drawStart, pos, false);
            }

            self._addRecentColor(self._fgColor);
            self._drawStart = null;
            self._lastPixel = null;
        };

        area.addEventListener('mouseup', mouseUpHandler);
        area.addEventListener('mouseleave', function(e) {
            if (self._isDrawing) mouseUpHandler(e);
            if (self._isPanning) {
                self._isPanning = false;
                self._updateCursor();
            }
        });

        // ---- Mouse wheel zoom ----
        area.addEventListener('wheel', function(e) {
            e.preventDefault();
            if (e.deltaY < 0) self._zoomIn();
            else self._zoomOut();
        }, { passive: false });

        // ---- Right-click = set bg color via eyedropper ----
        area.addEventListener('contextmenu', function(e) {
            e.preventDefault();
            var pos = self._screenToPixel(e.clientX, e.clientY);
            var color = self._getPixelColor(pos.x, pos.y);
            if (color) self._setBackgroundColor(color);
        });

        // ---- Keyboard shortcuts ----
        var win = document.getElementById('window-' + this._windowId);
        if (win) {
            win.setAttribute('tabindex', '-1');
            win.style.outline = 'none';
            win.focus();
            win.addEventListener('keydown', function(e) {
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

                var key = e.key.toLowerCase();
                if (e.ctrlKey && key === 'z') { e.preventDefault(); self._undo(); return; }
                if (e.ctrlKey && key === 'y') { e.preventDefault(); self._redo(); return; }
                if (e.ctrlKey && key === 's') { e.preventDefault(); self._saveDocument(); return; }
                if (e.ctrlKey && key === 'c') { e.preventDefault(); self._copySelection(); return; }
                if (e.ctrlKey && key === 'x') { e.preventDefault(); self._cutSelection(); return; }
                if (e.ctrlKey && key === 'v') { e.preventDefault(); self._pasteClipboard(); return; }

                // Delete selection
                if ((key === 'delete' || key === 'backspace') && self._selection) {
                    e.preventDefault();
                    self._deleteSelection();
                    return;
                }
                // Escape = deselect
                if (key === 'escape' && self._selection) {
                    e.preventDefault();
                    self._clearSelection();
                    return;
                }

                switch (key) {
                    case 'b': self._setToolByKey('pencil'); break;
                    case 'e': self._setToolByKey('eraser'); break;
                    case 'g': self._setToolByKey('fill'); break;
                    case 'i': self._setToolByKey('eyedropper'); break;
                    case 'l': self._setToolByKey('line'); break;
                    case 'r': self._setToolByKey('rect'); break;
                    case 'o': self._setToolByKey('ellipse'); break;
                    case 'm': self._setToolByKey('select'); break;
                    case 'x': self._swapColors(); break;
                    case '=': case '+': self._zoomIn(); break;
                    case '-': self._zoomOut(); break;
                }
            });
        }
    }

    _setToolByKey(tool) {
        if (this._tool === 'select' && tool !== 'select') {
            this._clearSelection();
        }
        this._tool = tool;
        var el = this._el;
        el.querySelectorAll('.ps-tool-btn').forEach(function(b) { b.classList.remove('active'); });
        var btn = el.querySelector('[data-tool="' + tool + '"]');
        if (btn) btn.classList.add('active');
        this._updateStatusTool();
        this._updateCursor();
    }

    _updateCursor() {
        var t = this._tool;
        this._canvasArea.style.cursor =
            t === 'eyedropper' ? 'crosshair' :
            t === 'select' ? 'default' :
            t === 'fill' ? 'cell' : 'crosshair';
    }

    // =============================================================
    //  CLEANUP
    // =============================================================
    _onClose() {
        this._stopSelectionAnim();
        this._layers = [];
        this._undoStack = [];
        this._redoStack = [];
    }
}
