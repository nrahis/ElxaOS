// =============================================================
// MUSIC SERVICE — global MIDI playback engine
// Owns the AudioContext, the MidiPlayer, instruments and playlist.
// Survives window close so music keeps playing.
//
// Depends on: midi-player-js CDN, soundfont-player CDN
//
// This service is deliberately "dumb": it does NOT know about
// ownership, purchases, or the catalog. Callers hand it fully
// resolved track objects:
//     { albumId, idx, title, file, folder }
//
// Playback is a playlist + cursor (_playlist / _index), not a
// destructive queue — played tracks are retained so prev works
// and the list can loop. Repeat is ON by default.
//
// Events emitted on the eventBus:
//   music.trackChanged     { track, queueLength }
//   music.playStateChanged { isPlaying }
//   music.progress         { currentTime, duration }
//   music.volumeChanged    { volume }
//   music.stopped          {}
// =============================================================

// General MIDI instrument names (program 0-127) matching soundfont-player CDN
var MUSIC_GM_INSTRUMENTS = [
    'acoustic_grand_piano','bright_acoustic_piano','electric_grand_piano','honkytonk_piano',
    'electric_piano_1','electric_piano_2','harpsichord','clavinet',
    'celesta','glockenspiel','music_box','vibraphone',
    'marimba','xylophone','tubular_bells','dulcimer',
    'drawbar_organ','percussive_organ','rock_organ','church_organ',
    'reed_organ','accordion','harmonica','tango_accordion',
    'acoustic_guitar_nylon','acoustic_guitar_steel','electric_guitar_jazz','electric_guitar_clean',
    'electric_guitar_muted','overdriven_guitar','distortion_guitar','guitar_harmonics',
    'acoustic_bass','electric_bass_finger','electric_bass_pick','fretless_bass',
    'slap_bass_1','slap_bass_2','synth_bass_1','synth_bass_2',
    'violin','viola','cello','contrabass',
    'tremolo_strings','pizzicato_strings','orchestral_harp','timpani',
    'string_ensemble_1','string_ensemble_2','synth_strings_1','synth_strings_2',
    'choir_aahs','voice_oohs','synth_choir','orchestra_hit',
    'trumpet','trombone','tuba','muted_trumpet',
    'french_horn','brass_section','synth_brass_1','synth_brass_2',
    'soprano_sax','alto_sax','tenor_sax','baritone_sax',
    'oboe','english_horn','bassoon','clarinet',
    'piccolo','flute','recorder','pan_flute',
    'blown_bottle','shakuhachi','whistle','ocarina',
    'lead_1_square','lead_2_sawtooth','lead_3_calliope','lead_4_chiff',
    'lead_5_charang','lead_6_voice','lead_7_fifths','lead_8_bass_lead',
    'pad_1_new_age','pad_2_warm','pad_3_polysynth','pad_4_choir',
    'pad_5_bowed','pad_6_metallic','pad_7_halo','pad_8_sweep',
    'fx_1_rain','fx_2_soundtrack','fx_3_crystal','fx_4_atmosphere',
    'fx_5_brightness','fx_6_goblins','fx_7_echoes','fx_8_scifi',
    'sitar','banjo','shamisen','koto',
    'kalimba','bagpipe','fiddle','shanai',
    'tinkle_bell','agogo','steel_drums','woodblock',
    'taiko_drum','melodic_tom','synth_drum','reverse_cymbal',
    'guitar_fret_noise','breath_noise','seashore','bird_tweet',
    'telephone_ring','helicopter','applause','gunshot'
];

class MusicService {
    static libraryLoads = new Map();

    static loadLibrary(name, url) {
        if (window[name]) return Promise.resolve();
        if (!this.libraryLoads.has(name)) {
            const script = document.createElement('script');
            const loading = new Promise((resolve, reject) => {
                script.onload = () => window[name] ? resolve() : reject(new Error(name + ' is unavailable'));
                script.onerror = () => reject(new Error('Could not load ' + name));
                script.src = url;
                document.head.appendChild(script);
            }).catch(error => {
                script.remove();
                this.libraryLoads.delete(name);
                throw error;
            });
            this.libraryLoads.set(name, loading);
        }
        return this.libraryLoads.get(name);
    }

