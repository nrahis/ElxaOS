// =============================================================
// SNAKETUNES — Desktop Music Player Program
// Playback is owned by elxaOS.musicService (js/services/music-service.js).
// This file is the UI: library, store, playlists, now-playing view.
// Music keeps playing when this window is closed.
// Depends on: snaketunes-catalog.js, music-service.js
// =============================================================

class SnakeTunesProgram {
    constructor(windowManager, fileSystem, eventBus) {
        this.windowManager = windowManager;
        this.fileSystem = fileSystem;
        this.eventBus = eventBus;

        // UI state
        this._view = 'library';       // library | allsongs | store | album-detail | store-detail | playlist
        this._detailAlbumId = null;
        this._detailPlaylistId = null;
        this._windowId = null;

        // Playlists (loaded from registry)
        this._playlists = [];

        // Bound music service listeners (so we can unsubscribe on close)
        this._musicListeners = [];
    }

    // =========================================================
    //  MUSIC SERVICE ACCESS
    // =========================================================
    get _music() {
        return (typeof elxaOS !== 'undefined') ? elxaOS.musicService : null;
    }


    // =========================================================
    //  LAUNCH
    // =========================================================
    launch() {
        var windowId = 'snaketunes-' + Date.now();
        this._windowId = windowId;

        this.windowManager.createWindow(
            windowId,
            '<span class="mdi mdi-music elxa-icon-ui"></span> SnakeTunes',
            '<div class="snaketunes-app" id="' + windowId + '-app">Loading...</div>',
            { width: '820px', height: '560px', storeApp: true }
        );

        // Detach UI listeners when the window closes.
        // NOTE: playback deliberately continues — the music service owns it.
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

        this._loadUserData().then(() => {
            return this._restoreSession();
        }).then(() => {
            this._render();
            this._bindEvents();
            this._bindMusicEvents();
        });
    }

    // =========================================================
    //  SESSION RESTORE
    //  After a page refresh the service is empty but the registry still
    //  knows what was playing. Re-validate it against current ownership
    //  (the service is deliberately dumb about that) and hand back only
    //  the tracks that still check out. Nothing autoplays: the user
    //  presses play, which is also the gesture the AudioContext needs.
    // =========================================================
    async _restoreSession() {
        try {
            if (!this._music || typeof this._music.getSavedSession !== 'function') return;

            // Something is already loaded (window reopened, music still
            // going) — leave it alone.
            if (this._music.hasTrack()) return;

            var saved = await this._music.getSavedSession();
            if (!saved) return;

            // Re-check ownership and re-resolve against the live catalog, so
            // a refunded song or an edited catalog can't come back to life.
            var tracks = [];
            var savedTrack = saved.playlist[saved.index];
            for (var i = 0; i < saved.playlist.length; i++) {
                var t = saved.playlist[i];
                if (!t || !this._isSongOwned(t.albumId, t.idx)) continue;
                var resolved = this._resolveTrack(t.albumId, t.idx);
                if (resolved) tracks.push(resolved);
            }
            if (!tracks.length) return;

            // Keep the cursor on the same song if it survived the filter;
            // otherwise fall back to the start of what's left.
            var idx = 0;
            if (savedTrack) {
                for (var j = 0; j < tracks.length; j++) {
                    if (tracks[j].albumId === savedTrack.albumId && tracks[j].idx === savedTrack.idx) {
                        idx = j;
                        break;
                    }
                }
            }

            this._music.restoreSession(tracks, idx);
        } catch (e) {
            console.warn('SnakeTunes: could not restore session', e);
        }
    }

    // =========================================================
    //  MUSIC SERVICE EVENT SUBSCRIPTIONS
    //  Playback state lives in the service; the UI just reflects it.
    // =========================================================
    _bindMusicEvents() {
        if (!this.eventBus) return;
        var self = this;

        var on = function(name, fn) {
            self.eventBus.on(name, fn);
            self._musicListeners.push({ name: name, fn: fn });
        };

        // Track / play-state changes only affect the now-playing bar and which
        // row is highlighted. Patch those in place — a full _render() would
        // rebuild the scroll container and jump the user back to the top.
        on('music.trackChanged', function() { self._refreshPlaybackUI(); });
        on('music.playStateChanged', function() { self._refreshPlaybackUI(); });
        on('music.stopped', function() { self._refreshPlaybackUI(); });

        // Progress fires every 500ms — patch the DOM directly, never re-render
        on('music.progress', function(data) {
            self._updateProgressUI(data.currentTime, data.duration);
        });

        on('music.volumeChanged', function(data) {
            var volFill = document.getElementById(self._windowId + '-vol');
            if (volFill) volFill.style.width = (data.volume * 100) + '%';
        });
    }

    _unbindMusicEvents() {
        if (!this.eventBus) return;
        for (var i = 0; i < this._musicListeners.length; i++) {
            var l = this._musicListeners[i];
            this.eventBus.off(l.name, l.fn);
        }
        this._musicListeners = [];
    }

    // Only render if our window is still on screen
    _safeRender() {
        if (!document.getElementById(this._windowId + '-app')) return;
        this._render();
    }

    // =========================================================
    //  SURGICAL PLAYBACK UI UPDATE
    //  Swaps the now-playing bar and re-marks the highlighted row
    //  WITHOUT rebuilding the main content, so scroll position and
    //  any open overlay survive.
    // =========================================================
    _refreshPlaybackUI() {
        var appEl = document.getElementById(this._windowId + '-app');
        if (!appEl) return;

        // 1. Replace just the now-playing bar
        var npEl = document.getElementById(this._windowId + '-np');
        if (npEl) {
            npEl.outerHTML = this._buildNowPlaying();
        }

        // 2. Re-mark which track row is playing, in place
        var ct = this._getCurrentTrack();
        var rows = appEl.querySelectorAll('.snaketunes-track-row[data-album]');
        for (var i = 0; i < rows.length; i++) {
            var row = rows[i];
            var albumId = row.getAttribute('data-album');
            var idx = parseInt(row.getAttribute('data-idx'));
            var playing = !!(ct && ct.albumId === albumId && ct.idx === idx);

            if (playing === row.classList.contains('playing')) continue;
            row.classList.toggle('playing', playing);

            // The track number cell swaps between an index and a speaker icon
            var numEl = row.querySelector('.snaketunes-track-num');
            if (numEl) {
                numEl.innerHTML = playing
                    ? this._mdi('volume-high')
                    : (numEl.getAttribute('data-num') || numEl.textContent);
            }
        }
    }

