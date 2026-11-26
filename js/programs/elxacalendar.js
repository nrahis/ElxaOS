// =============================================================
// ELXACALENDAR — Desktop Calendar App
// Inspired by Notion Calendar & Google Calendar
// No external dependencies — pure vanilla JS
// =============================================================

class ElxaCalendarProgram {

    // =========================================================
    // CATEGORY DEFINITIONS
    // =========================================================

    static CATEGORIES = {
        school:  { label: 'School',  color: '#4285f4', icon: 'mdi-school' },
        fun:     { label: 'Fun',     color: '#0d9e6f', icon: 'mdi-gamepad-variant' },
        family:  { label: 'Family',  color: '#9334e6', icon: 'mdi-home-heart' },
        sports:  { label: 'Sports',  color: '#f57c00', icon: 'mdi-run' },
        friends: { label: 'Friends', color: '#e91e63', icon: 'mdi-account-group' },
        other:   { label: 'Other',   color: '#78909c', icon: 'mdi-tag' },
    };

    static HOURS_START = 7;   // 7 AM
    static HOURS_END = 21;    // 9 PM
    static HOUR_HEIGHT = 60;  // pixels per hour in week/day views

    static RECURRENCE_TYPES = {
        none:    { label: 'Does not repeat' },
        weekly:  { label: 'Every week' },
        monthly: { label: 'Every month' },
        annual:  { label: 'Every year' },
    };

    static CLEANUP_DAYS = 30; // auto-delete non-recurring past events after this many days

    // =========================================================
    // CONSTRUCTOR
    // =========================================================

    constructor(windowManager, fileSystem, eventBus) {
        this.windowManager = windowManager;
        this.fileSystem = fileSystem;
        this.eventBus = eventBus;

        this._windowId = null;
        this._win = null;

        // Data
        this._events = [];
        this._categoryFilters = {};
        this._view = 'month';
        this._viewDate = new Date();

        // Initialize all category filters to visible
        for (const cat of Object.keys(ElxaCalendarProgram.CATEGORIES)) {
            this._categoryFilters[cat] = true;
        }

        // Current time updater (for the now-line in week/day view)
        this._tickInterval = null;
    }

    // =========================================================
    // LAUNCH
    // =========================================================

    async launch() {
        await this._loadData();

        this._windowId = 'elxacalendar-' + Date.now();
        const content = this._createContent();

        const winEl = this.windowManager.createWindow(
            this._windowId,
            '<span class="mdi mdi-calendar-month elxa-icon-ui"></span> ElxaCalendar',
            content,
            { width: '870px', height: '600px', x: '120px', y: '60px', storeApp: true }
        );

        this._win = winEl;
        this._setupEvents();
        this._render();

        // Auto-scroll week/day views to 8 AM
        this._scrollToMorning();

        // Update "now" line every 60 seconds
        this._tickInterval = setInterval(() => this._updateNowLine(), 60000);

        // Clean up on window close
        if (this.eventBus) {
            this.eventBus.on('window.closed', (data) => {
                if (data.id === this._windowId) {
                    this._win = null;
                    if (this._tickInterval) {
                        clearInterval(this._tickInterval);
                        this._tickInterval = null;
                    }
                }
            });
        }
    }

    // =========================================================
    // MAIN LAYOUT
    // =========================================================

    _createContent() {
        return `
            <div class="ecal">
                <div class="ecal-sidebar">
                    <button class="ecal-new-event-btn" data-ecal-action="new-event">
                        <span class="mdi mdi-plus"></span> New Event
                    </button>

                    <div class="ecal-mini-month-container" data-ecal-region="mini-month"></div>

                    <div class="ecal-categories-section">
                        <div class="ecal-section-title">Categories</div>
                        <div class="ecal-categories-list" data-ecal-region="categories"></div>
                    </div>
                </div>

                <div class="ecal-main">
                    <div class="ecal-toolbar">
                        <div class="ecal-nav-group">
                            <button class="ecal-btn ecal-today-btn" data-ecal-action="today">Today</button>
                            <button class="ecal-btn ecal-nav-btn" data-ecal-action="prev">
                                <span class="mdi mdi-chevron-left"></span>
                            </button>
                            <button class="ecal-btn ecal-nav-btn" data-ecal-action="next">
                                <span class="mdi mdi-chevron-right"></span>
                            </button>
                            <h2 class="ecal-title" data-ecal-region="title"></h2>
                        </div>
                        <div class="ecal-view-group">
                            <button class="ecal-view-btn active" data-ecal-view="month">Month</button>
                            <button class="ecal-view-btn" data-ecal-view="week">Week</button>
                            <button class="ecal-view-btn" data-ecal-view="day">Day</button>
                        </div>
                    </div>

                    <div class="ecal-view-area" data-ecal-region="view"></div>
                </div>
            </div>
        `;
    }

    // =========================================================
    // EVENT BINDING (delegation)
    // =========================================================