    constructor(eventBus) {
        this.eventBus = eventBus;
        this._playRequest = 0;

        // Playback state
        this._midiPlayer = null;
        this._audioCtx = null;
        this._gainNode = null;
        this._isPlaying = false;
        this._currentTrack = null;   // { albumId, idx, title, file, folder }

        // Playlist + cursor, NOT a destructive queue.
        // _playlist holds every track including ones already played;
        // _index points at the current one. A shift()-based queue threw
        // played tracks away, which made prevTrack() impossible and left
        // you stranded on the last song.
        this._playlist = [];
        this._index = -1;
        this._repeat = true;         // loop back to the start at the end

        // A track restored from the registry after a refresh: _currentTrack is
        // set and the UI shows it, but no MIDI is loaded and nothing plays
        // until the user hits play. togglePlay() checks this and does the
        // deferred _loadAndPlay(). Cleared as soon as audio is actually loaded.
        this._pendingRestore = false;

        this._currentTime = 0;
        this._duration = 0;
        this._volume = 0.8;
        this._progressInterval = null;
        this._activeNotes = {};      // keyed by 'channel_note'

        // Multi-instrument support
        this._instruments = {};      // programNumber -> loaded Soundfont instrument
        this._channelPrograms = {};  // channelNumber -> programNumber
        this._loadingPrograms = {};  // programNumber -> Promise (prevents duplicate loads)
    }

    // =========================================================
    //  INIT
    // =========================================================
    init() {
        this._setupEventListeners();
        if (elxaOS.registry.isLoggedIn()) this._loadVolume();
        console.log('🎵 Music Service initialized');
    }

    _setupEventListeners() {
        if (!this.eventBus) return;
        var self = this;

        // Volume is per-user; load it once the user's registry is available.
        this.eventBus.on('registry.userLoaded', function() {
            self._loadVolume();
        });

        // Tear everything down on logout — otherwise the AudioContext and the
        // progress interval leak across users, and one user's music would keep
        // playing over another user's session.
        this.eventBus.on('login.logout', function() {
            self.shutdown();
        });
        this.eventBus.on('system.shutdownConfirmed', () => self.shutdown());
    }

    // =========================================================
    //  SESSION PERSISTENCE (per-user via registry)
    //
    //  Saves volume plus the current playlist + cursor, so a refresh can
    //  show what was playing instead of "Nothing playing". Restored state
    //  is always PAUSED — see restoreSession().
    //
    //  The service stays dumb about ownership: it persists whatever it was
    //  given and hands the raw list back. Re-validating against the catalog
    //  is the caller's job (see snaketunes.js _restoreSession).
    // =========================================================
    async _loadVolume() {
        try {
            if (typeof elxaOS === 'undefined' || !elxaOS.registry) return;
            var state = await elxaOS.registry.getState('musicplayer');
            if (state && typeof state.volume === 'number') {
                this._volume = state.volume;
                this._applyVolume();
                this._emit('music.volumeChanged', { volume: this._volume });
            }
        } catch (e) {
            console.warn('MusicService: could not load volume', e);
        }
    }

    // Read the saved playlist without applying it. Returns
    // { playlist: [...], index: n } or null. Callers filter this through
    // their own ownership checks before calling restoreSession().
    async getSavedSession() {
        try {
            if (typeof elxaOS === 'undefined' || !elxaOS.registry) return null;
            var state = await elxaOS.registry.getState('musicplayer');
            if (!state || !Array.isArray(state.playlist) || !state.playlist.length) return null;
            var idx = typeof state.index === 'number' ? state.index : 0;
            if (idx < 0 || idx >= state.playlist.length) idx = 0;
            return { playlist: state.playlist.slice(), index: idx };
        } catch (e) {
            console.warn('MusicService: could not read saved session', e);
            return null;
        }
    }

