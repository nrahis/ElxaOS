// Virtual DDR4-3200 controller with one DIMM per 64-bit channel.
class BiosMemory {
    static sizes = [0, 4, 8, 16, 32];

    static validSlots(slots) {
        return Array.isArray(slots) && slots.length === 2 &&
            slots.every(size => BiosMemory.sizes.includes(size)) && slots.some(size => size > 0);
    }

    static loadSlots(settings) {
        if (BiosMemory.validSlots(settings?.ramSlots)) return settings.ramSlots;
        const legacyGB = Number(settings?.ramAmount) / 1024;
        return [BiosMemory.sizes.includes(legacyGB) && legacyGB > 0 ? legacyGB : 8, 0];
    }

    static configuration([a, b]) {
        const total = a + b;
        const paired = Math.min(a, b) * 2;
        const unpaired = total - paired;
        let mode = 'Single-channel';
        if (!total) mode = 'No memory installed';
        else if (!unpaired) mode = 'Dual-channel';
        else if (paired) mode = 'Flex mode';
        return { total, paired, unpaired, mode };
    }

    static summary(slots) {
        const { total, mode, paired, unpaired } = BiosMemory.configuration(slots);
        if (paired && unpaired) return `${total} GB · ${mode} (${paired} GB dual-channel, ${unpaired} GB single-channel)`;
        return total ? `${total} GB · ${mode}` : mode;
    }

    constructor() {
        this.runs = [];
        try {
            const runs = JSON.parse(localStorage.getItem('elxaOS-memory-benchmarks'));
            if (Array.isArray(runs)) this.runs = runs.slice(0, 2).filter(BiosMemory.validSlots);
        } catch { /* History remains available for this session. */ }
    }

    section(slots) {
        return `<div class="bios-section">
            <div class="section-title">Memory · DDR4-3200</div>
            ${slots.map((installed, index) => `<div class="bios-item">
                <label class="item-label" for="dimm${index}">DIMM ${index ? 'B' : 'A'}</label>
                <select class="bios-select" id="dimm${index}">${BiosMemory.sizes.map(size =>
                    `<option value="${size}" ${size === installed ? 'selected' : ''}>${size ? size + ' GB' : 'Empty'}</option>`).join('')}</select>
            </div>`).join('')}
            <div class="bios-item">
                <output id="memorySummary" for="dimm0 dimm1"></output>
                <button id="swapDimms" class="fun-button">Swap A ↔ B</button>
            </div>
            <div class="bios-item">
                <button id="runMemoryBenchmark" class="fun-button">Run memory benchmark</button>
                <span class="fun-description">Simulated sequential read across all installed memory.</span>
            </div>
            <div id="memoryResults" aria-live="polite"></div>
        </div>`;
    }

    get selectedSlots() {
        return [Number(document.getElementById('dimm0').value), Number(document.getElementById('dimm1').value)];
    }

    bind() {
        const a = document.getElementById('dimm0');
        const b = document.getElementById('dimm1');
        const swap = document.getElementById('swapDimms');
        const run = document.getElementById('runMemoryBenchmark');
        const update = () => {
            const slots = this.selectedSlots;
            document.getElementById('memorySummary').textContent = BiosMemory.summary(slots);
            run.disabled = !BiosMemory.validSlots(slots);
            swap.disabled = a.value === b.value;
        };
        a.onchange = b.onchange = update;
        swap.onclick = () => {
            [a.value, b.value] = [b.value, a.value];
            update();
        };
        run.onclick = () => {
            this.runs = [this.selectedSlots, ...this.runs].slice(0, 2);
            try {
                localStorage.setItem('elxaOS-memory-benchmarks', JSON.stringify(this.runs));
            } catch { /* Keep the in-memory comparison. */ }
            this.renderResults();
        };
        update();
        this.renderResults();
    }

    renderResults() {
        if (!this.runs.length) return;
        const labels = ['DIMM A / B', 'Installed capacity', 'Channel mode', 'Read bandwidth', 'Full read time'];
        const columns = this.runs.map(slots => {
            const { total, mode, paired, unpaired } = BiosMemory.configuration(slots);
            // 3200 MT/s × 8 bytes, with 80% sustained transfer efficiency per channel.
            const singleRate = 25.6 * 0.8;
            const seconds = (paired / (2 * singleRate) + unpaired / singleRate) * (2 ** 30 / 1e9);
            const bandwidth = total * (2 ** 30 / 1e9) / seconds;
            return [slots.map(size => size ? size + ' GB' : 'Empty').join(' / '),
                total + ' GB', mode, bandwidth.toFixed(1) + ' GB/s', Math.round(seconds * 1000) + ' ms'];
        });
        BootSystem.renderComparison('memoryResults', labels, columns);
    }
}