    // =========================================================
    //  USER DATA (owned songs + playlists from registry)
    // =========================================================
    async _loadUserData() {
        try {
            if (typeof elxaOS !== 'undefined' && elxaOS.registry) {
                var state = await elxaOS.registry.getState('snaketunes');
                if (state && state.playlists) {
                    this._playlists = state.playlists;
                }
            }
        } catch (e) {
            console.warn('SnakeTunes: could not load user data', e);
        }
    }

    async _saveUserData() {
        try {
            if (typeof elxaOS !== 'undefined' && elxaOS.registry) {
                await elxaOS.registry.setState('snaketunes', {
                    playlists: this._playlists
                });
            }
        } catch (e) {
            console.warn('SnakeTunes: could not save user data', e);
        }
    }

    // =========================================================
    //  NOW PLAYING HELPERS — read straight from the service
    // =========================================================
    _getCurrentTrack() {
        var m = this._music;
        return m ? m.getCurrentTrack() : null;
    }

    _isTrackPlaying(albumId, trackIdx) {
        var ct = this._getCurrentTrack();
        return !!(ct && ct.albumId === albumId && ct.idx === trackIdx);
    }

    // =========================================================
    //  OWNERSHIP HELPERS
    // =========================================================
    _getOwnedSongs() {
        // Returns array of music items, with metadata guaranteed
        if (typeof elxaOS === 'undefined' || !elxaOS.inventoryService) return [];
        try {
            var allItems = elxaOS.inventoryService.getItemsSync ? elxaOS.inventoryService.getItemsSync() : [];
            var musicItems = allItems.filter(function(s) { return s.subcategory === 'music'; });

            // Migrate items that were stored without metadata (pre-fix)
            for (var i = 0; i < musicItems.length; i++) {
                var item = musicItems[i];
                if (!item.metadata && item.itemId) {
                    // Reconstruct metadata from itemId (pattern: albumId_trackIdx)
                    for (var j = 0; j < SNAKETUNES_CATALOG.length; j++) {
                        var album = SNAKETUNES_CATALOG[j];
                        var prefix = album.id + '_';
                        if (item.itemId.indexOf(prefix) === 0) {
                            var idx = parseInt(item.itemId.slice(prefix.length));
                            var track = album.tracks.find(function(t) { return t.idx === idx; });
                            if (track) {
                                item.metadata = {
                                    albumId: album.id,
                                    trackIdx: idx,
                                    title: track.title,
                                    file: track.file
                                };
                            }
                            break;
                        }
                    }
                }
            }

            return musicItems.filter(function(s) { return s.metadata; });
        } catch (e) { return []; }
    }

    _getOwnedSongsForAlbum(albumId) {
        var owned = this._getOwnedSongs();
        return owned.filter(function(s) {
            return s.metadata && s.metadata.albumId === albumId;
        });
    }

    _isSongOwned(albumId, trackIdx) {
        var owned = this._getOwnedSongsForAlbum(albumId);
        return owned.some(function(s) {
            return s.metadata && s.metadata.trackIdx === trackIdx;
        });
    }

    _isAlbumFullyOwned(albumId) {
        var album = this._getAlbum(albumId);
        if (!album) return false;
        var ownedCount = this._getOwnedSongsForAlbum(albumId).length;
        return ownedCount >= album.tracks.length;
    }

    _getAlbumAdjustedPrice(albumId) {
        var album = this._getAlbum(albumId);
        if (!album) return 0;
        var ownedCount = this._getOwnedSongsForAlbum(albumId).length;
        var fullPrice = album.albumPrice;
        var discount = ownedCount * SNAKETUNES_SONG_PRICE;
        return Math.max(0, fullPrice - discount);
    }

    _getAlbum(albumId) {
        return SNAKETUNES_CATALOG.find(function(a) { return a.id === albumId; });
    }

    _hasOwnedSongs() {
        return this._getOwnedSongs().filter(function(s) {
            return s.subcategory === 'music';
        }).length > 0;
    }

    // =========================================================
    //  FINANCE HELPERS
    // =========================================================
    _getBalance() {
        if (typeof elxaOS === 'undefined' || !elxaOS.financeService) return 0;
        try {
            var bal = elxaOS.financeService.getAccountBalancesSync();
            return bal.checking || 0;
        } catch (e) { return 0; }
    }

    _snakes(usd) {
        return '§' + (usd * 2).toFixed(2);
    }

    // =========================================================
    //  MDI HELPER
    // =========================================================
    _mdi(name) {
        return '<span class="mdi mdi-' + name + ' elxa-icon-ui"></span>';
    }

    // =========================================================
    //  ALBUM ART HELPER
    //  Renders the placeholder (color + icon), then overlays
    //  cover.png if it exists. onerror hides it on missing file.
    // =========================================================
    _albumArtEl(album, cssClass) {
        var coverPath = './assets/music/' + album.folder + '/cover.png';
        return '<div class="' + cssClass + '" style="background:' + album.heroColor + ';position:relative;overflow:hidden">' +
            this._mdi(album.icon.replace('mdi-', '')) +
            '<img src="' + coverPath + '" ' +
            'onerror="this.style.display=\'none\'" ' +
            'style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit">' +
            '</div>';
    }