    // Load a playlist WITHOUT playing it. The UI will show the track and a
    // play button; the MIDI is only fetched when the user actually hits play.
    // Refuses to clobber live playback — restore is a cold-start operation.
    restoreSession(playlist, index) {
        if (this._currentTrack || this._isPlaying) return false;
        if (!Array.isArray(playlist) || !playlist.length) return false;

        var i = typeof index === 'number' ? index : 0;
        if (i < 0 || i >= playlist.length) i = 0;

        this._playlist = playlist.map(function(t) { return Object.assign({}, t); });
        this._index = i;
        this._currentTrack = this._playlist[i];
        this._pendingRestore = true;

        this._currentTime = 0;
        this._duration = 0;
        this._isPlaying = false;

        this._emit('music.trackChanged', {
            track: this.getCurrentTrack(),
            queueLength: Math.max(0, this._playlist.length - this._index - 1)
        });
        this._emit('music.playStateChanged', { isPlaying: false });
        return true;
    }

    async _saveSession() {
        try {
            if (typeof elxaOS === 'undefined' || !elxaOS.registry) return;
            await elxaOS.registry.setState('musicplayer', {
                volume: this._volume,
                playlist: this._playlist,
                index: this._index
            });
        } catch (e) {
            console.warn('MusicService: could not save session', e);
        }
    }

    // Kept for callers that only changed volume; writes the whole blob so
    // volume edits never wipe the saved playlist.
    async _saveVolume() {
        await this._saveSession();
    }

    // =========================================================
    //  PUBLIC GETTERS — safe for widgets/apps to poll
    // =========================================================
    isPlaying()      { return this._isPlaying; }
    getCurrentTrack() { return this._currentTrack ? Object.assign({}, this._currentTrack) : null; }

    // Tracks still ahead of the cursor. Kept as "queue" for the existing
    // event contract; with repeat on, a wrapped list is never truly empty,
    // but this stays a literal "what's after this song" count.
    getQueue()       { return this._playlist.slice(this._index + 1); }
    getPlaylist()    { return this._playlist.slice(); }
    getIndex()       { return this._index; }

    getCurrentTime() { return this._currentTime; }
    getDuration()    { return this._duration; }
    getVolume()      { return this._volume; }
    hasTrack()       { return !!this._currentTrack; }

    // True when next/prev will actually go somewhere — lets UI disable
    // buttons correctly instead of guessing from queueLength.
    hasNext() {
        if (this._index < 0) return false;
        if (this._index < this._playlist.length - 1) return true;
        return this._repeat && this._playlist.length > 1;
    }

    hasPrev() {
        if (this._index < 0) return false;
        if (this._index > 0) return true;
        return this._repeat && this._playlist.length > 1;
    }

    getSnapshot() {
        return {
            isPlaying: this._isPlaying,
            track: this.getCurrentTrack(),
            currentTime: this._currentTime,
            duration: this._duration,
            volume: this._volume,
            queueLength: Math.max(0, this._playlist.length - this._index - 1),
            playlistLength: this._playlist.length,
            index: this._index,
            hasNext: this.hasNext(),
            hasPrev: this.hasPrev(),
            repeat: this._repeat,
            // True when the track shown was restored from a previous session
            // and hasn't been loaded yet. UI can use this to show 0:00 / no
            // duration without implying the player is mid-song.
            pendingRestore: this._pendingRestore
        };
    }

    _emit(name, payload) {
        if (this.eventBus) this.eventBus.emit(name, payload || {});
    }

    // =========================================================
    //  AUDIO SETUP
    // =========================================================
    async _initAudio() {
        if (this._audioCtx) {
            // A context created before a user gesture can be suspended.
            if (this._audioCtx.state === 'suspended') {
                try { await this._audioCtx.resume(); } catch (e) {}
            }
        } else {
            this._audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            this._gainNode = this._audioCtx.createGain();
            this._gainNode.gain.value = this._volume;
            this._gainNode.connect(this._audioCtx.destination);
        }
    }

