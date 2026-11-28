/* Sssteam's library reads ownership from the store and play history from ElxaOS. */
window.SssteamLibrary = {
    selectedId: null,

    init() {
        this.selectedId = null;
        const root = document.getElementById('sstLibraryView');
        root.addEventListener('click', event => {
            const choice = event.target.closest('[data-library-game]');
            if (choice) {
                this.selectedId = choice.dataset.libraryGame;
                this.render();
            }
        });
        const bus = window.elxaOS?.eventBus;
        if (!bus) return;
        const update = () => {
            if (root.isConnected && SssteamStore.currentView === 'library') this.render();
        };
        const inventoryChange = data => { if (data?.category === 'games') update(); };
        const events = [
            ['sssteam.activityChanged', update], ['inventory.loaded', update],
            ['inventory.gameAcquired', update], ['inventory.itemRemoved', inventoryChange],
            ['program.uninstalled', update]
        ];
        events.forEach(([name, fn]) => bus.on(name, fn));
        const onClose = ({ id }) => {
            if (id !== 'sssteam') return;
            events.forEach(([name, fn]) => bus.off(name, fn));
            bus.off('window.closed', onClose);
        };
        bus.on('window.closed', onClose);
    },

    playtime(ms) {
        const minutes = Math.floor(ms / 60000);
        if (minutes < 1) return ms ? 'Under 1 min' : '0 min';
        return minutes < 60 ? minutes + ' min' : Math.floor(minutes / 60) + ' hr ' + minutes % 60 + ' min';
    },

    lastPlayed(stats) {
        if (stats.running) return 'Playing now';
        if (!stats.lastPlayed) return 'No sessions yet';
        const date = new Date(stats.lastPlayed);
        if (date.toDateString() === new Date().toDateString()) return 'Today';
        return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    },

    // These numbers already belong to the games. Some older games share saves on a device.
    records(game) {
        const values = [];
        const add = (label, value) => {
            if (Number.isFinite(value) && value > 0) values.push([label, value.toLocaleString()]);
        };
        const read = key => JSON.parse(localStorage.getItem(key));
        let heading = 'Game records on this device';
        try {
            switch (game.id) {
                case 'classic_snake':
                    add('Best score', read('elxaOS-snake-highscore'));
                    break;
                case 'target_game':
                    add('Classic Pop-Up best', read('elxaOS-target-practice-best'));
                    add('Midway Rails best', read('elxaOS-target-practice-rails-best'));
                    break;
                case 'mail_room_mayhem':
                    add('Last Pickup best', read('elxaOS-mrm-dispatch-best'));
                    add('Endless Shift best', read('elxaOS-mrm-highscore'));
                    break;
                case 'snake_deluxe':
                    add('Best score', read('elxaOS-snake-deluxe-highscore'));
                    add('Achievements earned', read('elxaOS-snake-deluxe-achievements')?.length);
                    break;
                case 'soda_split': {
                    const user = window.elxaOS?.loginService?.getCurrentUser()?.username || 'guest';
                    const save = read('elxaOS-soda-split:' + user);
                    heading = 'Your game records';
                    add('Best jelly', save?.best);
                    if (Array.isArray(save?.capRecords)) {
                        add('Bottle caps collected', save.capRecords.reduce((sum, n) => sum + n, 0));
                    }
                    break;
                }
                case 'paddle_panic': {
                    const save = Object.entries(read('elxaOS-paddle-panic-stats') || {});
                    add('Wins', save.reduce((sum, [key, n]) => sum + (key.endsWith('_wins') ? n : 0), 0));
                    add('Longest rally', Math.max(0, ...save.filter(([key]) => key.endsWith('_bestRally')).map(([, n]) => n)));
                    break;
                }
            }
        } catch { /* Missing or older saves may have no compatible records. */ }
        return values.length ? `<section class="sst-lib-records"><h3>${heading}</h3><dl>${this.metrics(values)}</dl></section>` : '';
    },

    metrics(values) {
        return values.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');
    },

    render() {
        const root = document.getElementById('sstLibraryView');
        if (!root) return;
        const games = SSSTEAM_CATALOG.filter(game => SssteamStore.isOwned(game.id))
            .sort((a, b) => a.name.localeCompare(b.name));
        if (!games.length) {
            this.selectedId = null;
            root.innerHTML = `<div class="sst-lib-empty"><h2>Your library is empty</h2>
                <p>Games you acquire in Sssteam appear here.</p>
                <button class="sst-client-btn" onclick="SssteamStore.showStore()">Browse the store</button></div>`;
            return;
        }
        const activity = window.elxaOS?.sssteamActivity;
        const history = game => activity?.get(game.installerData.gameData.type) || { totalMs: 0, lastPlayed: 0, sessions: 0 };
        const game = games.find(entry => entry.id === this.selectedId) ||
            games.map(entry => ({ entry, lastPlayed: history(entry).lastPlayed }))
                .reduce((latest, item) => item.lastPlayed > latest.lastPlayed ? item : latest).entry;
        this.selectedId = game.id;
        const installed = SssteamStore.isInstalled(game.id);
        const stats = history(game);
        const oldList = root.querySelector('.sst-lib-list');
        const scroll = [oldList?.scrollLeft || 0, oldList?.scrollTop || 0];
        const focusedGame = root.contains(document.activeElement) && document.activeElement.dataset.libraryGame;
        const art = game.heroImage || game.cardImage;
        const shots = game.screenshots || [];
        root.innerHTML = `<div class="sst-lib-shell">
            <nav class="sst-lib-rail" aria-label="Your games"><h2>Library <span>${games.length}</span></h2>
                <div class="sst-lib-list">${games.map(g => `<button type="button" data-library-game="${g.id}" aria-current="${g === game}">
                    <span class="sst-lib-list-icon" aria-hidden="true">${g.icon}</span><span>${g.name}</span></button>`).join('')}</div>
            </nav>
            <section class="sst-lib-page" aria-label="${game.name}">
                <header class="sst-lib-hero"><img src="${art}" alt=""><div class="sst-lib-title">
                    <span>${game.author}</span><h2>${game.name}</h2></div></header>
                <div class="sst-lib-launchbar">
                    <button class="sst-lib-launch ${installed ? 'play' : 'install'}" onclick="SssteamStore.${installed ? 'playGame' : 'installGame'}('${game.id}')">
                        <i aria-hidden="true"></i>${stats.running ? 'Resume' : installed ? 'Play' : 'Install'}</button>
                    <dl>${this.metrics([['Last played', this.lastPlayed(stats)], ['Playtime', this.playtime(stats.totalMs)], ['Sessions', stats.sessions]])}</dl>
                </div>
                <div class="sst-lib-body">
                    <section class="sst-lib-about"><h3>About this game</h3><p>${game.shortDesc}</p>
                        <div class="sst-lib-meta">${game.tags.join(' · ')}</div>
                    </section>
                    ${this.records(game)}
                    ${shots.length ? `<section class="sst-lib-gallery"><h3>Game screenshots</h3><div>${shots.map(shot =>
                        `<figure><img src="${shot.src}" alt="${shot.caption}" loading="lazy"><figcaption>${shot.caption}</figcaption></figure>`).join('')}</div></section>` : ''}
                    <div class="sst-lib-links"><button onclick="SssteamStore.showDetail('${game.id}')">Store page</button>
                        ${installed ? `<button onclick="SssteamStore.uninstallGame('${game.id}')">Uninstall</button>` : ''}</div>
                </div>
            </section></div>`;
        const list = root.querySelector('.sst-lib-list');
        list.scrollTo(...scroll);
        if (focusedGame) list.querySelector(`[data-library-game="${focusedGame}"]`)?.focus({ preventScroll: true });
    }
};
