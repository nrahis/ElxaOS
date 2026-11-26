// Shared by Melody Studio and the OS. Audio is allocated on first playback.
const MelodySound = (() => {
    const pitches = [57,59,60,62,64,65,67,69,71,72,74,76,77,79,81,83,84];
    const voices = { marimba: 'Marimba', piano: 'Piano', strings: 'Strings', flute: 'Flute', bass: 'Bass',
        sine: 'Sine', square: 'Square synth', triangle: 'Triangle', sawtooth: 'Sawtooth', duck: 'Duck' };
    const partials = { piano: [1,.42,.22,.12,.05], marimba: [1,0,0,.46,0,0,0,0,.14],
        strings: [1,.72,.5,.35,.24,.16,.1], flute: [1,.13,.06,.02], bass: [1,.55,.15,.08], duck: [.55,.12,.9,.25,.5,.18] };
    const scales = { major: [0,2,4,5,7,9,11], minor: [0,2,3,5,7,8,10], pentatonic: [0,2,4,7,9],
        chromatic: [0,1,2,3,4,5,6,7,8,9,10,11] };
    // Each kit has a low and a high hit: oscillator, start/end frequency and decay.
    const kits = {
        Electronic: [['sine',145,42,.16],['triangle',900,280,.065]],
        Blocks: [['triangle',560,470,.065],['triangle',1050,820,.045]],
        Kit: [['sine',200,48,.21],['noise',2700,900,.14]],
        Conga: [['sine',260,155,.22],['sine',490,280,.13]]
    };
    const defaults = { startup: 'ElxaOS startup', shutdown: 'ElxaOS shutdown', notification: 'Silent', error: 'Silent' };
    const maxBars = 64;
    const maxParts = 4;
    const rows = pitches.length + 2;
    let context;
    let master;
    let noise;
    const waves = new Map();
    let eventOutput;
    let eventPatch;

    function starter(blank = false) {
        const cells = blankCells(blank ? 64 : 16);
        if (!blank) {
            [9,11,13,16].forEach((row, i) => { cells[i][row] = [1.5,1.5,2,3][i]; });
        }
        return { version: 2, name: blank ? 'Untitled song' : defaults.startup, tempo: blank ? 120 : 150,
            voice: blank ? 'marimba' : 'sine', octave: 1, cells, parts: [], kit: 'Electronic', beats: 4, split: 2,
            scale: blank ? 'major' : 'minor', root: blank ? 60 : 57 };
    }

    function blankCells(count, height = rows) {
        return Array.from({length: count}, () => Array(height).fill(0));
    }
    function upgrade(p) {
        if (p.version === 2) return p;
        return { ...p, version: 2, parts: [], beats: 4, split: 2, root: 57, scale: 'minor', kit: 'Electronic' };
    }
    // A negative pitched cell continues the preceding note. Its magnitude keeps
    // the original duration so splitting a tie restores each note exactly.
    function validCells(cells, length, height, allowTies = false) {
        return Array.isArray(cells) && cells.length === length && cells.every((col, step) => Array.isArray(col)
            && col.length === height && col.every((v, row) => Number.isFinite(v) && Math.abs(v) <= 3
                && (v >= 0 || (allowTies && row < pitches.length && step > 0 && cells[step - 1][row] !== 0))));
    }
    function valid(p) {
        if (!p || typeof p.name !== 'string' || p.name.length > 64 || !Number.isInteger(p.tempo)
            || p.tempo < 50 || p.tempo > 240 || !Object.hasOwn(voices, p.voice) || ![1,2].includes(p.octave)) return false;
        if (p.version === 1) return validCells(p.cells, 16, rows);
        if (p.version !== 2 || ![2,3,4,5,6].includes(p.beats) || ![1,2,3,4].includes(p.split)
            || !Object.hasOwn(scales,p.scale) || !Number.isInteger(p.root) || p.root < 36 || p.root > 83
            || !Object.hasOwn(kits,p.kit) || !Array.isArray(p.cells) || !Array.isArray(p.parts) || p.parts.length >= maxParts) return false;
        const bars = p.cells.length / (p.beats * p.split);
        return Number.isInteger(bars) && bars >= 1 && bars <= maxBars && validCells(p.cells,p.cells.length,rows,true)
            && p.parts.every(part => part && Object.hasOwn(voices,part.voice) && validCells(part.cells,p.cells.length,pitches.length,true));
    }

    function pitch(row, p) {
        if (p.version === 1) return pitches[row];
        const notes = scales[p.scale];
        return p.root + notes[row % notes.length] + 12 * Math.floor(row / notes.length);
    }
    function frequency(row, p) { return 440 * 2 ** ((pitch(row,p) - 69) / 12) * p.octave; }
    function midiName(midi) {
        return ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][midi % 12] + (Math.floor(midi / 12) - 1);
    }
    function noteName(row, p) { return midiName(pitch(row,p) + (p.octave === 2 ? 12 : 0)); }
    function duration(p) { return 60 / (p.tempo * (p.split ?? 2)); }

    // A fixed time base gives the scope the same oscillator shape at each pitch.
    function sample(voice, cycles) {
        const t = cycles % 1;
        if (voice === 'square') return t < .5 ? 1 : -1;
        if (voice === 'triangle') return 2 / Math.PI * Math.asin(Math.sin(2 * Math.PI * t));
        if (voice === 'sawtooth') return 2 * (t - Math.floor(t + .5));
        if (partials[voice]) {
            const h = partials[voice];
            return h.reduce((y, a, i) => y + a * Math.sin(2 * Math.PI * (i + 1) * t), 0)
                / h.reduce((sum, a) => sum + a, 0);
        }
        return Math.sin(2 * Math.PI * t);
    }

    function output() {
        if (!context || context.state === 'closed') {
            context = new (window.AudioContext || window.webkitAudioContext)();
            master = context.createDynamicsCompressor();
            master.connect(context.destination);
            waves.clear();
            noise = null;
        }
        if (context.state === 'suspended') context.resume().catch(() => {});
        const bus = context.createGain();
        bus.gain.value = .14;
        bus.connect(master);
        const nodes = new Set();
        let released = false;
        function disconnectIfDone() {
            if (released && !nodes.size) bus.disconnect();
        }
        return {
            ctx: context,
            note(patch, row, start, duration, instrument = patch.voice, held = false) {
                if (released) return;
                const drum = row >= pitches.length;
                const hit = drum && kits[patch.kit ?? 'Electronic'][row - pitches.length];
                const voice = hit ? hit[0] : instrument;
                const noisy = voice === 'noise';
                const osc = noisy ? context.createBufferSource() : context.createOscillator();
                const gain = context.createGain();
                if (noisy) {
                    if (!noise) {
                        noise = context.createBuffer(1,Math.ceil(context.sampleRate * .2),context.sampleRate);
                        const data = noise.getChannelData(0);
                        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
                    }
                    osc.buffer = noise;
                } else if (partials[voice]) {
                    if (!waves.has(voice)) {
                        const harmonics = Float32Array.from([0, ...partials[voice]]);
                        waves.set(voice, context.createPeriodicWave(new Float32Array(harmonics.length), harmonics));
                    }
                    osc.setPeriodicWave(waves.get(voice));
                } else osc.type = voice;
                const length = drum ? hit[3] : duration;
                if (!noisy) {
                    osc.frequency.setValueAtTime(drum ? hit[1] : frequency(row,patch), start);
                    if (drum) osc.frequency.exponentialRampToValueAtTime(hit[2], start + length);
                }
                const peak = voice === 'square' || voice === 'sawtooth' ? .45 : .85;
                gain.gain.setValueAtTime(.0001, start);
                const attack = voice === 'strings' ? .09 : voice === 'marimba' ? .004 : .025;
                gain.gain.linearRampToValueAtTime(peak, start + Math.min(attack, length / 3));
                if (held) {
                    const sustain = (voice === 'piano' || voice === 'marimba') ? peak * .55 : peak;
                    gain.gain.linearRampToValueAtTime(sustain, start + Math.min(.2, length / 2));
                    gain.gain.setValueAtTime(sustain, start + length - Math.min(.12, length / 4));
                } else if (!drum && voice !== 'piano' && voice !== 'marimba') gain.gain.setValueAtTime(peak, start + length * .65);
                gain.gain.exponentialRampToValueAtTime(.0001, start + length);
                osc.connect(gain).connect(bus);
                nodes.add(osc);
                osc.onended = () => { nodes.delete(osc); osc.disconnect(); gain.disconnect(); disconnectIfDone(); };
                osc.start(start);
                osc.stop(start + length);
            },
            finish() { released = true; disconnectIfDone(); },
            stop() {
                released = true;
                for (const osc of nodes) osc.stop();
                bus.disconnect();
            }
        };
    }

    function column(out, patch, step, at) {
        const beat = duration(patch);
        function playPart(part) {
            part.cells[step].forEach((length, row) => {
                if (length <= 0) return;
                let end = step;
                while (part.cells[end + 1]?.[row] < 0) end++;
                const steps = end - step + Math.abs(part.cells[end][row]);
                out.note(patch, row, at, steps * beat, part.voice, end > step);
            });
        }
        playPart(patch);
        patch.parts?.forEach(playPart);
    }

    function isComputerSound(event) {
        return event === 'startup' || event === 'shutdown';
    }
    function key(event) {
        if (!Object.hasOwn(defaults, event)) throw Error('Unknown sound assignment.');
        if (isComputerSound(event)) return 'elxaOS-melody-' + event;
        const user = elxaOS.loginService.getCurrentUser();
        return user && 'elxaOS-melody-' + event + '-' + user.username;
    }
    function assigned(event) {
        try {
            const k = key(event);
            const patch = k && JSON.parse(localStorage.getItem(k));
            return valid(patch) ? upgrade(patch) : null;
        } catch { return null; }
    }
    function assign(event, patch) {
        const k = key(event);
        if (!k) throw Error('Sign in to assign this sound.');
        if (patch === null) localStorage.removeItem(k);
        else if (valid(patch)) localStorage.setItem(k, JSON.stringify(patch));
        else throw Error('Invalid sound patch.');
    }
    function stopEvent(owner) {
        if (owner && owner !== eventPatch) return;
        eventOutput?.stop();
        eventOutput = null;
        eventPatch = null;
    }
    function playEvent(event, patch = assigned(event)) {
        if (!patch || elxaOS.bootSystem?.biosSettings.soundEnabled === false) return false;
        if (event === 'startup' && elxaOS.bootSystem?.biosSettings.startupSoundEnabled === false) return false;
        try {
            stopEvent();
            eventOutput = output();
            eventPatch = patch;
            const start = eventOutput.ctx.currentTime + .015;
            patch.cells.forEach((_, i) => column(eventOutput, patch, i, start + i * duration(patch)));
            eventOutput.finish();
            return true;
        } catch { return false; }
    }

    return { pitches, voices, kits, defaults, rows, maxBars, maxParts, blankCells, starter, valid, upgrade,
        output, column, duration, frequency, noteName, midiName, sample,
        isComputerSound, assigned, assign, playEvent, stopEvent };
})();