    async _loadInstrument(program) {
        if (this._instruments[program]) return this._instruments[program];
        if (this._loadingPrograms[program]) return this._loadingPrograms[program];

        var name = MUSIC_GM_INSTRUMENTS[program] || 'acoustic_grand_piano';
        var self = this;
        const context = this._audioCtx;
        const loadingPrograms = this._loadingPrograms;

        this._loadingPrograms[program] = (async function() {
            try {
                if (typeof Soundfont !== 'undefined' && self._audioCtx) {
                    var inst = await Soundfont.instrument(self._audioCtx, name, {
                        destination: self._gainNode
                    });
                    if (self._audioCtx === context) self._instruments[program] = inst;
                    return inst;
                }
            } catch (e) {
                console.warn('MusicService: Could not load ' + name + ', falling back to piano', e);
                return self._instruments[0] || null;
            } finally {
                delete loadingPrograms[program];
            }
            return null;
        })();

        return this._loadingPrograms[program];
    }

    // =========================================================
    //  PLAYBACK — public API
    //  playTrack(track, queue)
    //    track: { albumId, idx, title, file, folder }
    //    queue: optional array of the same shape, played after `track`
    // =========================================================
    // Signature is unchanged for callers: playTrack(current, tracksAfterIt).
    // Internally the two are joined into one playlist with a cursor, so
    // nothing is discarded as it plays.
    async playTrack(track, queue) {
        if (!track || !track.file || !track.folder) return;

        this._stopPlayback();

        var rest = Array.isArray(queue) ? queue.slice() : [];
        this._playlist = [Object.assign({}, track)].concat(rest);
        this._index = 0;
        this._currentTrack = this._playlist[0];
        this._pendingRestore = false;

        this._saveSession();

        await this._loadAndPlay();
    }

    async _loadAndPlay() {
        if (!this._currentTrack) return;

        const request = ++this._playRequest;
        var path = 'assets/music/' + this._currentTrack.folder + '/' + this._currentTrack.file;

        // Reset per-channel instrument assignments for new track
        this._channelPrograms = {};

        try {
            await this._initAudio();
            await Promise.all([
                MusicService.loadLibrary('MidiPlayer', 'https://cdn.jsdelivr.net/npm/midi-player-js@2.0.16/browser/midiplayer.js'),
                MusicService.loadLibrary('Soundfont', 'https://cdn.jsdelivr.net/npm/soundfont-player@0.12.0/dist/soundfont-player.min.js')
            ]);
            if (request !== this._playRequest) return;
            await this._loadInstrument(0);
            if (request !== this._playRequest) return;
            var response = await fetch(path);
            if (!response.ok) throw new Error('HTTP ' + response.status);
            var arrayBuffer = await response.arrayBuffer();
            if (request !== this._playRequest) return;

            if (this._midiPlayer) {
                try { this._midiPlayer.stop(); } catch (e) {}
            }

            var self = this;
            this._midiPlayer = new MidiPlayer.Player(function(event) {
                self._onMidiEvent(event);
            });

            this._midiPlayer.on('endOfFile', function() {
                self._onTrackEnd();
            });

            this._midiPlayer.loadArrayBuffer(arrayBuffer);
            this._duration = this._midiPlayer.getSongTime();
            this._currentTime = 0;
            this._midiPlayer.play();
            this._isPlaying = true;

            this._startProgressUpdates();

            this._emit('music.trackChanged', {
                track: this.getCurrentTrack(),
                queueLength: Math.max(0, this._playlist.length - this._index - 1)
            });
            this._emit('music.playStateChanged', { isPlaying: true });
        } catch (e) {
            if (request !== this._playRequest) return;
            console.error('MusicService: Failed to load MIDI file', path, e);
            this._pendingRestore = true;
            this._isPlaying = false;
            this._emit('music.playStateChanged', { isPlaying: false });
        }
    }

