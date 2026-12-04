'use strict';

(function () {
    var root = document.documentElement;
    if (root) {
        root.dataset.cfEnBase = chrome.runtime.getURL('');
        root.dataset.cfEnBridgeReady = '1';
    }

    // Sync initial settings from chrome.storage.local -> localStorage + dataset for synchronous document_start checks
    chrome.storage.local.get(
        { enabled: true, autoTranslateReviews: true, showOriginalToggle: true },
        function (settings) {
            applySettingsToPage(settings);
        }
    );

    chrome.storage.onChanged.addListener(function (changes, area) {
        if (area !== 'local') {
            return;
        }
        chrome.storage.local.get(
            { enabled: true, autoTranslateReviews: true, showOriginalToggle: true },
            function (settings) {
                applySettingsToPage(settings);
            }
        );
    });

    function applySettingsToPage(settings) {
        try {
            localStorage.setItem('cf_en_enabled', settings.enabled ? '1' : '0');
            localStorage.setItem('cf_en_auto_reviews', settings.autoTranslateReviews ? '1' : '0');
            localStorage.setItem('cf_en_show_original', settings.showOriginalToggle ? '1' : '0');
        } catch (e) {
            // Ignore storage errors
        }
        if (document.documentElement) {
            document.documentElement.dataset.cfEnEnabled = settings.enabled ? '1' : '0';
            document.documentElement.dataset.cfEnAutoReviews = settings.autoTranslateReviews ? '1' : '0';
            document.documentElement.dataset.cfEnShowOriginal = settings.showOriginalToggle ? '1' : '0';
        }
        window.postMessage({ source: 'cf-en-bridge', type: 'SETTINGS_UPDATED', settings: settings }, '*');
    }

    // Bridge messages between MAIN world (page-inject.js / review-translator.js) and background service worker
    window.addEventListener('message', function (event) {
        if (event.source !== window || !event.data || event.data.source !== 'cf-en-page') {
            return;
        }

        var msg = event.data;
        if (msg.type === 'TRANSLATE_BATCH_REQ') {
            chrome.runtime.sendMessage(
                { type: 'TRANSLATE_BATCH', texts: msg.texts || [] },
                function (response) {
                    window.postMessage({
                        source: 'cf-en-bridge',
                        type: 'TRANSLATE_BATCH_RES',
                        requestId: msg.requestId,
                        ok: Boolean(response && response.ok),
                        translations: (response && response.translations) || [],
                        provider: (response && response.provider) || 'none'
                    }, '*');
                }
            );
        } else if (msg.type === 'FETCH_REMOTE_SEMESTER_REQ') {
            chrome.runtime.sendMessage(
                { type: 'FETCH_REMOTE_SEMESTER', semester: msg.semester },
                function (response) {
                    window.postMessage({
                        source: 'cf-en-bridge',
                        type: 'FETCH_REMOTE_SEMESTER_RES',
                        requestId: msg.requestId,
                        ok: Boolean(response && response.ok),
                        data: response && response.data
                    }, '*');
                }
            );
        } else if (msg.type === 'UPDATE_STATS') {
            try {
                chrome.storage.local.set({ lastStats: msg.stats });
            } catch (e) {
                // Ignore
            }
        }
    });
})();
