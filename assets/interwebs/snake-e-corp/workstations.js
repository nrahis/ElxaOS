// Local simulations for the employee portal's shared Help Desk queue.
var PortalWorkstations = (() => {
    const cases = {
        printer: {
            title: 'Printer Keeps Printing Snake Emojis', submitter: 'Marketing Dept.', priority: 'medium',
            description: 'The snakes are also on the quarterly reports. We need those to look serious.',
            host: 'MKT-04', tool: 'Print console', icon: 'printer', start: 'report',
            approach: 'Restored plain stationery and checked the test print',
            reply: 'Perfect. Can we still use the snakes for birthdays?'
        },
        files: {
            title: 'All My Files Are Gone', submitter: 'Rita Martinez', priority: 'medium',
            description: 'I put All My Files on my desktop so I could find everything faster. Now it says I have zero files. Payroll is in ten minutes.',
            host: 'HR-02', tool: 'File Explorer', icon: 'folder-open-outline', start: 'empty',
            approach: 'Created and tested a shortcut to Documents',
            reply: 'There they are! I used to go through six folders to get to that timesheet. Please take the good stapler from my desk.'
        },
        arcade: {
            title: 'Joystick Calibration Drift on Cabinet #7', submitter: 'Remi Marway', priority: 'medium',
            description: 'Player One keeps walking left even with my hands in my pockets. I am willing to lose at Street Fighter, but I want it to be my fault.',
            host: 'CABINET-07', tool: 'Input calibration', icon: 'gamepad-variant', start: 'calibrate',
            approach: 'Calibrated the idle dead zone and tested light taps',
            reply: 'Ten seconds standing still, then one perfect sidestep. Lost the round anyway. That one was mine.'
        },
        glaze: {
            title: 'Sugar Cookie Glaze Consistency Issue', submitter: 'Mrs. Snake-E', priority: 'medium',
            description: 'The glaze ran right off my test cookie. Please check the dispenser against my recipe card before the next tray goes through.',
            host: 'BAKERY-02', tool: 'Glaze dispenser', icon: 'cookie-outline', start: 'batch',
            approach: 'Matched the double batch to the recipe and glazed a sample',
            reply: 'It held a perfect little swirl. I put your initials on the corner cookie so Accounting will leave it alone.'
        }
    };

    function identify(ticket) {
        return ticket && !ticket.isLLMGenerated && Object.keys(cases).find(key => cases[key].title === ticket.title);
    }

    function nextTicket(department, lastCase) {
        const order = ['printer', 'files', 'arcade', 'glaze'];
        const starters = { 'Retro Gaming Division': 'arcade', 'Gaming & Entertainment': 'arcade',
            'Quality Assurance': 'glaze', 'Executive Operations': 'glaze', 'Customer Relations': 'files' };
        const key = order.includes(lastCase) ? order[(order.indexOf(lastCase) + 1) % order.length] : starters[department] || 'printer';
        const { title, description, submitter, priority } = cases[key];
        return { title, description, submitter, priority, id: 'WS-' + Date.now() + '-' + key, assignedAt: new Date().toISOString() };
    }

    function button(label, action, icon) {
        const glyph = icon ? '<span aria-hidden="true" class="mdi mdi-' + icon + '"></span> ' : '';
        return '<button type="button" class="ws-button" data-work-action="' + action + '">' + glyph + label + '</button>';
    }

    function tabs(items, current) {
        return '<nav class="ws-tabs" aria-label="Workstation views">' + items.map(([view, label]) =>
            '<button type="button" data-work-action="' + view + '" aria-pressed="' + (current === view) + '">' + label + '</button>'
        ).join('') + '</nav>';
    }

    function select(label, choices, value) {
        return '<label class="ws-setting">' + label + '<select data-work-setting>' + choices.map(([id, name]) =>
            '<option value="' + id + '"' + (id === value ? ' selected' : '') + '>' + name + '</option>'
        ).join('') + '</select></label>';
    }

    const stationery = [['snake', 'Snake Parade'], ['plain', 'Plain'], ['birthday', 'Birthday Confetti']];
    function printer(state) {
        const view = state.view;
        const preset = state.setting || 'snake';
        let pane;
        if (view === 'properties') {
            pane = select('Default stationery', stationery, preset) + '<p>Applied to every page sent to Marketing Laser 3.</p>';
        } else {
            const trim = view === 'preview' ? ({ snake: '🐍　🐍　🐍', birthday: '🎈　🎉　🎈' }[preset] || '') : '';
            pane = '<article class="ws-paper"><small>MARKETING · Q3</small><h4>Quarterly report</h4><p>Catalog orders are up 12%. The autumn mailing is ready for approval.</p><div class="ws-trim">' + trim + '</div></article>';
        }
        return tabs([['report', 'Document'], ['preview', 'Print preview'], ['properties', 'Printer properties']], view) + pane +
            button('Print test page', 'test', 'printer');
    }

    function files(state) {
        const locations = { empty: 'Desktop / All My Files', desktop: 'Desktop', home: 'Employee home', docs: 'Employee home / Documents' };
        const contents = {
            empty: '<p>This folder is empty.</p>' + button('Up to Desktop', 'desktop', 'arrow-up'),
            desktop: button('All My Files', 'empty', 'folder-outline') + (state.shortcut ? button('Documents shortcut', 'test', 'folder-arrow-right-outline') : '') +
                button('Employee home', 'home', 'home-outline'),
            home: button('Desktop', 'desktop', 'monitor') + button('Documents', 'docs', 'folder-outline'),
            docs: '<ul class="ws-filenames"><li>Staff timesheet.xls</li><li>Open enrollment.txt</li><li>Good stapler inventory.xls</li></ul>' +
                button('Create desktop shortcut', 'shortcut', 'link-variant') + button('Go to Desktop', 'desktop', 'monitor')
        };
        return '<div class="ws-path">' + locations[state.view] + '</div><div class="ws-folder">' + contents[state.view] + '</div>';
    }

    function arcade(state) {
        const zone = Number(state.setting || 0);
        const choices = [0, 5, 10, 20].map(n => [String(n), n + '%']);
        return '<div class="ws-monitor"><div class="ws-target"><i style="left:' + (zone < 7 ? 34 : 50) + '%"></i></div>' +
            '<div><strong>' + (zone < 7 ? '←  LEFT' : '•  NEUTRAL') + '</strong><p>Stick at rest · raw drift 7% left</p></div></div>' +
            select('Ignore movement within', choices, String(zone)) + '<p>Remi’s lightest deliberate tap measures 14%.</p>' +
            button('Test idle and light tap', 'test', 'gamepad-variant');
    }

    function glaze(state) {
        const view = state.view;
        const pane = view === 'recipe'
            ? '<article class="ws-paper"><small>MRS. SNAKE-E’S RECIPE BOX</small><h4>Sugar cookie icing</h4><p>For one tray, sift 100 g of sugar and stir in 15 mL of milk. Double both for two trays.</p><p>“A good swirl keeps its point.”</p></article>'
            : '<div class="ws-path">Batch 12 · Two trays · 200 g sugar</div>' +
                select('Milk per batch', [['15','15 mL'], ['30','30 mL'], ['45','45 mL']], state.setting || '45') +
                button('Glaze a sample cookie', 'test', 'cookie-outline');
        return tabs([['batch', 'Dispenser'], ['recipe', 'Recipe card']], view) + pane;
    }

    const views = { printer, files, arcade, glaze };
    function render(key, state) {
        const item = cases[key];
        return '<section class="ws-console" aria-label="' + item.tool + '"><header class="ws-bar"><strong><span class="mdi mdi-' + item.icon +
            '"></span> ' + item.tool + '</strong><span>' + item.host + '</span></header><div class="ws-pane">' + views[key](state) +
            '</div></section>';
    }

    function test(key, state) {
        switch (key) {
            case 'printer':
                if (state.setting === 'plain') return { passed: true, message: 'Test sheet delivered. Clean margins, one perfectly serious quarterly report.' };
                return { message: state.setting === 'birthday' ? 'The sample has balloons in the footer. Marketing asked for plain paper.' : 'Three green snakes across the test sheet. Compare the document with its print preview.' };
            case 'files':
                return { passed: !!state.shortcut, message: 'Shortcut opened Documents. Staff timesheet.xls is right at the top.' };
            case 'arcade':
                if (state.setting === '10') return { passed: true, message: 'Idle held center. Light tap registered. Player One is back in control.' };
                return { message: state.setting === '20' ? 'Idle passed, but the cabinet ignored the light tap. Narrow the dead zone.' : 'Idle failed. The cabinet still reads left with the stick released.' };
            case 'glaze':
                if (state.setting === '30') return { passed: true, message: 'The swirl held its point. Both trays are cleared for icing.' };
                return { message: state.setting === '15' ? 'The icing tore the sample cookie. Check the recipe yield against the batch size.' : 'The glaze ran over the edge. Check the milk quantity on the recipe card.' };
        }
    }

    return { cases, identify, nextTicket, render, test };
})();
