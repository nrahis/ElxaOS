// One IndexedDB record per filesystem entry. Version checks and all writes in a
// batch share a transaction, so stale tabs cannot replace newer files or folders.
class FileSystemStorage {
    constructor() {
        this.versions = new Map();
    }

    range(prefix) {
        return IDBKeyRange.bound(prefix, [...prefix, []]);
    }

    transaction(work) {
        return new Promise((resolve, reject) => {
            const tx = elxaDB.db.transaction('keyval', 'readwrite');
            let failure;
            const abort = error => { failure = error; tx.abort(); };
            tx.oncomplete = () => resolve();
            tx.onabort = () => reject(failure || tx.error || new Error('Filesystem write aborted.'));
            work(tx.objectStore('keyval'), abort);
        });
    }

    writeBranch(store, path, item, stamp, written) {
        const pending = [[path, item]];
        while (pending.length) {
            const [parts, entry] = pending.pop();
            const { children, ...node } = entry;
            const key = JSON.stringify(parts);
            store.put({ node, stamp }, ['elxa-fs', ...parts]);
            store.put(stamp, ['elxa-fs-version', ...parts]);
            written.set(key, { stamp, folder: entry.type === 'folder' });
            if (children) {
                for (const [name, child] of Object.entries(children)) pending.push([[...parts, name], child]);
            }
        }
    }

    async load(defaultRoot) {
        let root;
        let migratedLocal = false;
        const versions = new Map();
        await this.transaction((store, abort) => {
            const scan = store.openCursor(this.range(['elxa-fs']));
            scan.onsuccess = () => {
                try {
                    const cursor = scan.result;
                    if (cursor) {
                        const parts = cursor.key.slice(1);
                        const { node, stamp } = cursor.value;
                        const folder = node.type === 'folder';
                        if (folder) node.children = Object.create(null);
                        versions.set(JSON.stringify(parts), { stamp, folder });
                        if (parts.length === 1) root = node;
                        else {
                            let parent = root;
                            for (const name of parts.slice(1, -1)) parent = parent.children[name];
                            parent.children[parts.at(-1)] = node;
                        }
                        cursor.continue();
                    } else if (!root) {
                        const legacy = store.get('elxaOS-files');
                        legacy.onsuccess = () => {
                            try {
                                const raw = legacy.result ? null : localStorage.getItem('elxaOS-files');
                                root = legacy.result || (raw && JSON.parse(raw)) || defaultRoot;
                                if (root.type !== 'folder' || !root.children) throw new Error('Invalid filesystem backup.');
                                this.writeBranch(store, ['root'], root, this.stamp(), versions);
                                if (legacy.result) store.delete('elxaOS-files');
                                migratedLocal = !!raw;
                            } catch (error) { abort(error); }
                        };
                    }
                } catch (error) { abort(error); }
            };
        });
        this.versions = versions;
        if (migratedLocal) localStorage.removeItem('elxaOS-files');
        return root;
    }

    stamp() {
        return Array.from(crypto.getRandomValues(new Uint32Array(4))).join('.');
    }

    async write(changes) {
        const stamp = this.stamp();
        const written = new Map();
        const removed = new Set();
        await this.transaction((store, abort) => {
            const checks = new Map();
            for (const { path } of changes) {
                for (let i = 1; i <= path.length; i++) {
                    const parts = path.slice(0, i);
                    checks.set(JSON.stringify(parts), parts);
                }
            }
            let remaining = checks.size + changes.length;
            let failed = false;
            const conflict = path => {
                failed = true;
                abort(new Error('Another tab changed ' + path.join('/') + '. Copy any unsaved work before reloading this tab.'));
            };
            const checked = () => {
                if (--remaining || failed) return;
                try {
                    for (const { path, item } of changes) {
                        store.delete(this.range(['elxa-fs', ...path]));
                        store.delete(this.range(['elxa-fs-version', ...path]));
                        if (item) this.writeBranch(store, path, item, stamp, written);
                    }
                } catch (error) { abort(error); }
            };
            for (const [key, parts] of checks) {
                const read = store.get(['elxa-fs-version', ...parts]);
                read.onsuccess = () => {
                    if (failed) return;
                    if (read.result !== this.versions.get(key)?.stamp) conflict(parts);
                    else checked();
                };
            }
            for (const { path } of changes) {
                const key = JSON.stringify(path);
                if (!this.versions.get(key)?.folder) {
                    removed.add(key);
                    checked();
                    continue;
                }
                // A move or deletion also depends on every child of the old folder.
                const prefix = key.slice(0, -1) + ',';
                const expected = new Set([...this.versions.keys()].filter(id => id === key || id.startsWith(prefix)));
                const scan = store.openCursor(this.range(['elxa-fs-version', ...path]));
                scan.onsuccess = () => {
                    if (failed) return;
                    const cursor = scan.result;
                    if (!cursor) {
                        if (expected.size) conflict(path);
                        else checked();
                        return;
                    }
                    const id = JSON.stringify(cursor.key.slice(1));
                    if (!expected.delete(id) || cursor.value !== this.versions.get(id)?.stamp) return conflict(path);
                    removed.add(id);
                    cursor.continue();
                };
            }
        });
        for (const key of removed) this.versions.delete(key);
        for (const [key, value] of written) this.versions.set(key, value);
    }

    async clear() {
        await this.transaction(store => {
            store.delete(this.range(['elxa-fs']));
            store.delete(this.range(['elxa-fs-version']));
            store.delete('elxaOS-files');
        });
        this.versions.clear();
    }
}