    // =========================================================
    //  RENDER — Main Router
    // =========================================================
    _render() {
        var appEl = document.getElementById(this._windowId + '-app');
        if (!appEl) return;

        appEl.innerHTML = this._buildSidebar() +
            '<div class="snaketunes-main" id="' + this._windowId + '-main">' +
                this._buildMainContent() +
            '</div>' +
            '</div>' + // close snaketunes-body
            this._buildNowPlaying();

        // Wrap body and now-playing properly
        appEl.innerHTML =
            '<div class="snaketunes-body">' +
                this._buildSidebar() +
                '<div class="snaketunes-main" id="' + this._windowId + '-main">' +
                    this._buildMainContent() +
                '</div>' +
            '</div>' +
            this._buildNowPlaying();
    }

    _renderMain() {
        var mainEl = document.getElementById(this._windowId + '-main');
        if (!mainEl) return;
        mainEl.innerHTML = this._buildMainContent();
    }

    // =========================================================
    //  SIDEBAR
    // =========================================================
    _buildSidebar() {
        var self = this;
        var html = '<div class="snaketunes-sidebar">';

        // Library section
        html += '<div class="snaketunes-sidebar-section">';
        html += '<div class="snaketunes-sidebar-label">Library</div>';
        html += this._sidebarItem('library', 'mdi-album', 'My Music');
        html += this._sidebarItem('allsongs', 'mdi-music', 'All Songs');
        html += '</div>';

        // Store section
        html += '<div class="snaketunes-sidebar-section">';
        html += '<div class="snaketunes-sidebar-label">Store</div>';
        html += this._sidebarItem('store', 'mdi-shopping', 'Browse Music');
        html += '</div>';

        // Playlists section
        html += '<div class="snaketunes-sidebar-section">';
        html += '<div class="snaketunes-sidebar-label">Playlists</div>';
        for (var i = 0; i < this._playlists.length; i++) {
            var pl = this._playlists[i];
            html += '<div class="snaketunes-sidebar-item' + (this._view === 'playlist' && this._detailPlaylistId === pl.id ? ' active' : '') + '" data-action="nav-playlist" data-id="' + pl.id + '">';
            html += this._mdi('playlist-music') + '<span>' + this._escHtml(pl.name) + '</span>';
            html += '</div>';
        }
        html += '<div class="snaketunes-sidebar-add" data-action="new-playlist">' + this._mdi('plus') + ' New Playlist</div>';
        html += '</div>';

        html += '</div>';
        return html;
    }

    _sidebarItem(view, icon, label) {
        var active = this._view === view ? ' active' : '';
        return '<div class="snaketunes-sidebar-item' + active + '" data-action="nav" data-view="' + view + '">' +
            this._mdi(icon.replace('mdi-', '')) + '<span>' + label + '</span></div>';
    }

    // =========================================================
    //  MAIN CONTENT ROUTER
    // =========================================================
    _buildMainContent() {
        switch (this._view) {
            case 'library': return this._buildLibrary();
            case 'allsongs': return this._buildAllSongs();
            case 'store': return this._buildStore();
            case 'album-detail': return this._buildAlbumDetail(this._detailAlbumId, true);
            case 'store-detail': return this._buildAlbumDetail(this._detailAlbumId, false);
            case 'playlist': return this._buildPlaylist(this._detailPlaylistId);
            default: return this._buildLibrary();
        }
    }

    // =========================================================
    //  LIBRARY VIEW (My Music — owned albums)
    // =========================================================
    _buildLibrary() {
        var owned = this._getOwnedSongs().filter(function(s) { return s.subcategory === 'music'; });
        if (owned.length === 0) {
            return '<div class="snaketunes-empty">' +
                this._mdi('music-off') +
                '<p>Your library is empty</p>' +
                '<p style="font-size:12px">Head to the Store to buy some tunes!</p>' +
                '</div>';
        }

        // Group owned songs by album
        var albumIds = {};
        for (var i = 0; i < owned.length; i++) {
            var s = owned[i];
            if (s.metadata && s.metadata.albumId) {
                albumIds[s.metadata.albumId] = true;
            }
        }

        var html = '<h2 style="font-size:20px;font-weight:700;margin:0 0 16px 0">My Music</h2>';
        html += '<div class="snaketunes-album-grid">';
        for (var j = 0; j < SNAKETUNES_CATALOG.length; j++) {
            var album = SNAKETUNES_CATALOG[j];
            if (!albumIds[album.id]) continue;
            html += this._albumCard(album, 'album-detail');
        }
        html += '</div>';
        return html;
    }

    // =========================================================
    //  ALL SONGS VIEW
    // =========================================================
    _buildAllSongs() {
        var owned = this._getOwnedSongs().filter(function(s) { return s.subcategory === 'music'; });
        if (owned.length === 0) {
            return '<div class="snaketunes-empty">' +
                this._mdi('music-off') +
                '<p>No songs yet</p>' +
                '</div>';
        }

        var html = '<h2 style="font-size:20px;font-weight:700;margin:0 0 16px 0">All Songs</h2>';
        html += '<div class="snaketunes-tracklist">';

        // Sort owned songs by album then track index
        var sorted = owned.slice().sort(function(a, b) {
            if (a.metadata.albumId !== b.metadata.albumId) return a.metadata.albumId < b.metadata.albumId ? -1 : 1;
            return (a.metadata.trackIdx || 0) - (b.metadata.trackIdx || 0);
        });

        for (var i = 0; i < sorted.length; i++) {
            var s = sorted[i];
            var album = this._getAlbum(s.metadata.albumId);
            var isPlaying = this._isTrackPlaying(s.metadata.albumId, s.metadata.trackIdx);
            html += '<div class="snaketunes-track-row' + (isPlaying ? ' playing' : '') + '" data-action="play-song" data-album="' + s.metadata.albumId + '" data-idx="' + s.metadata.trackIdx + '">';
            html += '<div class="snaketunes-track-num" data-num="' + (i + 1) + '">' + (isPlaying ? this._mdi('volume-high') : (i + 1)) + '</div>';
            html += '<div class="snaketunes-track-title">' + this._escHtml(s.metadata.title || s.name) + '</div>';
            html += '<div class="snaketunes-track-duration" style="color:rgba(255,255,255,0.3);font-size:11px">' + (album ? album.title : '') + '</div>';
            html += '</div>';
        }

        html += '</div>';
        return html;
    }

