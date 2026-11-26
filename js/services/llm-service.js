// All AI-backed programs share this service and the active provider profile.
const AI_PROVIDERS = {
    gemini: {
        name: 'Google Gemini',
        base: 'https://generativelanguage.googleapis.com/v1beta',
        defaultModel: 'gemini-3.5-flash-lite'
    },
    openrouter: {
        name: 'OpenRouter',
        base: 'https://openrouter.ai/api/v1',
        defaultModel: 'openrouter/free'
    },
    nanogpt: {
        name: 'NanoGPT',
        base: 'https://api.nano-gpt.com/api/v1',
        defaultModel: 'auto-model'
    }
};

class LLMService {
    constructor() {
        let saved;
        try {
            saved = JSON.parse(localStorage.getItem('snakesia-messenger-settings'));
        } catch (error) {
            console.warn('Could not read saved AI settings.');
        }
        this.applySettings(saved || {});
    }

    // Read both the original flat Gemini settings and per-provider profiles.
    static readProfiles(settings) {
        const saved = settings.ai;
        const provider = Object.hasOwn(AI_PROVIDERS, saved?.provider) ? saved.provider : 'gemini';
        const profiles = {};
        for (const [id, config] of Object.entries(AI_PROVIDERS)) {
            const legacy = id === 'gemini' && !saved ? settings : {};
            const profile = saved?.profiles?.[id];
            let model = profile?.model || legacy.selectedModel || config.defaultModel;
            if (id === 'gemini' && !profile && /^(gemini-pro(?:-vision)?|gemini-(?:1\.5|2\.0)-.*|gemini-2\.5-flash(?:-lite)?)$/.test(model)) {
                model = config.defaultModel;
            } else if (id === 'gemini' && !profile && model === 'gemini-2.5-pro') {
                model = 'gemini-3.8-flash';
            }
            profiles[id] = { apiKey: (profile?.apiKey ?? legacy.apiKey ?? '').trim(), model };
        }
        return { provider, profiles };
    }

    applySettings(settings) {
        const { provider, profiles } = LLMService.readProfiles(settings);
        this.provider = provider;
        this.profile = profiles[provider];
        this.enabled = settings.llm?.enabled !== false;
    }

    isAvailable() {
        return this.enabled && !!this.profile.apiKey;
    }

    getModel() {
        return this.profile.model;
    }

    static headers(provider, key) {
        return provider === 'gemini' ? { 'x-goog-api-key': key } : { Authorization: `Bearer ${key}` };
    }

    static async listModels(provider, key) {
        const gemini = provider === 'gemini';
        if (gemini && !key) throw new Error('Enter your Gemini API key first.');
        const base = AI_PROVIDERS[provider].base;
        const ids = new Set();
        let pageToken;
        do {
            const url = new URL(base + '/models');
            if (gemini) url.searchParams.set('pageSize', '1000');
            if (pageToken) url.searchParams.set('pageToken', pageToken);
            const response = await fetch(url, { headers: key ? this.headers(provider, key) : {} });
            if (!response.ok) throw new Error(`Model list unavailable (HTTP ${response.status}).`);
            const data = await response.json();
            const models = gemini ? data.models : data.data;
            for (const model of models || []) {
                if (gemini && (!model.supportedGenerationMethods?.includes('generateContent') ||
                    !model.name?.startsWith('models/gemini-') || /image|audio|tts|robotics|computer-use|transcrib/i.test(model.name))) continue;
                if (model.architecture?.output_modalities && !model.architecture.output_modalities.includes('text')) continue;
                const id = gemini ? model.name.slice(7) : model.id;
                if (typeof id === 'string' && id) ids.add(id);
            }
            pageToken = gemini && data.nextPageToken;
        } while (pageToken);
        if (!ids.size) throw new Error('The provider returned no text models.');
        return [...ids].sort();
    }

    async generateContent(prompt, options = {}) {
        if (!this.isAvailable()) return null;
        const provider = this.provider;
        const { apiKey, model } = this.profile;
        const { maxTokens = 150, temperature = 0.8, topP = 0.9, topK, safetySettings } = options;
        const gemini = provider === 'gemini';
        const path = gemini ? `/models/${encodeURIComponent(model)}:generateContent` : '/chat/completions';
        const body = gemini ? {
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: maxTokens },
            safetySettings
        } : {
            model, messages: [{ role: 'user', content: prompt }],
            max_tokens: maxTokens
        };

        // Newer Gemini and some routed models reject sampling overrides.
        if (gemini && /^gemini-(?:[12]\.|3(?:\.1)?-)/.test(model)) {
            Object.assign(body.generationConfig, { temperature, topP, topK });
        }

        try {
            const response = await fetch(AI_PROVIDERS[provider].base + path, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...LLMService.headers(provider, apiKey) },
                body: JSON.stringify(body)
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            const reply = gemini
                ? data.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text || '').join('')
                : data.choices?.[0]?.message?.content;
            return typeof reply === 'string' && reply.trim() ? reply.trim() : null;
        } catch (error) {
            console.warn(`AI request to ${AI_PROVIDERS[provider].name} failed:`, error.message);
            return null;
        }
    }

    // ===== HELPERS =====

    /**
     * Truncate a response to a max character length, cutting at sentence boundaries.
     * @param {string} text - Raw response text
     * @param {number} [maxLength=300] - Max characters
     * @returns {string} Truncated text
     */
    truncateResponse(text, maxLength = 300) {
        let processed = text.trim();
        if (processed.length <= maxLength) return processed;

        const sentences = processed.match(/[^.!?]*[.!?]+/g) || [];
        let truncated = '';
        for (const sentence of sentences) {
            if ((truncated + sentence).length <= maxLength - 50) {
                truncated += sentence;
            } else {
                break;
            }
        }

        return truncated.length > 50 ? truncated.trim() : processed.substring(0, maxLength).trim() + '...';
    }

    /** Get current Snakesia time string */
    getSnakesiaTime() {
        const now = new Date();
        const snakesiaTime = new Date(now.getTime() + (2 * 60 + 1) * 60 * 1000);
        return snakesiaTime.toLocaleString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            timeZoneName: 'short'
        }) + ' (Snakesia Time)';
    }
}

// Create global instance
window.elxaLLM = new LLMService();