    _onMidiEvent(event) {
        // Program Change: tells us which instrument a channel should use
        if (event.name === 'Program Change') {
            var pch = event.channel || 1;
            var pprogram = event.value || 0;
            this._channelPrograms[pch] = pprogram;
            if (!this._instruments[pprogram]) {
                this._loadInstrument(pprogram);
            }
            return;
        }

        // Skip channel 10 (drums/percussion) — GM percussion needs special handling
        var ch = event.channel || 1;
        if (ch === 10) return;

        var program = this._channelPrograms[ch];
        var instrument = (program !== undefined && this._instruments[program])
            ? this._instruments[program]
            : this._instruments[0]; // fallback to piano

        if (!instrument) return;

        var noteKey = ch + '_' + event.noteNumber;

        if (event.name === 'Note on' && event.velocity > 0) {
            try {
                var node = instrument.play(event.noteNumber, this._audioCtx.currentTime, {
                    gain: event.velocity / 127,
                    duration: 2
                });
                if (!this._activeNotes[noteKey]) {
                    this._activeNotes[noteKey] = [];
                }
                this._activeNotes[noteKey].push(node);
            } catch (e) { /* ignore playback errors */ }
        } else if (event.name === 'Note off' || (event.name === 'Note on' && event.velocity === 0)) {
            if (this._activeNotes[noteKey]) {
                var nodes = this._activeNotes[noteKey];
                for (var i = 0; i < nodes.length; i++) {
                    try { nodes[i].stop(); } catch (e) {}
                }
                delete this._activeNotes[noteKey];
            }
        }
    }

    _onTrackEnd() {
        this._isPlaying = false;
        this._stopAllNotes();

        // Auto-advance through the playlist, wrapping if repeat is on.
        if (this._index >= 0 && this._index < this._playlist.length - 1) {
            this._goToIndex(this._index + 1);
            return;
        }

        if (this._repeat && this._playlist.length > 1) {
            this._goToIndex(0);
            return;
        }

        // End of a non-repeating list (or a single track): park at the start
        // of the current song rather than clearing it, so play still works.
        this._currentTime = 0;
        this._emit('music.playStateChanged', { isPlaying: false });
        this._emit('music.progress', { currentTime: 0, duration: this._duration });
    }

    togglePlay() {
        if (!this._currentTrack) return;

        // Track was restored from a previous session: nothing is loaded yet.
        // This first press is what actually fetches the MIDI — and it's a real
        // user gesture, which is exactly what the AudioContext needs anyway.
        if (this._pendingRestore) {
            this._pendingRestore = false;
            this._loadAndPlay();
            return;
        }

        if (!this._midiPlayer) return;

        if (this._isPlaying) {
            this._midiPlayer.pause();
            this._isPlaying = false;
            this._stopAllNotes();
            this._stopProgressUpdates();
        } else {
            if (this._audioCtx && this._audioCtx.state === 'suspended') {
                this._audioCtx.resume();
            }
            this._midiPlayer.play();
            this._isPlaying = true;
            this._startProgressUpdates();
        }
        this._emit('music.playStateChanged', { isPlaying: this._isPlaying });
    }

    // Move the cursor and play. Returns false if the move isn't possible.
    _goToIndex(i) {
        if (i < 0 || i >= this._playlist.length) return false;
        this._stopPlayback();
        this._pendingRestore = false;  // any explicit move commits to playing
        this._index = i;
        this._currentTrack = this._playlist[i];
        this._saveSession();           // keep the saved cursor in step
        this._loadAndPlay();
        return true;
    }

    nextTrack() {
        if (this._index < 0) return;

        if (this._index < this._playlist.length - 1) {
            this._goToIndex(this._index + 1);
        } else if (this._repeat && this._playlist.length > 1) {
            this._goToIndex(0); // wrap to the start
        }
    }

    // Standard music-player behaviour: if you're more than a few seconds
    // into a song, "previous" restarts it; press again to actually go back.
    prevTrack() {
        if (this._index < 0 || !this._currentTrack) return;

        var RESTART_THRESHOLD = 3; // seconds
        if (this._currentTime > RESTART_THRESHOLD) {
            this._stopPlayback();
            this._loadAndPlay();
            return;
        }

        if (this._index > 0) {
            this._goToIndex(this._index - 1);
        } else if (this._repeat && this._playlist.length > 1) {
            this._goToIndex(this._playlist.length - 1); // wrap to the end
        } else {
            // Single track, or start of a non-repeating list: restart it
            this._stopPlayback();
            this._loadAndPlay();
        }
    }

    setRepeat(on) {
        this._repeat = !!on;
    }

    isRepeat() {
        return this._repeat;
    }