    // =========================================================
    //  STORE VIEW
    // =========================================================
    _buildStore() {
        var balance = this._getBalance();
        var html = '<div class="snaketunes-store-header">';
        html += '<h2>SnakeTunes Store</h2>';
        html += '<div class="snaketunes-store-wallet">' + this._mdi('wallet') + ' ' + this._snakes(balance) + '</div>';
        html += '</div>';

        html += '<div class="snaketunes-album-grid">';
        for (var i = 0; i < SNAKETUNES_CATALOG.length; i++) {
            var album = SNAKETUNES_CATALOG[i];
            var fullyOwned = this._isAlbumFullyOwned(album.id);
            html += '<div class="snaketunes-store-card" data-action="open-album" data-album="' + album.id + '" data-target="store-detail">';
            html += this._albumArtEl(album, 'snaketunes-album-art');
            html += '<div class="snaketunes-album-card-info">';
            html += '<div><div class="snaketunes-album-card-title">' + this._escHtml(album.title) + '</div>';
            html += '<div class="snaketunes-album-card-artist">' + this._escHtml(album.artist) + '</div></div>';
            html += '<div class="snaketunes-store-price' + (fullyOwned ? ' owned' : '') + '">' + (fullyOwned ? 'Owned' : this._snakes(album.albumPrice)) + '</div>';
            html += '</div></div>';
        }
        html += '</div>';
        return html;
    }

    // =========================================================
    //  ALBUM DETAIL VIEW (library or store)
    // =========================================================
    _buildAlbumDetail(albumId, isLibrary) {
        var album = this._getAlbum(albumId);
        if (!album) return '<div class="snaketunes-empty"><p>Album not found</p></div>';

        var ownedForAlbum = this._getOwnedSongsForAlbum(albumId);
        var ownedIdxSet = {};
        for (var o = 0; o < ownedForAlbum.length; o++) {
            ownedIdxSet[ownedForAlbum[o].metadata.trackIdx] = true;
        }
        var fullyOwned = ownedForAlbum.length >= album.tracks.length;
        var adjustedPrice = this._getAlbumAdjustedPrice(albumId);

        var html = '<div class="snaketunes-back" data-action="nav" data-view="' + (isLibrary ? 'library' : 'store') + '">' + this._mdi('arrow-left') + ' Back</div>';

        // Album header
        html += '<div class="snaketunes-album-header">';
        html += this._albumArtEl(album, 'snaketunes-album-header-art');
        html += '<div class="snaketunes-album-header-info">';
        html += '<div class="album-type">Album</div>';
        html += '<div class="album-title">' + this._escHtml(album.title) + '</div>';
        html += '<div class="album-artist">' + this._escHtml(album.artist) + '</div>';
        html += '<div class="album-meta">' + album.tracks.length + ' songs' + (ownedForAlbum.length > 0 ? ' &middot; ' + ownedForAlbum.length + ' owned' : '') + '</div>';
        html += '</div></div>';

        // Action buttons
        html += '<div class="snaketunes-album-actions">';
        if (ownedForAlbum.length > 0) {
            html += '<button class="snaketunes-btn snaketunes-btn-primary" data-action="play-album" data-album="' + albumId + '">' + this._mdi('play') + ' Play</button>';
        }
        if (!fullyOwned && !isLibrary) {
            var priceLabel = ownedForAlbum.length > 0
                ? 'Complete Album ' + this._snakes(adjustedPrice)
                : 'Buy Album ' + this._snakes(album.albumPrice);
            html += '<button class="snaketunes-btn snaketunes-btn-buy" style="padding:8px 16px;font-size:13px;border-radius:20px" data-action="buy-album" data-album="' + albumId + '">' + this._mdi('cart') + ' ' + priceLabel + '</button>';
        }
        if (ownedForAlbum.length > 0 && this._playlists.length > 0) {
            html += '<button class="snaketunes-btn snaketunes-btn-secondary" data-action="add-album-to-playlist" data-album="' + albumId + '">' + this._mdi('playlist-plus') + ' Add to Playlist</button>';
        }
        html += '</div>';

        // Track list
        html += '<div class="snaketunes-tracklist">';
        for (var i = 0; i < album.tracks.length; i++) {
            var track = album.tracks[i];
            var owned = ownedIdxSet[track.idx] === true;
            var isPlaying = this._isTrackPlaying(albumId, track.idx);

            html += '<div class="snaketunes-track-row' + (isPlaying ? ' playing' : '') + (!owned ? ' unowned' : '') + '"' +
                (owned ? ' data-action="play-song" data-album="' + albumId + '" data-idx="' + track.idx + '"' : '') + '>';
            html += '<div class="snaketunes-track-num" data-num="' + (i + 1) + '">' + (isPlaying ? this._mdi('volume-high') : (i + 1)) + '</div>';
            html += '<div class="snaketunes-track-title">' + this._escHtml(track.title) + '</div>';

            if (!owned && !isLibrary) {
                html += '<div class="snaketunes-track-buy"><button class="snaketunes-btn snaketunes-btn-buy" data-action="buy-song" data-album="' + albumId + '" data-idx="' + track.idx + '">' + this._snakes(SNAKETUNES_SONG_PRICE) + '</button></div>';
            } else if (owned) {
                html += '<div class="snaketunes-track-actions">';
                html += '<span class="snaketunes-track-check">' + this._mdi('check') + '</span>';
                if (this._playlists.length > 0) {
                    html += '<button class="snaketunes-add-pl-btn" data-action="add-song-to-playlist" data-album="' + albumId + '" data-idx="' + track.idx + '" title="Add to playlist">' + this._mdi('playlist-plus') + '</button>';
                }
                html += '</div>';
            }

            html += '</div>';
        }
        html += '</div>';
        return html;
    }

