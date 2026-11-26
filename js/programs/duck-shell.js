// PowerShell-style expressions and control flow for the browser-based DUCK console.
// Parse only the supported language. Each console window owns its own variables.
class DuckShellParser {
    constructor(source) {
        if (source.length > 32000) throw new Error('Script exceeds 32,000 characters.');
        const lexer = /([ \t]+|#[^\r\n]*)|(\r\n?|\n|;)|(\$[a-z_]\w*)|(\d+(?:\.\d+)?)|("(?:[^"\x60]|\x60[\s\S])*"|'(?:[^']|'')*')|(-(?:eq|ne|lt|le|gt|ge)\b|[a-z_][\w-]*)|(\.\.|\+\+|--|\+=|-=|[=()+*/%{}-])|([\s\S])/giy;
        this.tokens = [];
        let match;
        let line = 1;
        while ((match = lexer.exec(source))) {
            const [raw, space, separator, variable, number, string, word, symbol] = match;
            if (!space) {
                let kind = symbol || word?.toLowerCase();
                if (separator) kind = ';';
                if (variable) kind = 'variable';
                if (number) kind = 'number';
                if (string) kind = 'string';
                if (!kind) throw new Error('Line ' + line + ': unexpected ' + raw);
                this.tokens.push({ kind, raw, line });
            }
            line += (raw.match(/\r\n?|\n/g) || []).length;
        }
        this.tokens.push({ kind: 'end', raw: 'end of input', line });
    }

    index = 0;
    get token() { return this.tokens[this.index]; }

    take(kind) {
        if (this.token.kind !== kind) return false;
        this.index++;
        return true;
    }

    expect(kind) {
        if (!this.take(kind)) this.fail('Expected ' + kind + ', found ' + this.token.raw);
    }

    fail(message) { throw new Error('Line ' + this.token.line + ': ' + message); }

    separators() { while (this.take(';')) { /* blank lines */ } }

    statements(end = 'end') {
        const statements = [];
        this.separators();
        while (this.token.kind !== end) {
            if (this.token.kind === 'end') this.fail('Expected ' + end);
            statements.push(this.statement());
            if (this.token.kind !== end && this.token.kind !== ';') this.fail('Expected a newline or semicolon before ' + this.token.raw);
            this.separators();
        }
        return statements;
    }

    block() {
        this.separators();
        this.expect('{');
        const body = this.statements('}');
        this.expect('}');
        return body;
    }

    statement() {
        const { kind, line } = this.token;
        if (kind === 'foreach') {
            this.index++;
            this.expect('(');
            const name = this.token.raw.toLowerCase();
            this.expect('variable');
            this.expect('in');
            const values = this.expression();
            this.expect(')');
            return { kind, line, name, values, body: this.block() };
        }
        if (kind === 'if' || kind === 'while') {
            this.index++;
            this.expect('(');
            const condition = this.expression();
            this.expect(')');
            const body = this.block();
            let otherwise = [];
            if (kind === 'if') {
                const afterBlock = this.index;
                this.separators();
                if (this.take('else')) otherwise = this.block();
                else this.index = afterBlock;
            }
            return { kind, line, condition, body, otherwise };
        }
        if (kind === 'variable') {
            const op = this.tokens[this.index + 1].kind;
            if (['=', '+=', '-=', '++', '--'].includes(op)) {
                const name = this.token.raw.toLowerCase();
                this.index += 2;
                const value = ['++', '--'].includes(op) ? { kind: 'number', raw: '1' } : this.expression();
                return { kind: 'assign', line, name, op, value };
            }
        }
        if (['echo', 'write-output', 'write-host'].includes(kind)) {
            this.index++;
            if ([';', 'end', '}'].includes(this.token.kind)) return { kind: 'print', line, value: { kind: 'string', raw: "''" } };
            if (/^[a-z_]/i.test(this.token.raw)) {
                const raw = this.token.raw;
                this.index++;
                return { kind: 'print', line, value: { kind: 'word', raw } };
            }
        }
        return { kind: 'print', line, value: this.expression() };
    }

    static precedence = new Map([
        ...['-eq','-ne','-lt','-le','-gt','-ge'].map(op => [op, 1]),
        ['+', 2], ['-', 2], ['*', 3], ['/', 3], ['%', 3], ['..', 4]
    ]);

    expression(min = 1) {
        const token = this.token;
        let left;
        if (this.take('(')) {
            left = this.expression();
            this.expect(')');
        } else if (this.take('-') || this.take('+')) {
            left = { kind: 'sign', op: token.kind, value: this.expression(5) };
        } else if (['number', 'string', 'variable'].includes(token.kind)) {
            this.index++;
            left = token;
        } else {
            this.fail('Expected a value, found ' + token.raw);
        }
        while (DuckShellParser.precedence.get(this.token.kind) >= min) {
            const op = this.token.kind;
            this.index++;
            const right = this.expression(DuckShellParser.precedence.get(op) + 1);
            left = { kind: 'binary', op, left, right };
        }
        return left;
    }
}

class DuckShell {
    variables = new Map();

