// Shared by OS Settings, Messenger settings, and the first-time setup dialog.
class AIProviderForm {
    constructor(root, settings, style) {
        this.draft = LLMService.readProfiles(settings);
        this.catalogs = {};
        this.request = 0;
        const id = root.id;
        root.innerHTML = `
            <div class="${style}-form-group">
                <label class="${style}-label" for="${id}-provider">AI provider</label>
                <select id="${id}-provider" class="${style}-select"></select>
            </div>
            <div class="${style}-form-group">
                <label class="${style}-label" for="${id}-key">API key</label>
                <input id="${id}-key" class="${style}-input" type="password" autocomplete="off" spellcheck="false">
                <small class="${style}-hint">Ask a grown-up for a key, or leave it blank for built-in replies.</small>
            </div>
            <div class="${style}-form-group">
                <label class="${style}-label" for="${id}-model">AI model</label>
                <select id="${id}-model" class="${style}-select"></select>
                <input class="${style}-input" type="text" aria-label="Custom model ID" placeholder="Enter a model ID" autocomplete="off" spellcheck="false" hidden>
                <button type="button" class="${style}-btn">Refresh Models</button>
                <small class="${style}-hint" role="status"></small>
            </div>`;
        this.provider = root.querySelector(`#${id}-provider`);
        this.key = root.querySelector('[type=password]');
        this.model = root.querySelector(`#${id}-model`);
        this.customModel = root.querySelector('[type=text]');
        this.refresh = root.querySelector('button');
        this.status = root.querySelector('[role=status]');
        for (const [value, config] of Object.entries(AI_PROVIDERS)) {
            this.provider.add(new Option(config.name, value));
        }
        this.provider.value = this.draft.provider;
        this.showProfile();
        this.provider.onchange = () => {
            this.readFields();
            this.draft.provider = this.provider.value;
            this.showProfile();
        };
        this.model.onchange = () => {
            this.customModel.hidden = !!this.model.value;
            if (!this.customModel.hidden) this.customModel.focus();
        };
        this.key.onchange = () => {
            this.readFields();
            delete this.catalogs[this.draft.provider];
            this.showProfile();
        };
        this.refresh.onclick = () => this.refreshModels();
    }

    readFields() {
        const id = this.draft.provider;
        const profile = this.draft.profiles[id];
        profile.apiKey = this.key.value.trim();
        profile.model = this.model.value || this.customModel.value.trim() || AI_PROVIDERS[id].defaultModel;
    }

    save(settings) {
        this.readFields();
        settings.ai = LLMService.readProfiles({ ai: this.draft });
    }

    showProfile() {
        this.request++;
        const id = this.draft.provider;
        const profile = this.draft.profiles[id];
        this.key.value = profile.apiKey;
        this.customModel.hidden = true;
        this.customModel.value = '';
        this.showModels(profile.model);
        this.refresh.disabled = false;
        this.status.textContent = '';
        if (!this.catalogs[id] && (profile.apiKey || id !== 'gemini')) this.refreshModels();
    }

    showModels(selected) {
        const id = this.draft.provider;
        const ids = new Set(this.catalogs[id] || []);
        ids.add(AI_PROVIDERS[id].defaultModel);
        if (selected) ids.add(selected);
        const options = [...ids].map(model => new Option(model, model));
        this.model.replaceChildren(...options, new Option('Enter a custom model ID…', ''));
        this.model.value = selected;
    }

    async refreshModels() {
        const id = this.draft.provider;
        const request = ++this.request;
        this.refresh.disabled = true;
        this.status.textContent = 'Loading models…';
        try {
            const models = await LLMService.listModels(id, this.key.value.trim());
            if (this.request !== request) return;
            this.catalogs[id] = models;
            this.showModels(this.model.value);
            this.status.textContent = `${models.length} models loaded.`;
        } catch (error) {
            if (this.request === request) this.status.textContent = error.message;
        } finally {
            if (this.request === request) this.refresh.disabled = false;
        }
    }
}
