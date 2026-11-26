// Shared by OS Settings, Messenger settings, and the first-time setup dialog.
class AIProviderForm {
    constructor(root, settings, style, compact = false) {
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
            ${compact ? '' : `<div class="${style}-form-group">
                <label class="${style}-label" for="${id}-model">AI model</label>
                <input id="${id}-model" class="${style}-input" list="${id}-models" autocomplete="off" spellcheck="false">
                <datalist id="${id}-models"></datalist>
                <small class="${style}-hint">Enter a model ID, or refresh the list and clear the field to browse.</small>
                <button type="button" class="${style}-btn">Refresh Models</button>
                <small class="${style}-hint" role="status"></small>
            </div>`}`;
        this.provider = root.querySelector('select');
        this.key = root.querySelector('[type=password]');
        this.model = root.querySelector('[list]');
        this.models = root.querySelector('datalist');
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
        if (this.refresh) this.refresh.onclick = () => this.refreshModels();
    }

    readFields() {
        const id = this.draft.provider;
        const profile = this.draft.profiles[id];
        profile.apiKey = this.key.value.trim();
        if (this.model) profile.model = this.model.value.trim() || AI_PROVIDERS[id].defaultModel;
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
        if (!this.model) return;
        this.model.value = profile.model;
        this.model.placeholder = AI_PROVIDERS[id].defaultModel;
        this.showModels();
        this.refresh.disabled = false;
        this.status.textContent = '';
    }

    showModels() {
        const id = this.draft.provider;
        const ids = this.catalogs[id] || [AI_PROVIDERS[id].defaultModel, this.draft.profiles[id].model];
        const options = [...new Set(ids)].map(model => new Option(model, model));
        this.models.replaceChildren(...options);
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
            this.showModels();
            this.status.textContent = `${models.length} models loaded.`;
        } catch (error) {
            if (this.request === request) this.status.textContent = error.message;
        } finally {
            if (this.request === request) this.refresh.disabled = false;
        }
    }
}
