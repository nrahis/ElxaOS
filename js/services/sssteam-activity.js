// One session spans all open windows of the same game on this ElxaOS account.
class SssteamActivity {
    static legacyTypes = new Set(['snake_game', 'target_game', 'sussy_cat_game', 'snake_deluxe', 'chess', 'quacker_pond',
        'mail_room_mayhem', 'scale_sweeper', 'orbit_adders', 'soda_split', 'paddle_panic']);

    constructor(eventBus, registry) {
        this.eventBus = eventBus;
        this.registry = registry;
        this.running = new Map();
        eventBus.on('window.closed', ({ id }) => {
            for (const [type, session] of this.running) {
                if (!session.windows.delete(id)) continue;
                if (!session.windows.size) this.finish(type);
                break;
            }
        });
        eventBus.on('login.logout', () => {
            for (const type of this.running.keys()) this.finish(type);
        });
        window.addEventListener('pagehide', () => this.checkpoint());
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) this.checkpoint();
        });
    }

    read(key) {
        try {
            const record = JSON.parse(localStorage.getItem(key));
            if (Number.isFinite(record?.totalMs) && Number.isInteger(record.sessions) && Number.isFinite(record.lastPlayed)) return record;
        } catch { /* New game or unavailable storage. */ }
        return { totalMs: 0, sessions: 0, lastPlayed: 0 };
    }

    key(type) {
        const user = this.registry.getCurrentUsername();
        return user ? 'elxaOS-sssteam-activity:' + encodeURIComponent(user) + ':' + type : null;
    }

    write(key, record) {
        try { localStorage.setItem(key, JSON.stringify(record)); } catch { /* Playing still works without storage. */ }
    }

    trackLaunch(program, id) {
        // Older Sssteam installers may lack a source or have the old Orbit Adders type.
        const type = program.id.startsWith('installed_orbit_adders_') ? 'orbit_adders' : program.gameData?.type;
        if (!type || (program.source !== 'sssteam' && !SssteamActivity.legacyTypes.has(type))) return;
        const key = this.key(type);
        if (!key) return;
        let session = this.running.get(type);
        if (!session) {
            const record = this.read(key);
            record.sessions++;
            record.lastPlayed = Date.now();
            this.write(key, record);
            session = { key, since: performance.now(), windows: new Set() };
            this.running.set(type, session);
        }
        if (session.windows.has(id)) return;
        session.windows.add(id);
        this.eventBus.emit('sssteam.activityChanged', { type });
    }

    accrue(session) {
        const now = performance.now();
        const record = this.read(session.key);
        record.totalMs += Math.max(0, now - session.since);
        session.since = now;
        this.write(session.key, record);
    }

    checkpoint() {
        for (const session of this.running.values()) this.accrue(session);
    }

    finish(type) {
        this.accrue(this.running.get(type));
        this.running.delete(type);
        this.eventBus.emit('sssteam.activityChanged', { type });
    }

    openWindow(type) {
        return this.running.get(type)?.windows.values().next().value;
    }

    get(type) {
        const key = this.key(type);
        const record = this.read(key);
        const session = this.running.get(type);
        const running = !!session && session.key === key;
        if (running) record.totalMs += Math.max(0, performance.now() - session.since);
        return { ...record, running };
    }
}