    // =========================================================
    //  PLAYLIST VIEW
    // =========================================================
    _buildPlaylist(playlistId) {
        var pl = this._playlists.find(function(p) { return p.id === playlistId; });
        if (!pl) return '<div class="snaketunes-empty"><p>Playlist not found</p></div>';

        var html = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">';
        html += '<h2 style="font-size:20px;font-weight:700;margin:0">' + this._escHtml(pl.name) + '</h2>';
        html += '<div style="display:flex;gap:8px">';
        if (pl.songs.length > 0) {
            html += '<button class="snaketunes-btn snaketunes-btn-primary" data-action="play-playlist" data-id="' + playlistId + '">' + this._mdi('play') + ' Play All</button>';
        }
        html += '<button class="snaketunes-btn snaketunes-btn-secondary" data-action="delete-playlist" data-id="' + playlistId + '">' + this._mdi('delete') + '</button>';
        html += '</div></div>';

        if (pl.songs.length === 0) {
            html += '<div class="snaketunes-empty">' + this._mdi('playlist-music') + '<p>This playlist is empty</p><p style="font-size:12px">Open an album and add songs here</p></div>';
            return html;
        }

        html += '<div class="snaketunes-tracklist">';
        for (var i = 0; i < pl.songs.length; i++) {
            var ref = pl.songs[i];
            var album = this._getAlbum(ref.albumId);
            var track = album ? album.tracks.find(function(t) { return t.idx === ref.trackIdx; }) : null;
            if (!track) continue;
            var isPlaying = this._isTrackPlaying(ref.albumId, ref.trackIdx);

            html += '<div class="snaketunes-track-row' + (isPlaying ? ' playing' : '') + '" data-action="play-song" data-album="' + ref.albumId + '" data-idx="' + ref.trackIdx + '">';
            html += '<div class="snaketunes-track-num" data-num="' + (i + 1) + '">' + (isPlaying ? this._mdi('volume-high') : (i + 1)) + '</div>';
            html += '<div class="snaketunes-track-title">' + this._escHtml(track.title) + '</div>';
            html += '<div class="snaketunes-track-duration" style="color:rgba(255,255,255,0.3);font-size:11px">' + (album ? album.title : '') + '</div>';
            html += '<div class="snaketunes-playlist-remove" data-action="remove-from-playlist" data-playlist="' + playlistId + '" data-index="' + i + '">' + this._mdi('close') + '</div>';
            html += '</div>';
        }
        html += '</div>';
        return html;
    }

    // =========================================================
    //  ALBUM CARD COMPONENT
    // =========================================================
    _albumCard(album, target) {
        return '<div class="snaketunes-album-card" data-action="open-album" data-album="' + album.id + '" data-target="' + target + '">' +
            this._albumArtEl(album, 'snaketunes-album-art') +
            '<div class="snaketunes-album-card-info">' +
            '<div class="snaketunes-album-card-title">' + this._escHtml(album.title) + '</div>' +
            '<div class="snaketunes-album-card-artist">' + this._escHtml(album.artist) + '</div>' +
            '</div></div>';
    }

    // =========================================================
    //  NOW PLAYING BAR
    // =========================================================
    _buildNowPlaying() {
        var m = this._music;
        var snap = m ? m.getSnapshot() : {
            isPlaying: false, track: null, currentTime: 0, duration: 0, volume: 0.8
        };
        var ct = snap.track;
        var album = ct ? this._getAlbum(ct.albumId) : null;

        var html = '<div class="snaketunes-now-playing" id="' + this._windowId + '-np">';

        // Track info
        html += '<div class="snaketunes-np-info">';
        if (album) {
            html += this._albumArtEl(album, 'snaketunes-np-art');
            html += '<div class="snaketunes-np-text">';
            html += '<div class="snaketunes-np-title">' + this._escHtml(ct.title) + '</div>';
            html += '<div class="snaketunes-np-artist">' + this._escHtml(album.artist) + '</div>';
            html += '</div>';
        } else {
            html += '<div class="snaketunes-np-art" style="background:rgba(255,255,255,0.06)">' + this._mdi('music-note') + '</div>';
            html += '<div class="snaketunes-np-text"><div class="snaketunes-np-title" style="color:rgba(255,255,255,0.3)">Not Playing</div></div>';
        }
        html += '</div>';

        // Controls
        html += '<div class="snaketunes-np-controls">';
        html += '<div class="snaketunes-np-buttons">';
        html += '<button class="snaketunes-np-btn" data-action="prev">' + this._mdi('skip-previous') + '</button>';
        html += '<button class="snaketunes-np-btn play-btn" data-action="toggle-play">' + this._mdi(snap.isPlaying ? 'pause' : 'play') + '</button>';
        html += '<button class="snaketunes-np-btn" data-action="next">' + this._mdi('skip-next') + '</button>';
        html += '</div>';
        html += '<div class="snaketunes-np-progress">';
        html += '<div class="snaketunes-np-time" id="' + this._windowId + '-time-cur">' + this._formatTime(snap.currentTime) + '</div>';
        html += '<div class="snaketunes-progress-bar" data-action="seek"><div class="snaketunes-progress-fill" id="' + this._windowId + '-progress" style="width:' + this._progressPercent(snap) + '%"></div></div>';
        html += '<div class="snaketunes-np-time" id="' + this._windowId + '-time-dur">' + this._formatTime(snap.duration) + '</div>';
        html += '</div>';
        html += '</div>';

        // Volume
        html += '<div class="snaketunes-np-volume">';
        html += '<button class="snaketunes-np-btn" data-action="toggle-mute" style="font-size:16px">' + this._mdi(snap.volume > 0 ? 'volume-high' : 'volume-off') + '</button>';
        html += '<div class="snaketunes-volume-bar" data-action="set-volume"><div class="snaketunes-volume-fill" id="' + this._windowId + '-vol" style="width:' + (snap.volume * 100) + '%"></div></div>';
        html += '</div>';

        html += '</div>';
        return html;
    }