    run(source, print) {
        let steps = 0;
        let outputSize = 0;
        let currentLine = 1;
        const output = [];
        const fail = message => { throw new Error('Line ' + currentLine + ': ' + message); };
        const tick = () => { if (++steps > 20000) fail('Execution limit reached. Check the loop condition.'); };
        const read = name => {
            const key = name.toLowerCase();
            if (key === '$true') return true;
            if (key === '$false') return false;
            if (!this.variables.has(key)) fail('Undefined variable ' + name);
            return this.variables.get(key);
        };
        const store = (key, value) => {
            if (key === '$true' || key === '$false') fail('Cannot assign to ' + key);
            if (!this.variables.has(key) && this.variables.size >= 128) fail('Variable limit reached.');
            this.variables.set(key, value);
        };
        const bounded = value => {
            if (value.length > 8192) fail('Text exceeds 8,192 characters.');
            return value;
        };
        const format = value => Array.isArray(value) ? value.join(' ') : String(value);
        const numeric = value => {
            if (typeof value !== 'number') fail('Expected a number.');
            return value;
        };
        const binary = (op, a, b) => {
            if (op === '+' && typeof a === 'string') return bounded(a + format(b));
            if (op.startsWith('-') && op.length > 1) {
                if (typeof a === 'string') {
                    a = a.toLowerCase();
                    b = format(b).toLowerCase();
                }
                switch (op) {
                    case '-eq': return a === b;
                    case '-ne': return a !== b;
                    case '-gt': return a > b;
                    case '-ge': return a >= b;
                    case '-lt': return a < b;
                    case '-le': return a <= b;
                }
            }
            numeric(a);
            numeric(b);
            switch (op) {
                case '+': return a + b;
                case '-': return a - b;
                case '*': return a * b;
                case '/': case '%':
                    if (b === 0) fail('Cannot divide by zero.');
                    return op === '/' ? a / b : a % b;
                case '..': {
                    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || Math.abs(b - a) >= 1000) fail('Use a range of up to 1,000 integers.');
                    return Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + (a <= b ? i : -i));
                }
            }
        };
        const evaluate = node => {
            tick();
            switch (node.kind) {
                case 'number': return Number(node.raw);
                case 'word': return node.raw;
                case 'variable': return read(node.raw);
                case 'sign': return (node.op === '-' ? -1 : 1) * numeric(evaluate(node.value));
                case 'binary': return binary(node.op, evaluate(node.left), evaluate(node.right));
                case 'string': {
                    const inner = node.raw.slice(1, -1);
                    if (node.raw[0] === "'") return bounded(inner.replace(/''/g, "'"));
                    let size = 0;
                    return bounded(inner.replace(/\x60([\s\S])|(\$[a-z_]\w*)/gi, (_, escaped, variable) => {
                        const part = variable ? format(read(variable)) : ({ n: '\n', t: '\t', r: '\r' }[escaped] ?? escaped);
                        if ((size += part.length) > 8192) fail('Text exceeds 8,192 characters.');
                        return part;
                    }));
                }
            }
        };
        const execute = statements => {
            for (const s of statements) {
                currentLine = s.line;
                tick();
                switch (s.kind) {
                    case 'print': {
                        const value = evaluate(s.value);
                        for (const item of Array.isArray(value) ? value : [value]) {
                            const text = format(item);
                            outputSize += text.length + 1;
                            if (outputSize > 64000 || output.length >= 1000) fail('Output limit reached.');
                            output.push(text);
                        }
                        break;
                    }
                    case 'assign': {
                        const value = evaluate(s.value);
                        store(s.name, s.op === '=' ? value : binary(s.op[0], read(s.name), value));
                        break;
                    }
                    case 'if': execute(evaluate(s.condition) ? s.body : s.otherwise); break;
                    case 'while':
                        while (evaluate(s.condition)) { tick(); execute(s.body); currentLine = s.line; }
                        break;
                    case 'foreach': {
                        const values = evaluate(s.values);
                        for (const item of Array.isArray(values) ? values : [values]) {
                            tick();
                            store(s.name, item);
                            execute(s.body);
                        }
                        break;
                    }
                }
            }
        };
        try {
            execute(new DuckShellParser(source).statements());
        } finally {
            if (output.length) print(output.join('\n'));
        }
    }
}