    _setupEvents() {
        const win = this._win;

        win.addEventListener('click', (e) => {
            // --- Action buttons ---
            const actionBtn = e.target.closest('[data-ecal-action]');
            if (actionBtn) {
                const action = actionBtn.dataset.ecalAction;
                switch (action) {
                    case 'today':      this._goToday(); return;
                    case 'prev':       this._goPrev(); return;
                    case 'next':       this._goNext(); return;
                    case 'new-event':  this._showEventModal({ date: this._dateKey(this._viewDate) }); return;
                    case 'mini-prev':  this._miniPrev(); return;
                    case 'mini-next':  this._miniNext(); return;
                }
            }

            // --- View switcher ---
            const viewBtn = e.target.closest('[data-ecal-view]');
            if (viewBtn) {
                this._setView(viewBtn.dataset.ecalView);
                return;
            }

            // --- Event pill/block click → edit ---
            const eventEl = e.target.closest('[data-event-id]');
            if (eventEl) {
                e.stopPropagation();
                this._showEventModal({ eventId: eventEl.dataset.eventId });
                return;
            }

            // --- Month day click → new event ---
            const dayCell = e.target.closest('.ecal-month-day');
            if (dayCell && dayCell.dataset.date) {
                this._showEventModal({ date: dayCell.dataset.date });
                return;
            }

            // --- Week/day hour slot click → new event at that time ---
            const hourSlot = e.target.closest('.ecal-hour-slot, .ecal-day-hour-slot');
            if (hourSlot && hourSlot.dataset.date && hourSlot.dataset.hour) {
                const h = parseInt(hourSlot.dataset.hour);
                const startTime = String(h).padStart(2, '0') + ':00';
                const endH = Math.min(h + 1, ElxaCalendarProgram.HOURS_END);
                const endTime = String(endH).padStart(2, '0') + ':00';
                this._showEventModal({ date: hourSlot.dataset.date, startTime, endTime });
                return;
            }

            // --- Mini month day click → navigate ---
            const miniDay = e.target.closest('.ecal-mini-day');
            if (miniDay && miniDay.dataset.date) {
                this._navigateToDate(miniDay.dataset.date);
                return;
            }

            // --- "+N more" click → switch to day view ---
            const moreEl = e.target.closest('.ecal-more-events');
            if (moreEl) {
                const parentDay = moreEl.closest('.ecal-month-day');
                if (parentDay && parentDay.dataset.date) {
                    const parts = parentDay.dataset.date.split('-').map(Number);
                    this._viewDate = new Date(parts[0], parts[1] - 1, parts[2]);
                    this._setView('day');
                }
                return;
            }
        });

        // Category checkbox changes
        win.addEventListener('change', (e) => {
            const checkbox = e.target.closest('.ecal-cat-checkbox');
            if (checkbox) {
                this._categoryFilters[checkbox.dataset.category] = checkbox.checked;
                this._saveData();
                this._renderView();
                this._renderMiniMonth();
            }
        });
    }

    // =========================================================
    // NAVIGATION
    // =========================================================

    _goToday() {
        this._viewDate = new Date();
        this._render();
        this._scrollToMorning();
    }

    _goPrev() {
        switch (this._view) {
            case 'month': this._viewDate.setMonth(this._viewDate.getMonth() - 1); break;
            case 'week':  this._viewDate.setDate(this._viewDate.getDate() - 7); break;
            case 'day':   this._viewDate.setDate(this._viewDate.getDate() - 1); break;
        }
        this._render();
        this._scrollToMorning();
    }

    _goNext() {
        switch (this._view) {
            case 'month': this._viewDate.setMonth(this._viewDate.getMonth() + 1); break;
            case 'week':  this._viewDate.setDate(this._viewDate.getDate() + 7); break;
            case 'day':   this._viewDate.setDate(this._viewDate.getDate() + 1); break;
        }
        this._render();
        this._scrollToMorning();
    }

    _setView(view) {
        this._view = view;
        this._saveData();
        this._render();
        this._scrollToMorning();
    }

    _navigateToDate(dateStr) {
        const parts = dateStr.split('-').map(Number);
        this._viewDate = new Date(parts[0], parts[1] - 1, parts[2]);
        this._render();
        this._scrollToMorning();
    }

    _miniPrev() {
        this._viewDate.setMonth(this._viewDate.getMonth() - 1);
        this._render();
    }

    _miniNext() {
        this._viewDate.setMonth(this._viewDate.getMonth() + 1);
        this._render();
    }

    _scrollToMorning() {
        if (this._view === 'month') return;
        requestAnimationFrame(() => {
            const body = this._win?.querySelector('.ecal-week-body, .ecal-day-body');
            if (body) {
                // Scroll to 8 AM area
                const scrollTo = (8 - ElxaCalendarProgram.HOURS_START) * ElxaCalendarProgram.HOUR_HEIGHT;
                body.scrollTop = Math.max(0, scrollTo - 20);
            }
        });
    }

    // =========================================================
    // RENDERING — MAIN
    // =========================================================

    _render() {
        if (!this._win) return;
        this._renderHeader();
        this._renderMiniMonth();
        this._renderCategories();
        this._renderView();
    }