    // =========================================================
    //  EVENT BINDING
    // =========================================================
    _bindEvents() {
        var appEl = document.getElementById(this._windowId + '-app');
        if (!appEl) return;
        var self = this;

        appEl.addEventListener('click', function(e) {
            var target = e.target.closest('[data-action]');
            if (!target) return;
            var action = target.getAttribute('data-action');

            switch (action) {
                case 'nav':
                    self._view = target.getAttribute('data-view');
                    self._render();
                    break;

                case 'nav-playlist':
                    self._view = 'playlist';
                    self._detailPlaylistId = target.getAttribute('data-id');
                    self._render();
                    break;

                case 'open-album':
                    self._detailAlbumId = target.getAttribute('data-album');
                    self._view = target.getAttribute('data-target') || 'album-detail';
                    self._render();
                    break;

                case 'play-song':
                    self._playSong(target.getAttribute('data-album'), parseInt(target.getAttribute('data-idx')));
                    break;

                case 'play-album':
                    self._playAlbum(target.getAttribute('data-album'));
                    break;

                case 'play-playlist':
                    self._playPlaylist(target.getAttribute('data-id'));
                    break;

                case 'buy-song':
                    e.stopPropagation();
                    self._buySong(target.getAttribute('data-album'), parseInt(target.getAttribute('data-idx')));
                    break;

                case 'buy-album':
                    self._buyAlbum(target.getAttribute('data-album'));
                    break;

                case 'toggle-play':
                    self._togglePlay();
                    break;

                case 'prev':
                    self._prevTrack();
                    break;

                case 'next':
                    self._nextTrack();
                    break;

                case 'seek':
                    self._handleSeek(e, target);
                    break;

                case 'set-volume':
                    self._handleVolume(e, target);
                    break;

                case 'toggle-mute':
                    // Service emits music.volumeChanged; patch the bar in place
                    // rather than re-rendering (which would reset scroll).
                    if (self._music) self._music.toggleMute();
                    self._refreshPlaybackUI();
                    break;

                case 'new-playlist':
                    self._createPlaylist();
                    break;

                case 'delete-playlist':
                    self._deletePlaylist(target.getAttribute('data-id'));
                    break;

                case 'remove-from-playlist':
                    self._removeFromPlaylist(target.getAttribute('data-playlist'), parseInt(target.getAttribute('data-index')));
                    break;

                case 'add-song-to-playlist':
                    self._addSongToPlaylistPrompt(target.getAttribute('data-album'), parseInt(target.getAttribute('data-idx')));
                    break;

                case 'add-album-to-playlist':
                    self._addAlbumToPlaylistPrompt(target.getAttribute('data-album'));
                    break;
            }
        });
    }

    // =========================================================
    //  PLAYBACK ENGINE
    // =========================================================
    // Resolve a catalog track into the shape the music service wants
    _resolveTrack(albumId, trackIdx) {
        var album = this._getAlbum(albumId);
        if (!album) return null;
        var track = album.tracks.find(function(t) { return t.idx === trackIdx; });
        if (!track) return null;
        return {
            albumId: albumId,
            idx: trackIdx,
            title: track.title,
            file: track.file,
            folder: album.folder
        };
    }

    async _playSong(albumId, trackIdx) {
        if (!this._music) return;

        // Ownership is the app's business, not the service's
        if (!this._isSongOwned(albumId, trackIdx)) return;

        var current = this._resolveTrack(albumId, trackIdx);
        if (!current) return;

        var album = this._getAlbum(albumId);

        // Queue = remaining owned tracks after this one on the same album
        var queue = [];
        var foundCurrent = false;
        for (var i = 0; i < album.tracks.length; i++) {
            var t = album.tracks[i];
            if (t.idx === trackIdx) { foundCurrent = true; continue; }
            if (foundCurrent && this._isSongOwned(albumId, t.idx)) {
                queue.push(this._resolveTrack(albumId, t.idx));
            }
        }

        await this._music.playTrack(current, queue);
    }

    async _playAlbum(albumId) {
        var album = this._getAlbum(albumId);
        if (!album) return;

        // Find first owned track
        for (var i = 0; i < album.tracks.length; i++) {
            if (this._isSongOwned(albumId, album.tracks[i].idx)) {
                await this._playSong(albumId, album.tracks[i].idx);
                return;
            }
        }
    }

    async _playPlaylist(playlistId) {
        if (!this._music) return;

        var pl = this._playlists.find(function(p) { return p.id === playlistId; });
        if (!pl || pl.songs.length === 0) return;

        // Build the full owned-only track list, in playlist order
        var tracks = [];
        for (var i = 0; i < pl.songs.length; i++) {
            var ref = pl.songs[i];
            if (!this._isSongOwned(ref.albumId, ref.trackIdx)) continue;
            var resolved = this._resolveTrack(ref.albumId, ref.trackIdx);
            if (resolved) tracks.push(resolved);
        }
        if (tracks.length === 0) return;

        await this._music.playTrack(tracks[0], tracks.slice(1));
    }

    _togglePlay() {
        if (this._music) this._music.togglePlay();
    }

    _nextTrack() {
        if (this._music) this._music.nextTrack();
    }

    _prevTrack() {
        if (this._music) this._music.prevTrack();
    }

