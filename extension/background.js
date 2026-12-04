'use strict';

(function (root) {
    var DEFAULT_SETTINGS = {
        enabled: true,
        autoTranslateReviews: true,
        showOriginalToggle: true
    };

    var memoryCache = new Map();
    var inflightMap = new Map();
    var preferredProviderName = null;

    var REMOTE_DATA_BASE = 'https://raw.githubusercontent.com/Chen017/cheesefork-english/main/extension/data/';

    function hasHebrew(text) {
        return /[\u0590-\u05FF]/.test(text || '');
    }

    async function fetchWithTimeout(url, fetchFn, timeoutMs) {
        var ms = typeof timeoutMs === 'number' ? timeoutMs : 4500;
        var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var timerId;
        var raceTimerId;
        try {
            var fetchPromise = controller
                ? fetchFn(url, { signal: controller.signal })
                : fetchFn(url);
            var timeoutPromise = new Promise(function (_, reject) {
                raceTimerId = setTimeout(function () {
                    if (controller) {
                        controller.abort();
                    }
                    reject(new Error('Provider timeout after ' + ms + 'ms'));
                }, ms);
            });
            return await Promise.race([fetchPromise, timeoutPromise]);
        } finally {
            clearTimeout(timerId);
            clearTimeout(raceTimerId);
        }
    }

    /**
     * Provider 1: Google Translate gtx endpoint (free, no key).
     */
    async function translateViaGoogleGtx(text, fetchFn, timeoutMs) {
        var chunks = splitIntoChunks(text, 1800);
        var outChunks = [];
        for (var i = 0; i < chunks.length; i++) {
            var url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=iw&tl=en&dt=t&q=' +
                encodeURIComponent(chunks[i]);
            var resp = await fetchWithTimeout(url, fetchFn, timeoutMs);
            if (!resp.ok) {
                throw new Error('Google GTX HTTP ' + resp.status);
            }
            var data = await resp.json();
            if (!Array.isArray(data) || !Array.isArray(data[0])) {
                throw new Error('Google GTX unexpected payload');
            }
            var out = data[0].map(function (seg) {
                return Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : '';
            }).join('');
            if (!out.trim()) {
                throw new Error('Google GTX empty output');
            }
            outChunks.push(out.trim());
        }
        return outChunks.join('\n');
    }

    /**
     * Provider 2: Google Translate dict-chrome-ex endpoint (free, no key).
     */
    async function translateViaGoogleClients5(text, fetchFn, timeoutMs) {
        var chunks = splitIntoChunks(text, 1800);
        var outChunks = [];
        for (var i = 0; i < chunks.length; i++) {
            var url = 'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=he&tl=en&q=' +
                encodeURIComponent(chunks[i]);
            var resp = await fetchWithTimeout(url, fetchFn, timeoutMs);
            if (!resp.ok) {
                throw new Error('Google clients5 HTTP ' + resp.status);
            }
            var data = await resp.json();
            var out = '';
            if (Array.isArray(data) && data.length > 0) {
                if (typeof data[0] === 'string') {
                    out = data[0];
                } else if (Array.isArray(data[0]) && typeof data[0][0] === 'string') {
                    out = data[0][0];
                }
            }
            if (!out.trim()) {
                throw new Error('Google clients5 empty output');
            }
            outChunks.push(out.trim());
        }
        return outChunks.join('\n');
    }

    /**
     * Provider 3: MyMemory free translation endpoint (chunks <= 450 chars).
     */
    async function translateViaMyMemory(text, fetchFn, timeoutMs) {
        var chunks = splitIntoChunks(text, 450);
        var results = [];
        for (var i = 0; i < chunks.length; i++) {
            var url = 'https://api.mymemory.translated.net/get?langpair=he|en&q=' +
                encodeURIComponent(chunks[i]);
            var resp = await fetchWithTimeout(url, fetchFn, timeoutMs);
            if (!resp.ok) {
                throw new Error('MyMemory HTTP ' + resp.status);
            }
            var data = await resp.json();
            var translated = data && data.responseData && data.responseData.translatedText;
            if (!translated || /MYMEMORY WARNING/i.test(translated)) {
                throw new Error('MyMemory quota or empty response');
            }
            results.push(translated.trim());
        }
        return results.join('\n');
    }

    function splitIntoChunks(text, maxLen) {
        if (text.length <= maxLen) {
            return [text];
        }
        var chunks = [];
        var remaining = text;
        while (remaining.length > maxLen) {
            var cut = remaining.lastIndexOf('\n', maxLen);
            if (cut < maxLen * 0.4) {
                cut = remaining.lastIndexOf('. ', maxLen);
            }
            if (cut < maxLen * 0.4) {
                cut = remaining.lastIndexOf(' ', maxLen);
            }
            if (cut <= 0) {
                cut = maxLen;
            }
            chunks.push(remaining.slice(0, cut).trim());
            remaining = remaining.slice(cut).trim();
        }
        if (remaining) {
            chunks.push(remaining);
        }
        return chunks;
    }

    async function translateSingleWithFallback(text, fetchFn, timeoutMs) {
        var clean = (text || '').trim();
        if (!clean || !hasHebrew(clean)) {
            return { text: clean, provider: 'none' };
        }
        if (memoryCache.has(clean)) {
            return { text: memoryCache.get(clean), provider: 'cache' };
        }
        if (inflightMap.has(clean)) {
            return inflightMap.get(clean);
        }

        var promise = (async function () {
            var providers = [
                { name: 'google-gtx', fn: translateViaGoogleGtx },
                { name: 'google-clients5', fn: translateViaGoogleClients5 },
                { name: 'mymemory', fn: translateViaMyMemory }
            ];
            if (preferredProviderName) {
                providers.sort(function (a, b) {
                    if (a.name === preferredProviderName) {
                        return -1;
                    }
                    if (b.name === preferredProviderName) {
                        return 1;
                    }
                    return 0;
                });
            }

            for (var i = 0; i < providers.length; i++) {
                try {
                    var translated = await providers[i].fn(clean, fetchFn, timeoutMs);
                    memoryCache.set(clean, translated);
                    preferredProviderName = providers[i].name;
                    return { text: translated, provider: providers[i].name };
                } catch (err) {
                    // Continue to next free provider in fallback chain
                }
            }
            return { text: clean, provider: 'fallback-original' };
        })().finally(function () {
            inflightMap.delete(clean);
        });

        inflightMap.set(clean, promise);
        return promise;
    }

    async function translateBatch(texts, fetchFn, options) {
        var fn = fetchFn || globalThis.fetch.bind(globalThis);
        var timeoutMs = options && options.timeoutMs;
        var list = Array.isArray(texts) ? texts : [];
        var results = new Array(list.length);
        var providerUsed = 'none';

        // Process with concurrency limit of 3 to avoid triggering rate limits
        var concurrency = 3;
        var index = 0;

        async function worker() {
            while (index < list.length) {
                var current = index++;
                var res = await translateSingleWithFallback(list[current], fn, timeoutMs);
                results[current] = res.text;
                if (res.provider !== 'none' && res.provider !== 'cache') {
                    if (res.provider !== 'fallback-original' || providerUsed === 'none') {
                        providerUsed = res.provider;
                    }
                } else if (res.provider === 'cache' && providerUsed === 'none') {
                    providerUsed = 'cache';
                }
            }
        }

        var workers = [];
        for (var w = 0; w < Math.min(concurrency, Math.max(1, list.length)); w++) {
            workers.push(worker());
        }
        await Promise.all(workers);

        return { translations: results, provider: providerUsed };
    }

    async function getSettings() {
        if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
            return Object.assign({}, DEFAULT_SETTINGS);
        }
        return new Promise(function (resolve) {
            chrome.storage.local.get(DEFAULT_SETTINGS, function (items) {
                resolve(Object.assign({}, DEFAULT_SETTINGS, items || {}));
            });
        });
    }

    async function setSettings(patch) {
        var next = Object.assign(await getSettings(), patch || {});
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            await chrome.storage.local.set(next);
        }
        if (typeof chrome !== 'undefined' && chrome.declarativeNetRequest && chrome.declarativeNetRequest.updateEnabledRulesets) {
            try {
                await chrome.declarativeNetRequest.updateEnabledRulesets({
                    enableRulesetIds: next.enabled ? ['ltr_assets'] : [],
                    disableRulesetIds: next.enabled ? [] : ['ltr_assets']
                });
            } catch (err) {
                // Ignore if ruleset API unavailable
            }
        }
        return next;
    }

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onInstalled) {
        chrome.runtime.onInstalled.addListener(async function () {
            var settings = await getSettings();
            await setSettings(settings);
        });
    }

    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.addListener(function (message, _sender, sendResponse) {
            if (!message || !message.type) {
                return false;
            }

            if (message.type === 'TRANSLATE_BATCH') {
                translateBatch(message.texts || []).then(function (res) {
                    sendResponse({ ok: true, translations: res.translations, provider: res.provider });
                }).catch(function (err) {
                    sendResponse({ ok: false, error: String(err) });
                });
                return true;
            }

            if (message.type === 'GET_SETTINGS') {
                getSettings().then(function (settings) {
                    sendResponse({ ok: true, settings: settings });
                });
                return true;
            }

            if (message.type === 'SET_SETTINGS') {
                setSettings(message.settings || {}).then(function (settings) {
                    sendResponse({ ok: true, settings: settings });
                });
                return true;
            }

            if (message.type === 'FETCH_REMOTE_SEMESTER') {
                var semester = String(message.semester || '').replace(/[^0-9]/g, '');
                if (!semester) {
                    sendResponse({ ok: false, error: 'Invalid semester' });
                    return false;
                }
                fetch(REMOTE_DATA_BASE + 'courses_en_' + semester + '.json')
                    .then(function (r) {
                        if (!r.ok) {
                            throw new Error('HTTP ' + r.status);
                        }
                        return r.json();
                    })
                    .then(function (data) {
                        sendResponse({ ok: true, data: data });
                    })
                    .catch(function (err) {
                        sendResponse({ ok: false, error: String(err) });
                    });
                return true;
            }

            return false;
        });
    }

    var exported = {
        DEFAULT_SETTINGS: DEFAULT_SETTINGS,
        fetchWithTimeout: fetchWithTimeout,
        translateViaGoogleGtx: translateViaGoogleGtx,
        translateViaGoogleClients5: translateViaGoogleClients5,
        translateViaMyMemory: translateViaMyMemory,
        translateSingleWithFallback: translateSingleWithFallback,
        translateBatch: translateBatch,
        splitIntoChunks: splitIntoChunks,
        clearMemoryCache: function () {
            memoryCache.clear();
            preferredProviderName = null;
        }
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        root.CheeseForkBg = exported;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this);
