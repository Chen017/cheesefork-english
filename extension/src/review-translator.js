'use strict';

(function (root) {
    var HEBREW_RE = /[\u0590-\u05FF]/;
    var DB_NAME = 'cheesefork_en_v1';
    var STORE_NAME = 'translations';
    var dbPromise = null;
    var pendingRequests = {};
    var reqSeq = 1;

    function openDb() {
        if (dbPromise) {
            return dbPromise;
        }
        if (typeof indexedDB === 'undefined') {
            return Promise.resolve(null);
        }
        dbPromise = new Promise(function (resolve) {
            try {
                var req = indexedDB.open(DB_NAME, 1);
                req.onupgradeneeded = function () {
                    var db = req.result;
                    if (!db.objectStoreNames.contains(STORE_NAME)) {
                        db.createObjectStore(STORE_NAME);
                    }
                };
                req.onsuccess = function () {
                    resolve(req.result);
                };
                req.onerror = function () {
                    resolve(null);
                };
            } catch (e) {
                resolve(null);
            }
        });
        return dbPromise;
    }

    function hashString(str) {
        // Fast, deterministic FNV-1a 64-bit style hex key (no async crypto needed)
        var h1 = 0x811c9dc5;
        var h2 = 0x811c9dc5;
        for (var i = 0; i < str.length; i++) {
            var ch = str.charCodeAt(i);
            h1 ^= ch;
            h1 = Math.imul(h1, 0x01000193);
            h2 ^= ch >> 8;
            h2 = Math.imul(h2, 0x01000193);
        }
        return (h1 >>> 0).toString(16) + '_' + (h2 >>> 0).toString(16) + '_' + str.length;
    }

    async function cacheGetMany(keys) {
        var db = await openDb();
        var result = {};
        if (!db || !keys.length) {
            return result;
        }
        return new Promise(function (resolve) {
            try {
                var tx = db.transaction(STORE_NAME, 'readonly');
                var store = tx.objectStore(STORE_NAME);
                var remaining = keys.length;
                keys.forEach(function (k) {
                    var req = store.get(k);
                    req.onsuccess = function () {
                        if (typeof req.result === 'string') {
                            result[k] = req.result;
                        }
                        if (--remaining === 0) {
                            resolve(result);
                        }
                    };
                    req.onerror = function () {
                        if (--remaining === 0) {
                            resolve(result);
                        }
                    };
                });
            } catch (e) {
                resolve(result);
            }
        });
    }

    async function cacheSetMany(entries) {
        var db = await openDb();
        var keys = Object.keys(entries || {});
        if (!db || !keys.length) {
            return;
        }
        return new Promise(function (resolve) {
            try {
                var tx = db.transaction(STORE_NAME, 'readwrite');
                var store = tx.objectStore(STORE_NAME);
                keys.forEach(function (k) {
                    store.put(entries[k], k);
                });
                tx.oncomplete = function () { resolve(); };
                tx.onerror = function () { resolve(); };
            } catch (e) {
                resolve();
            }
        });
    }

    async function clearTranslationCache() {
        var db = await openDb();
        if (!db) {
            return;
        }
        return new Promise(function (resolve) {
            try {
                var tx = db.transaction(STORE_NAME, 'readwrite');
                tx.objectStore(STORE_NAME).clear();
                tx.oncomplete = function () { resolve(); };
                tx.onerror = function () { resolve(); };
            } catch (e) {
                resolve();
            }
        });
    }

    function requestBridgeTranslation(texts) {
        return new Promise(function (resolve) {
            if (!texts || !texts.length) {
                resolve({ ok: true, translations: [], provider: 'none' });
                return;
            }
            var requestId = 'tr_' + (reqSeq++) + '_' + Date.now();
            var timer = setTimeout(function () {
                if (pendingRequests[requestId]) {
                    delete pendingRequests[requestId];
                    resolve({ ok: false, translations: texts.slice(), provider: 'timeout' });
                }
            }, 25000);

            pendingRequests[requestId] = function (payload) {
                clearTimeout(timer);
                resolve(payload);
            };

            window.postMessage({
                source: 'cf-en-page',
                type: 'TRANSLATE_BATCH_REQ',
                requestId: requestId,
                texts: texts
            }, '*');
        });
    }

    if (typeof window !== 'undefined') {
        window.addEventListener('message', function (event) {
            if (event.source !== window || !event.data || event.data.source !== 'cf-en-bridge') {
                return;
            }
            if (event.data.type === 'TRANSLATE_BATCH_RES' && pendingRequests[event.data.requestId]) {
                var cb = pendingRequests[event.data.requestId];
                delete pendingRequests[event.data.requestId];
                cb(event.data);
            }
        });
    }

    async function translateStringsWithCache(strings) {
        var unique = [];
        var keyByText = {};
        strings.forEach(function (s) {
            var clean = (s || '').trim();
            if (!clean || !HEBREW_RE.test(clean)) {
                return;
            }
            if (!keyByText[clean]) {
                keyByText[clean] = hashString(clean);
                unique.push(clean);
            }
        });

        if (!unique.length) {
            return { map: {}, provider: 'none' };
        }

        var keys = unique.map(function (t) { return keyByText[t]; });
        var cached = await cacheGetMany(keys);

        var outMap = {};
        var missingTexts = [];
        unique.forEach(function (t) {
            var k = keyByText[t];
            if (cached[k]) {
                outMap[t] = cached[k];
            } else {
                missingTexts.push(t);
            }
        });

        var provider = 'cache';
        if (missingTexts.length > 0) {
            var res = await requestBridgeTranslation(missingTexts);
            provider = res.provider || 'free-api';
            var toStore = {};
            missingTexts.forEach(function (src, idx) {
                var tr = (res.translations && res.translations[idx]) || src;
                outMap[src] = tr;
                if (tr !== src) {
                    toStore[keyByText[src]] = tr;
                }
            });
            await cacheSetMany(toStore);
        }

        return { map: outMap, provider: provider };
    }

    function isAutoReviewsEnabled() {
        var el = document.documentElement;
        if (el && el.dataset && el.dataset.cfEnAutoReviews !== undefined) {
            return el.dataset.cfEnAutoReviews === '1';
        }
        try {
            return localStorage.getItem('cf_en_auto_reviews') !== '0';
        } catch (e) {
            return true;
        }
    }

    function isShowOriginalEnabled() {
        var el = document.documentElement;
        if (el && el.dataset && el.dataset.cfEnShowOriginal !== undefined) {
            return el.dataset.cfEnShowOriginal === '1';
        }
        try {
            return localStorage.getItem('cf_en_show_original') !== '0';
        } catch (e) {
            return true;
        }
    }

    /**
     * Translate all student review cards inside a #course-feedback container.
     */
    async function processFeedbackContainer(container) {
        if (!container || !isAutoReviewsEnabled()) {
            return;
        }
        var boxes = container.querySelectorAll('#course-feedback-carousel .timeline-box');
        if (!boxes.length) {
            return;
        }

        var boxesToProcess = [];
        var textsToTranslate = [];

        boxes.forEach(function (box) {
            if (box.dataset.cfEnProcessed === '1') {
                return;
            }
            box.dataset.cfEnProcessed = '1';

            var contentEl = box.querySelector('.box-content');
            var footerEl = box.querySelector('.box-footer');
            if (!contentEl) {
                return;
            }
            var origHtml = contentEl.innerHTML;
            // Collect non-empty Hebrew text nodes inside .box-content (skip template bold labels already translated)
            var segments = [];
            var walker = document.createTreeWalker(contentEl, NodeFilter.SHOW_TEXT, null);
            var n;
            while ((n = walker.nextNode())) {
                var val = n.nodeValue;
                if (val && HEBREW_RE.test(val)) {
                    segments.push(n);
                    textsToTranslate.push(val.trim());
                }
            }

            if (footerEl && HEBREW_RE.test(footerEl.textContent)) {
                textsToTranslate.push(footerEl.textContent.trim());
            }

            if (segments.length > 0 || (footerEl && HEBREW_RE.test(footerEl.textContent))) {
                boxesToProcess.push({
                    box: box,
                    contentEl: contentEl,
                    footerEl: footerEl,
                    origHtml: origHtml,
                    origFooter: footerEl ? footerEl.textContent : '',
                    segments: segments
                });
            }
        });

        if (!boxesToProcess.length) {
            return;
        }

        var translated = await translateStringsWithCache(textsToTranslate);
        var map = translated.map;

        boxesToProcess.forEach(function (item) {
            item.contentEl.classList.add('cf-en-review-managed');
            item.segments.forEach(function (textNode) {
                var key = textNode.nodeValue.trim();
                if (map[key]) {
                    textNode.nodeValue = textNode.nodeValue.replace(key, map[key]);
                }
            });
            var translatedHtml = item.contentEl.innerHTML;

            var translatedFooter = item.origFooter;
            if (item.footerEl) {
                var fKey = item.origFooter.trim();
                if (map[fKey]) {
                    translatedFooter = map[fKey];
                    item.footerEl.textContent = translatedFooter;
                }
            }

            if (isShowOriginalEnabled() && !item.contentEl.querySelector('.cf-en-review-bar')) {
                var bar = document.createElement('div');
                bar.className = 'cf-en-review-bar';

                var badge = document.createElement('span');
                badge.className = 'cf-en-review-badge';
                badge.textContent = 'Auto-translated';

                var toggleBtn = document.createElement('button');
                toggleBtn.type = 'button';
                toggleBtn.className = 'cf-en-review-toggle';
                toggleBtn.textContent = 'Show original';

                var showingOriginal = false;
                toggleBtn.addEventListener('click', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    showingOriginal = !showingOriginal;
                    // Detach bar before swapping HTML, then re-append
                    bar.remove();
                    if (showingOriginal) {
                        item.contentEl.innerHTML = item.origHtml;
                        item.contentEl.style.direction = 'rtl';
                        item.contentEl.style.textAlign = 'right';
                        if (item.footerEl) {
                            item.footerEl.textContent = item.origFooter;
                        }
                        toggleBtn.textContent = 'Show English';
                    } else {
                        item.contentEl.innerHTML = translatedHtml;
                        item.contentEl.style.direction = 'ltr';
                        item.contentEl.style.textAlign = 'left';
                        if (item.footerEl) {
                            item.footerEl.textContent = translatedFooter;
                        }
                        toggleBtn.textContent = 'Show original';
                    }
                    item.contentEl.appendChild(bar);
                });

                bar.appendChild(badge);
                bar.appendChild(toggleBtn);
                item.contentEl.appendChild(bar);
            }
        });
    }

    /**
     * Fallback: translate any residual uncached Hebrew text inside modals/info/histograms
     * (e.g. from future semesters or unlisted staff names).
     */
    async function translateResidualHebrewNodes(rootEl) {
        if (!rootEl) {
            return;
        }
        var walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
        var targets = [];
        var texts = [];
        var n;
        while ((n = walker.nextNode())) {
            var p = n.parentElement;
            if (!p || p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || p.tagName === 'TEXTAREA' || p.tagName === 'OPTION') {
                continue;
            }
            if (p.closest('.cf-en-review-managed, [data-cf-en-skip]')) {
                continue;
            }
            var v = (n.nodeValue || '').trim();
            if (v && HEBREW_RE.test(v)) {
                targets.push(n);
                texts.push(v);
            }
        }
        if (!targets.length) {
            return;
        }
        var res = await translateStringsWithCache(texts);
        targets.forEach(function (node) {
            var key = node.nodeValue.trim();
            if (res.map[key]) {
                node.nodeValue = node.nodeValue.replace(key, res.map[key]);
            }
        });
    }

    var exported = {
        hashString: hashString,
        translateStringsWithCache: translateStringsWithCache,
        processFeedbackContainer: processFeedbackContainer,
        translateResidualHebrewNodes: translateResidualHebrewNodes,
        clearTranslationCache: clearTranslationCache
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        root.CheeseForkReviewTranslator = exported;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this);