    _handleSeek(e, bar) {
        if (!this._music) return;
        var rect = bar.getBoundingClientRect();
        var pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        this._music.seekToPercent(pct);
    }

    _handleVolume(e, bar) {
        if (!this._music) return;
        var rect = bar.getBoundingClientRect();
        var pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        this._music.setVolume(pct);
        var volFill = document.getElementById(this._windowId + '-vol');
        if (volFill) volFill.style.width = (pct * 100) + '%';
    }

    // Called from the music.progress event â€” patches DOM, never re-renders
    _updateProgressUI(currentTime, duration) {
        var fill = document.getElementById(this._windowId + '-progress');
        var curEl = document.getElementById(this._windowId + '-time-cur');
        var durEl = document.getElementById(this._windowId + '-time-dur');
        if (!fill && !curEl && !durEl) return;

        var pct = (duration > 0) ? Math.min(100, (currentTime / duration) * 100) : 0;
        if (fill) fill.style.width = pct + '%';
        if (curEl) curEl.textContent = this._formatTime(currentTime);
        if (durEl) durEl.textContent = this._formatTime(duration);
    }

    _progressPercent(snap) {
        if (!snap || !snap.duration || snap.duration <= 0) return 0;
        return Math.min(100, (snap.currentTime / snap.duration) * 100);
    }

    _formatTime(seconds) {
        if (!seconds || isNaN(seconds)) return '0:00';
        var m = Math.floor(seconds / 60);
        var s = Math.floor(seconds % 60);
        return m + ':' + (s < 10 ? '0' : '') + s;
    }

    // =========================================================
    //  PURCHASE FLOW
    // =========================================================
    async _buySong(albumId, trackIdx) {
        if (this._isSongOwned(albumId, trackIdx)) return;

        var album = this._getAlbum(albumId);
        var track = album ? album.tracks.find(function(t) { return t.idx === trackIdx; }) : null;
        if (!album || !track) return;

        var price = SNAKETUNES_SONG_PRICE;
        var snakePrice = price * 2;
        var productName = track.title + ' - ' + album.title;
        var self = this;

        // Set up payment listener
        var handler = function(e) {
            if (e.detail && e.detail.productName === productName) {
                document.removeEventListener('elxa-payment-complete', handler);

                // Add to inventory
                try {
                    elxaOS.inventoryService.addItems(albumId + '_' + trackIdx, {
                        name: track.title,
                        subcategory: 'music',
                        unitPrice: price,
                        metadata: {
                            albumId: albumId,
                            trackIdx: trackIdx,
                            title: track.title,
                            file: track.file
                        }
                    }, 1);
                } catch (err) {
                    console.warn('SnakeTunes: Could not add song to inventory', err);
                }

                self._showToast('Purchased: ' + track.title, 'success');
                self._renderMain();
            }
        };
        document.addEventListener('elxa-payment-complete', handler);

        // Open payment dialog
        purchaseProduct({
            name: productName,
            price: '\u00A7' + snakePrice.toFixed(2),
            description: 'Song from ' + album.title
        });
    }

    async _buyAlbum(albumId) {
        var album = this._getAlbum(albumId);
        if (!album) return;
        if (this._isAlbumFullyOwned(albumId)) return;

        var adjustedPrice = this._getAlbumAdjustedPrice(albumId);
        if (adjustedPrice <= 0) {
            this._showToast('You already own all songs!', 'success');
            return;
        }

        var snakePrice = adjustedPrice * 2;
        var productName = album.title + ' (Album)';
        var self = this;

        // Set up payment listener
        var handler = function(e) {
            if (e.detail && e.detail.productName === productName) {
                document.removeEventListener('elxa-payment-complete', handler);

                // Add all unowned tracks
                var ownedSet = {};
                var ownedForAlbum = self._getOwnedSongsForAlbum(albumId);
                for (var o = 0; o < ownedForAlbum.length; o++) {
                    ownedSet[ownedForAlbum[o].metadata.trackIdx] = true;
                }

                for (var i = 0; i < album.tracks.length; i++) {
                    var track = album.tracks[i];
                    if (ownedSet[track.idx]) continue;

                    try {
                        elxaOS.inventoryService.addItems(albumId + '_' + track.idx, {
                            name: track.title,
                            subcategory: 'music',
                            unitPrice: SNAKETUNES_SONG_PRICE,
                            metadata: {
                                albumId: albumId,
                                trackIdx: track.idx,
                                title: track.title,
                                file: track.file
                            }
                        }, 1);
                    } catch (err) {
                        console.warn('SnakeTunes: Could not add track to inventory', err);
                    }
                }

                self._showToast('Album purchased: ' + album.title, 'success');
                self._renderMain();
            }
        };
        document.addEventListener('elxa-payment-complete', handler);

        // Open payment dialog
        purchaseProduct({
            name: productName,
            price: '\u00A7' + snakePrice.toFixed(2),
            description: album.tracks.length + ' tracks'
        });
    }

    // =========================================================
    //  PLAYLIST MANAGEMENT
    // =========================================================
    _createPlaylist() {
        var name = prompt('Playlist name:');
        if (!name || !name.trim()) return;
        var pl = {
            id: 'pl_' + Date.now(),
            name: name.trim(),
            created: new Date().toISOString(),
            songs: []
        };
        this._playlists.push(pl);
        this._saveUserData();
        this._view = 'playlist';
        this._detailPlaylistId = pl.id;
        this._render();
    }

    _deletePlaylist(id) {
        if (!confirm('Delete this playlist?')) return;
        this._playlists = this._playlists.filter(function(p) { return p.id !== id; });
        this._saveUserData();
        this._view = 'library';
        this._render();
    }

    _removeFromPlaylist(playlistId, index) {
        var pl = this._playlists.find(function(p) { return p.id === playlistId; });
        if (!pl) return;
        pl.songs.splice(index, 1);
        this._saveUserData();
        this._renderMain();
    }