    _renderHeader() {
        const titleEl = this._win.querySelector('[data-ecal-region="title"]');
        if (!titleEl) return;

        switch (this._view) {
            case 'month':
                titleEl.textContent = this._viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                break;
            case 'week': {
                const ws = this._getWeekStart(this._viewDate);
                const we = new Date(ws);
                we.setDate(we.getDate() + 6);
                if (ws.getMonth() === we.getMonth()) {
                    titleEl.textContent = ws.toLocaleDateString('en-US', { month: 'long' }) +
                        ' ' + ws.getDate() + ' \u2013 ' + we.getDate() + ', ' + we.getFullYear();
                } else {
                    titleEl.textContent = ws.toLocaleDateString('en-US', { month: 'short' }) + ' ' + ws.getDate() +
                        ' \u2013 ' + we.toLocaleDateString('en-US', { month: 'short' }) + ' ' + we.getDate() + ', ' + we.getFullYear();
                }
                break;
            }
            case 'day':
                titleEl.textContent = this._viewDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
                break;
        }

        // Update view button states
        this._win.querySelectorAll('.ecal-view-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.ecalView === this._view);
        });
    }

    _renderView() {
        const area = this._win.querySelector('[data-ecal-region="view"]');
        if (!area) return;

        switch (this._view) {
            case 'month': area.innerHTML = this._buildMonthView(); break;
            case 'week':  area.innerHTML = this._buildWeekView(); break;
            case 'day':   area.innerHTML = this._buildDayView(); break;
        }

        this._updateNowLine();
    }

    // =========================================================
    // RENDERING — MINI MONTH (sidebar)
    // =========================================================

    _renderMiniMonth() {
        const container = this._win?.querySelector('[data-ecal-region="mini-month"]');
        if (!container) return;

        const year = this._viewDate.getFullYear();
        const month = this._viewDate.getMonth();
        const firstDay = new Date(year, month, 1);
        const startDay = firstDay.getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const gridStart = new Date(year, month, 1 - startDay);

        let html = '<div class="ecal-mini-header">';
        html += '<button class="ecal-mini-nav" data-ecal-action="mini-prev"><span class="mdi mdi-chevron-left"></span></button>';
        html += '<span class="ecal-mini-title">' + firstDay.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) + '</span>';
        html += '<button class="ecal-mini-nav" data-ecal-action="mini-next"><span class="mdi mdi-chevron-right"></span></button>';
        html += '</div>';

        html += '<div class="ecal-mini-weekdays">';
        ['S','M','T','W','T','F','S'].forEach(function(d) { html += '<div>' + d + '</div>'; });
        html += '</div><div class="ecal-mini-grid">';

        for (var i = 0; i < 42; i++) {
            var cellDate = new Date(gridStart);
            cellDate.setDate(gridStart.getDate() + i);
            var isOtherMonth = cellDate.getMonth() !== month;
            var isToday = this._isToday(cellDate);
            var dateKey = this._dateKey(cellDate);
            var hasEvents = this._getVisibleEventsForDate(dateKey).length > 0;

            // Don't render trailing row if it's entirely the next month
            if (i >= 35 && isOtherMonth && cellDate.getDay() === 0) break;

            var classes = 'ecal-mini-day';
            if (isOtherMonth) classes += ' other';
            if (isToday) classes += ' today';
            if (hasEvents) classes += ' has-events';

            html += '<div class="' + classes + '" data-date="' + dateKey + '">' + cellDate.getDate() + '</div>';
        }

        html += '</div>';
        container.innerHTML = html;
    }

    // =========================================================
    // RENDERING — CATEGORIES (sidebar)
    // =========================================================

    _renderCategories() {
        var container = this._win?.querySelector('[data-ecal-region="categories"]');
        if (!container) return;

        var html = '';
        var cats = ElxaCalendarProgram.CATEGORIES;
        for (var key in cats) {
            var cat = cats[key];
            var checked = this._categoryFilters[key] !== false;
            html += '<label class="ecal-cat-item">';
            html += '<input type="checkbox" class="ecal-cat-checkbox" data-category="' + key + '"' +
                    (checked ? ' checked' : '') + ' style="color:' + cat.color + ';' +
                    (checked ? 'background:' + cat.color + ';' : '') + '">';
            html += '<span class="mdi ' + cat.icon + ' ecal-cat-icon" style="color:' + cat.color + '"></span>';
            html += cat.label;
            html += '</label>';
        }
        container.innerHTML = html;
    }

    // =========================================================
    // RENDERING — MONTH VIEW
    // =========================================================

    _buildMonthView() {
        var year = this._viewDate.getFullYear();
        var month = this._viewDate.getMonth();
        var firstDay = new Date(year, month, 1);
        var startDay = firstDay.getDay();
        var gridStart = new Date(year, month, 1 - startDay);

        var html = '<div class="ecal-month"><div class="ecal-month-weekdays">';
        var dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        for (var d = 0; d < 7; d++) {
            html += '<div>' + dayNames[d] + '</div>';
        }
        html += '</div><div class="ecal-month-grid">';

        for (var i = 0; i < 42; i++) {
            var cellDate = new Date(gridStart);
            cellDate.setDate(gridStart.getDate() + i);
            var dateKey = this._dateKey(cellDate);
            var isOtherMonth = cellDate.getMonth() !== month;
            var isToday = this._isToday(cellDate);
            var events = this._getVisibleEventsForDate(dateKey);

            // Sort events: all-day first, then by start time
            events.sort(function(a, b) {
                if (a.allDay && !b.allDay) return -1;
                if (!a.allDay && b.allDay) return 1;
                return (a.startTime || '00:00').localeCompare(b.startTime || '00:00');
            });

            var classes = 'ecal-month-day';
            if (isOtherMonth) classes += ' other-month';
            if (isToday) classes += ' today';

            html += '<div class="' + classes + '" data-date="' + dateKey + '">';

            // Day number
            if (isToday) {
                html += '<div class="ecal-day-num"><span class="ecal-today-circle">' + cellDate.getDate() + '</span></div>';
            } else {
                html += '<div class="ecal-day-num">' + cellDate.getDate() + '</div>';
            }

            // Event pills (max 3)
            var maxShow = 3;
            for (var j = 0; j < Math.min(events.length, maxShow); j++) {
                var evt = events[j];
                var catColor = this._getCatColor(evt.category);
                var isPast = this._isEventPast(evt, dateKey);
                var recTag = (evt.recurrence && evt.recurrence !== 'none') ? '<span class="ecal-rec-badge mdi mdi-autorenew"></span>' : '';
                html += '<div class="ecal-event-pill' + (isPast ? ' ecal-past' : '') + '" data-event-id="' + evt.id + '" style="background:' + catColor + '">' +
                    recTag + this._escHtml(evt.title) + '</div>';
            }
            if (events.length > maxShow) {
                html += '<div class="ecal-more-events">+' + (events.length - maxShow) + ' more</div>';
            }

            html += '</div>';
        }

        html += '</div></div>';
        return html;
    }

    // =========================================================
    // RENDERING — WEEK VIEW
    // =========================================================

    _buildWeekView() {
        var weekStart = this._getWeekStart(this._viewDate);
        var hoursStart = ElxaCalendarProgram.HOURS_START;
        var hoursEnd = ElxaCalendarProgram.HOURS_END;
        var hourH = ElxaCalendarProgram.HOUR_HEIGHT;
        var totalHeight = (hoursEnd - hoursStart) * hourH;

        // --- Day headers ---
        var html = '<div class="ecal-week"><div class="ecal-week-header"><div class="ecal-week-header-gutter"></div>';
        for (var d = 0; d < 7; d++) {
            var day = new Date(weekStart);
            day.setDate(day.getDate() + d);
            var isToday = this._isToday(day);
            var dayNames = ['SUN','MON','TUE','WED','THU','FRI','SAT'];
            html += '<div class="ecal-week-day-hdr' + (isToday ? ' today' : '') + '">';
            html += '<div class="ecal-week-day-hdr-name">' + dayNames[d] + '</div>';
            html += '<div class="ecal-week-day-hdr-num">' + day.getDate() + '</div>';
            html += '</div>';
        }
        html += '</div>';

        // --- All-day row ---
        html += '<div class="ecal-week-allday"><div class="ecal-week-allday-gutter">all-day</div>';
        for (var d = 0; d < 7; d++) {
            var day = new Date(weekStart);
            day.setDate(day.getDate() + d);
            var dateKey = this._dateKey(day);
            var allDayEvts = this._getVisibleEventsForDate(dateKey).filter(function(e) { return e.allDay; });

            html += '<div class="ecal-week-allday-cell">';
            for (var j = 0; j < allDayEvts.length; j++) {
                var evt = allDayEvts[j];
                var isPast = this._isEventPast(evt, dateKey);
                var recTag = (evt.recurrence && evt.recurrence !== 'none') ? '<span class="ecal-rec-badge mdi mdi-autorenew"></span>' : '';
                html += '<div class="ecal-event-pill' + (isPast ? ' ecal-past' : '') + '" data-event-id="' + evt.id + '" style="background:' + this._getCatColor(evt.category) + '">' +
                    recTag + this._escHtml(evt.title) + '</div>';
            }
            html += '</div>';
        }
        html += '</div>';

        // --- Time grid body ---
        html += '<div class="ecal-week-body"><div class="ecal-week-grid" style="height:' + totalHeight + 'px">';

        // Time labels column
        html += '<div class="ecal-week-times">';
        for (var h = hoursStart; h < hoursEnd; h++) {
            var top = (h - hoursStart) * hourH;
            html += '<div class="ecal-time-label" style="top:' + top + 'px">' + this._formatHour(h) + '</div>';
        }
        html += '</div>';

        // Day columns
        html += '<div class="ecal-week-cols">';
        for (var d = 0; d < 7; d++) {
            var day = new Date(weekStart);
            day.setDate(day.getDate() + d);
            var dateKey = this._dateKey(day);
            var isToday = this._isToday(day);

            html += '<div class="ecal-week-col' + (isToday ? ' today' : '') + '">';

            // Hour slots (for clicking)
            for (var h = hoursStart; h < hoursEnd; h++) {
                html += '<div class="ecal-hour-slot" data-date="' + dateKey + '" data-hour="' + h + '" style="height:' + hourH + 'px"></div>';
            }

            // Timed events
            var timedEvts = this._getVisibleEventsForDate(dateKey).filter(function(e) { return !e.allDay && e.startTime; });
            for (var j = 0; j < timedEvts.length; j++) {
                var evt = timedEvts[j];
                var pos = this._calcEventPosition(evt);
                if (pos) {
                    var isPast = this._isEventPast(evt, dateKey);
                    var recTag = (evt.recurrence && evt.recurrence !== 'none') ? '<span class="ecal-rec-badge mdi mdi-autorenew"></span>' : '';
                    html += '<div class="ecal-timed-event' + (isPast ? ' ecal-past' : '') + '" data-event-id="' + evt.id + '" style="top:' + pos.top + 'px;height:' + Math.max(pos.height, 20) + 'px;background:' + this._getCatColor(evt.category) + '">';
                    html += '<div class="ecal-timed-event-title">' + recTag + this._escHtml(evt.title) + '</div>';
                    html += '<div class="ecal-timed-event-time">' + this._formatTime12(evt.startTime) + ' \u2013 ' + this._formatTime12(evt.endTime) + '</div>';
                    html += '</div>';
                }
            }

            html += '</div>';
        }
        html += '</div></div></div></div>';
        return html;
    }

    // =========================================================
    // RENDERING — DAY VIEW
    // =========================================================

    _buildDayView() {
        var day = this._viewDate;
        var dateKey = this._dateKey(day);
        var isToday = this._isToday(day);
        var hoursStart = ElxaCalendarProgram.HOURS_START;
        var hoursEnd = ElxaCalendarProgram.HOURS_END;
        var hourH = ElxaCalendarProgram.HOUR_HEIGHT;
        var totalHeight = (hoursEnd - hoursStart) * hourH;
        var dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

        var allDayEvts = this._getVisibleEventsForDate(dateKey).filter(function(e) { return e.allDay; });
        var timedEvts = this._getVisibleEventsForDate(dateKey).filter(function(e) { return !e.allDay && e.startTime; });

        var html = '<div class="ecal-day-view">';

        // Day header bar
        html += '<div class="ecal-day-header-bar">';
        html += '<span class="ecal-day-name' + (isToday ? ' today' : '') + '">' + dayNames[day.getDay()] + '</span>';
        html += '<span class="ecal-day-num-big' + (isToday ? ' today' : '') + '">' + day.getDate() + '</span>';
        html += '</div>';

        // All-day events
        html += '<div class="ecal-day-allday"><span class="ecal-day-allday-label">all-day</span><div class="ecal-day-allday-events">';
        for (var j = 0; j < allDayEvts.length; j++) {
            var evt = allDayEvts[j];
            var isPast = this._isEventPast(evt, dateKey);
            var recTag = (evt.recurrence && evt.recurrence !== 'none') ? '<span class="ecal-rec-badge mdi mdi-autorenew"></span>' : '';
            html += '<div class="ecal-event-pill' + (isPast ? ' ecal-past' : '') + '" data-event-id="' + evt.id + '" style="background:' + this._getCatColor(evt.category) + '">' +
                recTag + this._escHtml(evt.title) + '</div>';
        }
        html += '</div></div>';

        // Time grid
        html += '<div class="ecal-day-body"><div class="ecal-day-grid" style="height:' + totalHeight + 'px">';

        // Time labels
        html += '<div class="ecal-day-times">';
        for (var h = hoursStart; h < hoursEnd; h++) {
            var top = (h - hoursStart) * hourH;
            html += '<div class="ecal-time-label" style="top:' + top + 'px">' + this._formatHour(h) + '</div>';
        }
        html += '</div>';

        // Content column
        html += '<div class="ecal-day-content">';

        // Hour slots
        for (var h = hoursStart; h < hoursEnd; h++) {
            html += '<div class="ecal-day-hour-slot" data-date="' + dateKey + '" data-hour="' + h + '" style="height:' + hourH + 'px"></div>';
        }

        // Timed events
        for (var j = 0; j < timedEvts.length; j++) {
            var evt = timedEvts[j];
            var pos = this._calcEventPosition(evt);
            if (pos) {
                var isPast = this._isEventPast(evt, dateKey);
                var recTag = (evt.recurrence && evt.recurrence !== 'none') ? '<span class="ecal-rec-badge mdi mdi-autorenew"></span>' : '';
                html += '<div class="ecal-day-event' + (isPast ? ' ecal-past' : '') + '" data-event-id="' + evt.id + '" style="top:' + pos.top + 'px;height:' + Math.max(pos.height, 24) + 'px;background:' + this._getCatColor(evt.category) + '">';
                html += '<div class="ecal-day-event-title">' + recTag + this._escHtml(evt.title) + '</div>';
                html += '<div class="ecal-day-event-time">' + this._formatTime12(evt.startTime) + ' \u2013 ' + this._formatTime12(evt.endTime) + '</div>';
                if (evt.description) {
                    html += '<div class="ecal-day-event-desc">' + this._escHtml(evt.description) + '</div>';
                }
                html += '</div>';
            }
        }

        // Empty state
        if (allDayEvts.length === 0 && timedEvts.length === 0) {
            html += '<div class="ecal-empty-day"><span class="mdi mdi-calendar-blank"></span>No events today<br>Click a time slot to add one!</div>';
        }

        html += '</div></div></div></div>';
        return html;
    }

    // =========================================================
    // "NOW" LINE (red indicator for current time)
    // =========================================================

    _updateNowLine() {
        if (!this._win) return;
        // Remove existing
        var existing = this._win.querySelectorAll('.ecal-now-line');
        existing.forEach(function(el) { el.remove(); });

        if (this._view === 'month') return;

        var now = new Date();
        var h = now.getHours();
        var m = now.getMinutes();
        if (h < ElxaCalendarProgram.HOURS_START || h >= ElxaCalendarProgram.HOURS_END) return;

        var top = (h - ElxaCalendarProgram.HOURS_START) * ElxaCalendarProgram.HOUR_HEIGHT +
                  (m / 60) * ElxaCalendarProgram.HOUR_HEIGHT;

        if (this._view === 'week') {
            var todayKey = this._dateKey(now);
            var cols = this._win.querySelectorAll('.ecal-week-col');
            cols.forEach(function(col) {
                // Check if any hour slot in this column matches today
                var slot = col.querySelector('.ecal-hour-slot[data-date="' + todayKey + '"]');
                if (slot) {
                    var line = document.createElement('div');
                    line.className = 'ecal-now-line';
                    line.style.top = top + 'px';
                    col.appendChild(line);
                }
            });
        } else if (this._view === 'day') {
            var todayKey = this._dateKey(now);
            var dayDateKey = this._dateKey(this._viewDate);
            if (todayKey === dayDateKey) {
                var content = this._win.querySelector('.ecal-day-content');
                if (content) {
                    var line = document.createElement('div');
                    line.className = 'ecal-now-line';
                    line.style.top = top + 'px';
                    content.appendChild(line);
                }
            }
        }
    }

    // =========================================================
    // EVENT MODAL (create / edit)
    // =========================================================

    _showEventModal(opts) {
        // opts: { date, startTime, endTime, eventId }
        // Close any existing modal
        this._closeModal();

        var isEdit = !!opts.eventId;
        var event = isEdit ? this._events.find(function(e) { return e.id === opts.eventId; }) : null;
        if (isEdit && !event) return;

        var cats = ElxaCalendarProgram.CATEGORIES;
        var selectedCat = event ? event.category : 'other';
        var date = event ? event.date : (opts.date || this._dateKey(this._viewDate));
        var startTime = event ? (event.startTime || '09:00') : (opts.startTime || '09:00');
        var endTime = event ? (event.endTime || '10:00') : (opts.endTime || '10:00');
        var allDay = event ? event.allDay : false;
        var title = event ? event.title : '';
        var desc = event ? (event.description || '') : '';
        var recurrence = event ? (event.recurrence || 'none') : 'none';

        var modal = document.createElement('div');
        modal.className = 'ecal-modal-overlay';
        modal.dataset.editingId = opts.eventId || '';

        // Build category options
        var catHtml = '';
        for (var key in cats) {
            var cat = cats[key];
            var sel = (key === selectedCat);
            catHtml += '<label class="ecal-cat-option' + (sel ? ' selected' : '') + '"' +
                       (sel ? ' style="background:' + cat.color + ';border-color:' + cat.color + '"' : '') + '>' +
                       '<input type="radio" name="ecal-modal-cat" value="' + key + '"' + (sel ? ' checked' : '') + '>' +
                       '<span class="ecal-cat-dot" style="background:' + cat.color + '"></span>' +
                       cat.label + '</label>';
        }

        // Build recurrence options
        var recTypes = ElxaCalendarProgram.RECURRENCE_TYPES;
        var recOptionsHtml = '';
        for (var rk in recTypes) {
            recOptionsHtml += '<option value="' + rk + '"' + (rk === recurrence ? ' selected' : '') + '>' + recTypes[rk].label + '</option>';
        }

        modal.innerHTML =
            '<div class="ecal-modal">' +
                '<div class="ecal-modal-header">' +
                    '<h3>' + (isEdit ? 'Edit Event' : 'New Event') + '</h3>' +
                    '<button class="ecal-modal-close" data-modal-action="close"><span class="mdi mdi-close"></span></button>' +
                '</div>' +
                '<div class="ecal-modal-body">' +
                    '<input type="text" class="ecal-input-title" placeholder="Add title" value="' + this._escAttr(title) + '">' +
                    '<div class="ecal-modal-field">' +
                        '<span class="mdi mdi-calendar"></span>' +
                        '<input type="date" class="ecal-input ecal-input-date" value="' + date + '">' +
                    '</div>' +
                    '<div class="ecal-modal-field">' +
                        '<span class="mdi mdi-clock-outline"></span>' +
                        '<label class="ecal-allday-label">' +
                            '<input type="checkbox" class="ecal-input-allday"' + (allDay ? ' checked' : '') + '> All day' +
                        '</label>' +
                    '</div>' +
                    '<div class="ecal-time-fields"' + (allDay ? ' style="display:none"' : '') + '>' +
                        '<input type="time" class="ecal-input ecal-input-start" value="' + startTime + '">' +
                        '<span class="ecal-time-to">to</span>' +
                        '<input type="time" class="ecal-input ecal-input-end" value="' + endTime + '">' +
                    '</div>' +
                    '<div class="ecal-modal-field">' +
                        '<span class="mdi mdi-autorenew"></span>' +
                        '<select class="ecal-input ecal-input-recurrence">' + recOptionsHtml + '</select>' +
                    '</div>' +
                    '<div class="ecal-modal-field">' +
                        '<span class="mdi mdi-tag"></span>' +
                        '<div class="ecal-category-picker">' + catHtml + '</div>' +
                    '</div>' +
                    '<div class="ecal-modal-field" style="align-items:flex-start">' +
                        '<span class="mdi mdi-text" style="margin-top:6px"></span>' +
                        '<textarea class="ecal-input-desc" placeholder="Add notes (optional)">' + this._escHtml(desc) + '</textarea>' +
                    '</div>' +
                '</div>' +
                '<div class="ecal-modal-footer">' +
                    (isEdit ? '<button class="ecal-btn ecal-btn-delete" data-modal-action="delete"><span class="mdi mdi-delete"></span> Delete</button>' : '<div></div>') +
                    '<div class="ecal-modal-footer-right">' +
                        '<button class="ecal-btn" data-modal-action="close">Cancel</button>' +
                        '<button class="ecal-btn ecal-btn-primary" data-modal-action="save">' + (isEdit ? 'Save' : 'Create') + '</button>' +
                    '</div>' +
                '</div>' +
            '</div>';

        // --- Wire modal events ---
        var self = this;

        // Close on backdrop click
        modal.addEventListener('click', function(e) {
            if (e.target === modal) self._closeModal();
        });

        // Button actions
        modal.addEventListener('click', function(e) {
            var btn = e.target.closest('[data-modal-action]');
            if (!btn) return;
            var action = btn.dataset.modalAction;
            if (action === 'close') self._closeModal();
            else if (action === 'save') self._handleSave(modal);
            else if (action === 'delete') {
                self._deleteEvent(opts.eventId);
                self._closeModal();
            }
        });

        // All-day toggle
        modal.querySelector('.ecal-input-allday').addEventListener('change', function(e) {
            modal.querySelector('.ecal-time-fields').style.display = e.target.checked ? 'none' : '';
        });

        // Category selection styling
        modal.querySelectorAll('.ecal-cat-option').forEach(function(opt) {
            opt.addEventListener('click', function() {
                var radio = opt.querySelector('input[type="radio"]');
                radio.checked = true;
                var catKey = radio.value;
                var catData = ElxaCalendarProgram.CATEGORIES[catKey];
                modal.querySelectorAll('.ecal-cat-option').forEach(function(o) {
                    o.classList.remove('selected');
                    o.style.background = '';
                    o.style.borderColor = '';
                });
                opt.classList.add('selected');
                opt.style.background = catData.color;
                opt.style.borderColor = catData.color;
            });
        });

        // Enter key to save (on title input)
        modal.querySelector('.ecal-input-title').addEventListener('keydown', function(e) {
            if (e.key === 'Enter') self._handleSave(modal);
        });

        this._win.appendChild(modal);

        // Focus title input
        requestAnimationFrame(function() {
            modal.querySelector('.ecal-input-title').focus();
        });
    }

    _closeModal() {
        if (!this._win) return;
        var overlay = this._win.querySelector('.ecal-modal-overlay');
        if (overlay) overlay.remove();
    }

    _handleSave(modal) {
        var title = modal.querySelector('.ecal-input-title').value.trim();
        if (!title) {
            if (typeof ElxaUI !== 'undefined') ElxaUI.showMessage('Please enter an event title!', 'warning');
            modal.querySelector('.ecal-input-title').focus();
            return;
        }

        var date = modal.querySelector('.ecal-input-date').value;
        if (!date) {
            if (typeof ElxaUI !== 'undefined') ElxaUI.showMessage('Please pick a date!', 'warning');
            return;
        }

        var allDay = modal.querySelector('.ecal-input-allday').checked;
        var startTime = allDay ? null : modal.querySelector('.ecal-input-start').value;
        var endTime = allDay ? null : modal.querySelector('.ecal-input-end').value;
        var catRadio = modal.querySelector('input[name="ecal-modal-cat"]:checked');
        var category = catRadio ? catRadio.value : 'other';
        var description = modal.querySelector('.ecal-input-desc').value.trim();
        var recSelect = modal.querySelector('.ecal-input-recurrence');
        var recurrence = recSelect ? recSelect.value : 'none';

        var editingId = modal.dataset.editingId;

        if (editingId) {
            // Update existing
            for (var i = 0; i < this._events.length; i++) {
                if (this._events[i].id === editingId) {
                    this._events[i].title = title;
                    this._events[i].date = date;
                    this._events[i].startTime = startTime;
                    this._events[i].endTime = endTime;
                    this._events[i].allDay = allDay;
                    this._events[i].category = category;
                    this._events[i].description = description;
                    this._events[i].recurrence = recurrence;
                    break;
                }
            }
        } else {
            // Create new
            this._events.push({
                id: 'evt_' + Date.now(),
                title: title,
                date: date,
                startTime: startTime,
                endTime: endTime,
                allDay: allDay,
                category: category,
                description: description,
                recurrence: recurrence
            });
        }

        this._saveData();
        this._closeModal();
        this._render();

        if (typeof ElxaUI !== 'undefined') {
            ElxaUI.showMessage(editingId ? 'Event updated!' : 'Event created!', 'success');
        }
    }

    _deleteEvent(eventId) {
        this._events = this._events.filter(function(e) { return e.id !== eventId; });
        this._saveData();
        this._render();
        if (typeof ElxaUI !== 'undefined') {
            ElxaUI.showMessage('Event deleted', 'info');
        }
    }

    // =========================================================
    // DATA ACCESS
    // =========================================================

    _getVisibleEventsForDate(dateKey) {
        var self = this;
        var results = [];
        var parts = dateKey.split('-').map(Number);
        var queryDate = new Date(parts[0], parts[1] - 1, parts[2]);
        var queryDow = queryDate.getDay();
        var queryDom = queryDate.getDate();
        var queryMonth = queryDate.getMonth();
        var queryDay = queryDate.getDate();

        this._events.forEach(function(e) {
            if (self._categoryFilters[e.category] === false) return;

            var recurrence = e.recurrence || 'none';
            var eParts = e.date.split('-').map(Number);
            var eDate = new Date(eParts[0], eParts[1] - 1, eParts[2]);

            var matches = false;

            if (recurrence === 'none') {
                matches = (e.date === dateKey);
            } else if (recurrence === 'weekly') {
                // Same day of week, on or after original date
                matches = (eDate.getDay() === queryDow) && (queryDate >= eDate);
            } else if (recurrence === 'monthly') {
                // Same day of month, on or after original date
                matches = (eParts[2] === queryDom) && (queryDate >= eDate);
            } else if (recurrence === 'annual') {
                // Same month & day, on or after original date
                matches = (eParts[1] === parts[1]) && (eParts[2] === parts[2]) && (queryDate >= eDate);
            }

            if (matches) {
                // For recurring events, create a virtual copy with the queried date
                if (recurrence !== 'none' && e.date !== dateKey) {
                    results.push(Object.assign({}, e, { _virtualDate: dateKey }));
                } else {
                    results.push(e);
                }
            }
        });

        return results;
    }

    _isEventPast(evt, dateKey) {
        var now = new Date();
        var parts = dateKey.split('-').map(Number);
        var evtDate = new Date(parts[0], parts[1] - 1, parts[2]);

        if (evt.allDay) {
            // All-day event is past if the entire day has passed
            evtDate.setHours(23, 59, 59);
            return evtDate < now;
        }

        if (evt.endTime) {
            var tp = evt.endTime.split(':').map(Number);
            evtDate.setHours(tp[0], tp[1]);
        } else if (evt.startTime) {
            var tp = evt.startTime.split(':').map(Number);
            evtDate.setHours(tp[0] + 1, tp[1]); // assume 1hr if no end
        } else {
            evtDate.setHours(23, 59, 59);
        }

        return evtDate < now;
    }

    // =========================================================
    // PERSISTENCE (ElxaRegistry)
    // =========================================================

    async _loadData() {
        try {
            if (typeof elxaOS !== 'undefined' && elxaOS.registry) {
                var data = await elxaOS.registry.getState('elxaCalendar');
                if (data) {
                    this._events = data.events || [];
                    if (data.categoryFilters) {
                        for (var key in data.categoryFilters) {
                            this._categoryFilters[key] = data.categoryFilters[key];
                        }
                    }
                    if (data.lastView) this._view = data.lastView;
                }
            }
        } catch (e) {
            console.error('ElxaCalendar: Failed to load data', e);
        }

        // Auto-cleanup non-recurring past events older than CLEANUP_DAYS
        this._cleanupOldEvents();
    }

    _cleanupOldEvents() {
        var cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - ElxaCalendarProgram.CLEANUP_DAYS);
        cutoff.setHours(23, 59, 59);

        var before = this._events.length;
        this._events = this._events.filter(function(e) {
            // Keep all recurring events
            if (e.recurrence && e.recurrence !== 'none') return true;
            // Keep events newer than cutoff
            var parts = e.date.split('-').map(Number);
            var evtDate = new Date(parts[0], parts[1] - 1, parts[2]);
            return evtDate >= cutoff;
        });

        if (this._events.length < before) {
            console.log('ElxaCalendar: cleaned up ' + (before - this._events.length) + ' old events');
            this._saveData();
        }
    }

    _saveData() {
        try {
            if (typeof elxaOS !== 'undefined' && elxaOS.registry) {
                elxaOS.registry.setState('elxaCalendar', {
                    events: this._events,
                    categoryFilters: this._categoryFilters,
                    lastView: this._view
                });
            }
        } catch (e) {
            console.error('ElxaCalendar: Failed to save data', e);
        }
    }

    // =========================================================
    // HELPERS
    // =========================================================

    _dateKey(date) {
        var y = date.getFullYear();
        var m = String(date.getMonth() + 1).padStart(2, '0');
        var d = String(date.getDate()).padStart(2, '0');
        return y + '-' + m + '-' + d;
    }

    _isToday(date) {
        var now = new Date();
        return date.getFullYear() === now.getFullYear() &&
               date.getMonth() === now.getMonth() &&
               date.getDate() === now.getDate();
    }

    _getWeekStart(date) {
        var d = new Date(date);
        d.setDate(d.getDate() - d.getDay());
        d.setHours(0, 0, 0, 0);
        return d;
    }

    _getCatColor(category) {
        var cat = ElxaCalendarProgram.CATEGORIES[category];
        return cat ? cat.color : '#78909c';
    }

    _formatHour(h) {
        if (h === 0) return '12 AM';
        if (h < 12) return h + ' AM';
        if (h === 12) return '12 PM';
        return (h - 12) + ' PM';
    }

    _formatTime12(time24) {
        if (!time24) return '';
        var parts = time24.split(':');
        var h = parseInt(parts[0]);
        var m = parts[1];
        var ampm = h >= 12 ? 'PM' : 'AM';
        var h12 = h % 12 || 12;
        return h12 + ':' + m + ' ' + ampm;
    }

    _calcEventPosition(evt) {
        if (!evt.startTime) return null;
        var startParts = evt.startTime.split(':').map(Number);
        var endParts = (evt.endTime || evt.startTime).split(':').map(Number);
        var startH = startParts[0] + startParts[1] / 60;
        var endH = endParts[0] + endParts[1] / 60;
        if (endH <= startH) endH = startH + 0.5; // minimum 30 min display

        var hourH = ElxaCalendarProgram.HOUR_HEIGHT;
        var hoursStart = ElxaCalendarProgram.HOURS_START;

        var top = (startH - hoursStart) * hourH;
        var height = (endH - startH) * hourH;

        // Clamp to visible area
        if (top < 0) { height += top; top = 0; }

        return { top: top, height: height };
    }

    _escHtml(str) {
        var div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    _escAttr(str) {
        return str.replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
}