    // Jump straight to a track already in the current playlist by index.
    // Callers get indices from getPlaylist(), so no ownership check is
    // needed — everything in the playlist was already vetted on the way in.
    playAt(i) {
        return this._goToIndex(i);
    }

    stop() {
        this._stopPlayback();
        this._currentTrack = null;
        this._playlist = [];
        this._index = -1;
        this._pendingRestore = false;
        // stop() is an explicit "clear it" — don't resurrect this on refresh.
        this._saveSession();
        this._emit('music.stopped', {});
        this._emit('music.playStateChanged', { isPlaying: false });
    }

    _stopPlayback() {
        this._playRequest++;
        if (this._midiPlayer) {
            try { this._midiPlayer.stop(); } catch (e) {}
        }
        this._isPlaying = false;
        this._stopAllNotes();
        this._stopProgressUpdates();
        this._currentTime = 0;
    }

    _stopAllNotes() {
        for (var note in this._activeNotes) {
            var nodes = this._activeNotes[note];
            for (var i = 0; i < nodes.length; i++) {
                try { nodes[i].stop(); } catch (e) {}
            }
        }
        this._activeNotes = {};
    }

    // =========================================================
    //  VOLUME / SEEK
    // =========================================================
    setVolume(v) {
        this._volume = Math.max(0, Math.min(1, v));
        this._applyVolume();
        this._saveVolume();
        this._emit('music.volumeChanged', { volume: this._volume });
    }

    toggleMute() {
        this.setVolume(this._volume > 0 ? 0 : 0.8);
    }

    _applyVolume() {
        if (this._gainNode) {
            this._gainNode.gain.value = this._volume;
        }
    }

    seekTo(seconds) {
        if (this._midiPlayer && this._duration > 0) {
            var seekTo = Math.max(0, Math.min(this._duration, seconds));
            this._stopAllNotes();
            this._midiPlayer.skipToSeconds(seekTo);
            this._currentTime = seekTo;
            this._emit('music.progress', {
                currentTime: this._currentTime,
                duration: this._duration
            });
        }
    }

    seekToPercent(pct) {
        pct = Math.max(0, Math.min(1, pct));
        if (this._duration > 0) this.seekTo(pct * this._duration);
    }

    // =========================================================
    //  PROGRESS
    // =========================================================
    _startProgressUpdates() {
        this._stopProgressUpdates();
        var self = this;
        this._progressInterval = setInterval(function() {
            if (self._midiPlayer && self._isPlaying) {
                self._currentTime = self._midiPlayer.getSongTime() - self._midiPlayer.getSongTimeRemaining();
                self._emit('music.progress', {
                    currentTime: self._currentTime,
                    duration: self._duration
                });
            }
        }, 500);
    }

    _stopProgressUpdates() {
        if (this._progressInterval) {
            clearInterval(this._progressInterval);
            this._progressInterval = null;
        }
    }

    // =========================================================
    //  FORMAT HELPERS (shared by app + widget)
    // =========================================================
    formatTime(seconds) {
        if (!seconds || isNaN(seconds)) return '0:00';
        var m = Math.floor(seconds / 60);
        var s = Math.floor(seconds % 60);
        return m + ':' + (s < 10 ? '0' : '') + s;
    }

    progressPercent() {
        if (!this._duration || this._duration <= 0) return 0;
        return Math.min(100, (this._currentTime / this._duration) * 100);
    }

    // =========================================================
    //  SHUTDOWN — full teardown (logout)
    //  NOT called on window close: that's the whole point.
    //  Deliberately does NOT clear the saved session: that's per-user
    //  registry state, so logging back in restores what you had.
    // =========================================================
    shutdown() {
        this._stopPlayback();
        this._currentTrack = null;
        this._playlist = [];
        this._index = -1;
        this._duration = 0;
        this._pendingRestore = false;
        if (this._audioCtx) {
            try { this._audioCtx.close(); } catch (e) {}
            this._audioCtx = null;
        }
        this._gainNode = null;
        this._midiPlayer = null;
        this._instruments = {};
        this._channelPrograms = {};
        this._loadingPrograms = {};
        this._emit('music.stopped', {});
    }
}