    // Add a single song — if 1 playlist, add directly; if multiple, show picker
    _addSongToPlaylistPrompt(albumId, trackIdx) {
        if (this._playlists.length === 0) {
            this._showToast('Create a playlist first!', 'error');
            return;
        }
        if (this._playlists.length === 1) {
            this._doAddSongToPlaylist(this._playlists[0], albumId, trackIdx);
            return;
        }
        this._showPlaylistPicker(albumId, trackIdx);
    }

    // Do the actual add (single song) — shared by direct add and picker
    _doAddSongToPlaylist(pl, albumId, trackIdx) {
        var exists = pl.songs.some(function(x) {
            return x.albumId === albumId && x.trackIdx === trackIdx;
        });
        if (exists) {
            this._showToast('Already in \'' + pl.name + '\'', 'info');
            return;
        }
        pl.songs.push({ albumId: albumId, trackIdx: trackIdx });
        this._saveUserData();
        this._showToast('Added to \'' + pl.name + '\'', 'success');
    }

    // Show a mini picker modal overlay inside the app window
    _showPlaylistPicker(albumId, trackIdx, allSongs) {
        var self = this;
        var appEl = document.getElementById(this._windowId + '-app');
        if (!appEl) return;

        // Remove any existing picker
        var old = appEl.querySelector('.snaketunes-pl-overlay');
        if (old) old.remove();

        var isAll = !!allSongs;
        var title = isAll ? 'Add Album to Playlist' : 'Add to Playlist';

        var overlay = document.createElement('div');
        overlay.className = 'snaketunes-pl-overlay';
        overlay.innerHTML =
            '<div class="snaketunes-pl-picker">' +
            '<div class="snaketunes-pl-picker-title">' + this._mdi('playlist-plus') + ' ' + title + '</div>' +
            '<div class="snaketunes-pl-picker-list">' +
            this._playlists.map(function(pl) {
                return '<button class="snaketunes-pl-pick-item" data-plid="' + pl.id + '">' +
                    self._mdi('playlist-music') + '<span>' + self._escHtml(pl.name) + '</span>' +
                '</button>';
            }).join('') +
            '</div>' +
            '<button class="snaketunes-btn snaketunes-btn-secondary snaketunes-pl-cancel">Cancel</button>' +
            '</div>';

        overlay.addEventListener('click', function(e) {
            var item = e.target.closest('[data-plid]');
            if (item) {
                var plId = item.getAttribute('data-plid');
                var pl = self._playlists.find(function(p) { return p.id === plId; });
                if (pl) {
                    if (isAll) {
                        var added = 0;
                        for (var i = 0; i < allSongs.length; i++) {
                            var s = allSongs[i];
                            var exists = pl.songs.some(function(x) {
                                return x.albumId === s.albumId && x.trackIdx === s.trackIdx;
                            });
                            if (!exists) { pl.songs.push(s); added++; }
                        }
                        self._saveUserData();
                        self._showToast('Added ' + added + ' songs to \'' + pl.name + '\'', 'success');
                    } else {
                        self._doAddSongToPlaylist(pl, albumId, trackIdx);
                    }
                }
                overlay.remove();
                return;
            }
            if (e.target.classList.contains('snaketunes-pl-cancel') || e.target === overlay) {
                overlay.remove();
            }
        });

        appEl.appendChild(overlay);
    }

    // Album-level "Add All" — picks playlist then bulk adds owned songs
    _addAlbumToPlaylistPrompt(albumId) {
        if (this._playlists.length === 0) {
            this._showToast('Create a playlist first!', 'error');
            return;
        }
        var ownedSongs = this._getOwnedSongsForAlbum(albumId).map(function(s) {
            return { albumId: s.metadata.albumId, trackIdx: s.metadata.trackIdx };
        });
        if (ownedSongs.length === 0) return;

        if (this._playlists.length === 1) {
            var pl = this._playlists[0];
            var added = 0;
            for (var i = 0; i < ownedSongs.length; i++) {
                var s = ownedSongs[i];
                var exists = pl.songs.some(function(x) {
                    return x.albumId === s.albumId && x.trackIdx === s.trackIdx;
                });
                if (!exists) { pl.songs.push(s); added++; }
            }
            this._saveUserData();
            this._showToast('Added ' + added + ' songs to \'' + pl.name + '\'', 'success');
            return;
        }

        this._showPlaylistPicker(null, null, ownedSongs);
    }

    // =========================================================
    //  TOAST HELPER
    // =========================================================
    _showToast(message, type) {
        if (typeof elxaOS !== 'undefined' && elxaOS.notificationService) {
            elxaOS.notificationService.addNotification({
                title: 'SnakeTunes',
                body: message,
                icon: 'mdi-music',
                category: 'app',
                urgency: type === 'error' ? 'warning' : 'info',
                toast: true
            });
        }
    }

    // =========================================================
    //  CLEANUP
    //  Detach UI listeners. Playback survives the window closing
    //  ONLY if a SnakeTunes widget is on the desktop — the widget
    //  is the visible "still running" affordance. No widget means
    //  no orphaned invisible audio.
    //  (Logout tears playback down regardless — MusicService.shutdown.)
    // =========================================================
    _onClose() {
        this._unbindMusicEvents();

        var keepPlaying = false;
        try {
            if (typeof elxaOS !== 'undefined' && elxaOS.widgetService &&
                typeof elxaOS.widgetService.hasWidgetOfType === 'function') {
                keepPlaying = elxaOS.widgetService.hasWidgetOfType('snaketunes');
            }
        } catch (e) { /* no widget service = no widget = stop */ }

        if (!keepPlaying && this._music) {
            this._music.stop();
        }

        this._windowId = null;
    }

    // =========================================================
    //  HTML ESCAPE
    // =========================================================
    _escHtml(str) {
        if (!str) return '';
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
}
