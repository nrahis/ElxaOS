// Each Run owns a worker. Terminating it also interrupts a busy RMY program.
let python;
let wakeup;
let sleepBuffer;
let output = [];
let lastFlush = 0;

function flush() {
    if (output.length) postMessage({ type: 'output', data: output });
    output = [];
    lastFlush = performance.now();
}

self.rmySend = (type, json) => {
    const data = JSON.parse(json);
    if (['text', 'rich', 'warning'].includes(type)) {
        output.push({ type, data });
        if (output.length >= 500) output.splice(0, 250);
        if (performance.now() - lastFlush >= 60) flush();
    } else {
        postMessage({ type, data });
    }
};

self.rmySleep = milliseconds => {
    flush();
    // Waiting in the worker keeps ElxaOS responsive, including its Stop button.
    sleepBuffer ??= new Int32Array(new WebAssembly.Memory({ initial: 1, maximum: 1, shared: true }).buffer);
    Atomics.wait(sleepBuffer, 0, 0, milliseconds);
};

const bootstrap = [
    'import json, sys',
    'sys.path.insert(0, "/rmy-engine")',
    'import browser_host as host',
    'from pathlib import Path',
    'from rmy import RmyInterpreter',
    'host.environment.update(json.loads(environment_json))',
    'host.media_paths.update(json.loads(media_json))',
    'runtime = RmyInterpreter(output=lambda value: host.send("text", str(value)),',
    '    warning=lambda value: host.send("warning", str(value)),',
    '    rich_output=lambda segments: host.send("rich", segments))',
    'runtime.source_path = Path(filename)',
    'runtime.run(source)',
].join('\n');

async function start(config) {
    const base = new URL('pyodide/', self.location.href).href;
    importScripts(base + 'pyodide.js');
    const [py, ...modules] = await Promise.all([
        loadPyodide({ indexURL: base, fullStdLib: false }),
        ...['browser_host.py', 'rmy.py'].map(async name => {
            const response = await fetch(new URL(name, self.location.href));
            if (!response.ok) throw new Error('Could not load ' + name);
            return [name, await response.text()];
        }),
    ]);
    python = py;
    python.FS.mkdirTree('/rmy-engine');
    for (const [name, source] of modules) python.FS.writeFile('/rmy-engine/' + name, source);
    for (const [name, source] of config.modules) {
        python.FS.mkdirTree(name.slice(0, name.lastIndexOf('/')));
        python.FS.writeFile(name, source);
    }
    python.globals.set('environment_json', JSON.stringify(config.environment));
    python.globals.set('media_json', JSON.stringify(config.media));
    python.globals.set('filename', config.filename);
    python.globals.set('source', config.source);
    python.runPython(bootstrap);
    schedule(false);
}

function schedule(userInput) {
    clearTimeout(wakeup);
    const delay = python.runPython(userInput ? 'host.advance(runtime, True)' : 'host.advance(runtime)');
    flush();
    if (delay < 0) {
        const code = python.runPython('None if runtime.suppress_exit_code else (runtime.exit_code or 0)');
        postMessage({ type: 'done', data: code ?? null });
    } else if (delay > 0) {
        wakeup = setTimeout(() => guarded(() => schedule(false)), Math.min(delay, 2147483647));
    }
}

function fail(error) {
    clearTimeout(wakeup);
    flush();
    const lines = String(error.message || error).trim().split('\n');
    postMessage({ type: 'error', data: lines.at(-1).replace(/^rmy\.RmyError:\s*/, '') });
}

function guarded(action) {
    try { action(); } catch (error) { fail(error); }
}

self.onmessage = ({ data }) => {
    if (data.type === 'start') {
        start(data.config).catch(fail);
    } else if (data.type === 'input' && python) {
        guarded(() => {
            python.globals.set('input_json', JSON.stringify(data.event));
            python.runPython('host.input_event(runtime, json.loads(input_json))');
            schedule(true);
        });
    }
};
