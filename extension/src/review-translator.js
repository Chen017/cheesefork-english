'use strict';

(function (root) {
    var HEBREW_RE = /[\u0590-\u05FF]/;
    var DB_NAME = 'cheesefork_en_v1';
    var STORE_NAME = 'translations';
    var dbPromise = null;
    var pendingRequests = {};
    var reqSeq = 1;

    var FEEDBACK_TEMPLATE_LABELS = [
        ['שם המרצה:', 'Lecturer:'],
        ['חוות דעת - הרצאות:', 'Lectures Review:'],
        ['שם המתרגל/ת:', 'TA:'],
        ['חוות דעת - תרגולים:', 'Tutorials Review:'],
        ['שעורי הבית:', 'Homework:'],
        ['המבחן:', 'Exam:'],
        ['השורה התחתונה:', 'Bottom Line:']
    ];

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
            }, 30000);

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

    function isMostlyHebrew(text) {
        if (!text) {
            return false;
        }
        var hebMatches = text.match(/[\u0590-\u05FF]/g) || [];
        var latinMatches = text.match(/[A-Za-z]/g) || [];
        return hebMatches.length > 0 && hebMatches.length >= latinMatches.length;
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
            return { map: {}, provider: 'none', ok: true };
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
        var ok = true;
        if (missingTexts.length > 0) {
            var res = await requestBridgeTranslation(missingTexts);
            provider = res.provider || 'fallback-original';
            ok = Boolean(res.ok) && provider !== 'fallback-original' && provider !== 'timeout';
            var toStore = {};
            missingTexts.forEach(function (src, idx) {
                var tr = (res.translations && res.translations[idx]) || src;
                if (tr !== src && !isMostlyHebrew(tr)) {
                    outMap[src] = tr;
                    toStore[keyByText[src]] = tr;
                } else {
                    outMap[src] = src;
                    ok = false;
                }
            });
            await cacheSetMany(toStore);
        }

        return { map: outMap, provider: provider, ok: ok };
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

    function preReplaceFeedbackLabels(text) {
        var out = text;
        FEEDBACK_TEMPLATE_LABELS.forEach(function (pair) {
            if (out.indexOf(pair[0]) !== -1) {
                out = out.split(pair[0]).join(pair[1]);
            }
        });
        return out;
    }

    function extractReviewBodyText(contentEl) {
        var parts = [];
        var childNodes = contentEl.childNodes;
        for (var i = 0; i < childNodes.length; i++) {
            var node = childNodes[i];
            if (node.nodeType === 1) {
                if (node.classList.contains('course-ranks') || node.classList.contains('cf-en-review-bar')) {
                    break;
                }
                if (node.tagName === 'BR') {
                    parts.push('\n');
                } else {
                    parts.push(node.textContent || '');
                }
            } else if (node.nodeType === 3) {
                parts.push(node.nodeValue || '');
            }
        }
        return parts.join('').trim();
    }

    function renderReviewBodyNodes(contentEl, text, dir) {
        // Remove all nodes before .course-ranks / .cf-en-review-bar
        var anchor = contentEl.querySelector('.course-ranks, .cf-en-review-bar');
        var toRemove = [];
        for (var i = 0; i < contentEl.childNodes.length; i++) {
            var n = contentEl.childNodes[i];
            if (n === anchor) {
                break;
            }
            toRemove.push(n);
        }
        toRemove.forEach(function (n) { n.remove(); });

        var frag = document.createDocumentFragment();
        var lines = text.split('\n');
        lines.forEach(function (line, idx) {
            if (idx > 0) {
                frag.appendChild(document.createElement('br'));
            }
            frag.appendChild(document.createTextNode(line));
        });

        if (anchor) {
            contentEl.insertBefore(frag, anchor);
        } else {
            contentEl.appendChild(frag);
        }

        contentEl.style.direction = dir;
        contentEl.style.textAlign = dir === 'rtl' ? 'right' : 'left';
    }

    function getOrCreateReviewBar(contentEl) {
        var bar = contentEl.querySelector('.cf-en-review-bar');
        if (!bar) {
            bar = document.createElement('div');
            bar.className = 'cf-en-review-bar';
            contentEl.appendChild(bar);
        }
        return bar;
    }

    async function translateSingleReviewBox(box) {
        if (!box || !isAutoReviewsEnabled()) {
            return;
        }
        var state = box.dataset.cfEnState;
        if (state === 'loading' || state === 'done') {
            return;
        }

        var contentEl = box.querySelector('.box-content');
        var footerEl = box.querySelector('.box-footer');
        if (!contentEl) {
            return;
        }

        // Localize Hebrew date in footer immediately (0ms, zero network)
        if (footerEl && root.CheeseForkI18n && typeof root.CheeseForkI18n.translateHebrewDates === 'function') {
            var footerNext = root.CheeseForkI18n.translateHebrewDates(footerEl.textContent);
            if (footerNext !== footerEl.textContent) {
                footerEl.textContent = footerNext;
            }
        }

        contentEl.classList.add('cf-en-review-managed');
        var origBodyText = box.dataset.cfEnOrigText !== undefined
            ? box.dataset.cfEnOrigText
            : extractReviewBodyText(contentEl);
        box.dataset.cfEnOrigText = origBodyText;

        if (!origBodyText || !HEBREW_RE.test(origBodyText)) {
            box.dataset.cfEnState = 'done';
            return;
        }

        box.dataset.cfEnState = 'loading';
        var bar = getOrCreateReviewBar(contentEl);
        bar.innerHTML = '';
        var loadingBadge = document.createElement('span');
        loadingBadge.className = 'cf-en-review-badge cf-en-review-loading';
        loadingBadge.textContent = 'Translating review...';
        bar.appendChild(loadingBadge);

        var preparedText = preReplaceFeedbackLabels(origBodyText);
        var res = await translateStringsWithCache([preparedText]);
        var translatedBody = res.map[preparedText];

        var succeeded = Boolean(
            res.ok &&
            translatedBody &&
            translatedBody !== preparedText &&
            !isMostlyHebrew(translatedBody)
        );

        if (!succeeded) {
            box.dataset.cfEnState = 'error';
            bar.innerHTML = '';
            var errBadge = document.createElement('span');
            errBadge.className = 'cf-en-review-badge cf-en-review-error';
            errBadge.textContent = 'Translation unavailable';

            var retryBtn = document.createElement('button');
            retryBtn.type = 'button';
            retryBtn.className = 'cf-en-review-toggle cf-en-review-retry';
            retryBtn.textContent = 'Retry';
            retryBtn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                box.dataset.cfEnState = '';
                translateSingleReviewBox(box);
            });

            bar.appendChild(errBadge);
            bar.appendChild(retryBtn);
            return;
        }

        box.dataset.cfEnState = 'done';
        renderReviewBodyNodes(contentEl, translatedBody, 'ltr');

        bar.innerHTML = '';
        if (isShowOriginalEnabled()) {
            var okBadge = document.createElement('span');
            okBadge.className = 'cf-en-review-badge';
            okBadge.textContent = 'Auto-translated';

            var toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.className = 'cf-en-review-toggle';
            toggleBtn.textContent = 'Show original';

            var showingOriginal = false;
            toggleBtn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                showingOriginal = !showingOriginal;
                if (showingOriginal) {
                    renderReviewBodyNodes(contentEl, origBodyText, 'rtl');
                    toggleBtn.textContent = 'Show English';
                } else {
                    renderReviewBodyNodes(contentEl, translatedBody, 'ltr');
                    toggleBtn.textContent = 'Show original';
                }
            });

            bar.appendChild(okBadge);
            bar.appendChild(toggleBtn);
        } else {
            bar.remove();
        }
    }

    /**
     * Lazy per-active-slide translation inside #course-feedback-carousel,
     * with adjacent-slide background prefetching.
     */
    async function processFeedbackContainer(container) {
        if (!container || !isAutoReviewsEnabled()) {
            return;
        }
        var carousel = container.querySelector('#course-feedback-carousel') ||
            (container.id === 'course-feedback-carousel' ? container : null);
        if (!carousel) {
            var singleBox = container.querySelector('.timeline-box');
            if (singleBox) {
                await translateSingleReviewBox(singleBox);
            }
            return;
        }

        function translateVisibleAndPrefetchNext() {
            var items = Array.prototype.slice.call(carousel.querySelectorAll('.carousel-item'));
            if (!items.length) {
                return;
            }
            var activeIdx = items.findIndex(function (el) { return el.classList.contains('active'); });
            if (activeIdx === -1) {
                activeIdx = 0;
            }
            var activeBox = items[activeIdx].querySelector('.timeline-box');
            if (activeBox) {
                translateSingleReviewBox(activeBox).then(function () {
                    // Prefetch only the next slide gently in the background
                    if (items.length > 1) {
                        var nextIdx = (activeIdx + 1) % items.length;
                        var nextBox = items[nextIdx].querySelector('.timeline-box');
                        if (nextBox && !nextBox.dataset.cfEnState) {
                            translateSingleReviewBox(nextBox);
                        }
                    }
                });
            }
        }

        if (!carousel.dataset.cfEnCarouselBound) {
            carousel.dataset.cfEnCarouselBound = '1';

            // Watch class changes on .carousel-item (works reliably across MAIN/Bootstrap events)
            var slideObserver = new MutationObserver(function () {
                translateVisibleAndPrefetchNext();
            });
            slideObserver.observe(carousel, {
                subtree: true,
                attributes: true,
                attributeFilter: ['class']
            });

            if (typeof window.jQuery === 'function') {
                window.jQuery(carousel).on('slid.bs.carousel slide.bs.carousel', function () {
                    setTimeout(translateVisibleAndPrefetchNext, 0);
                });
            }
        }

        translateVisibleAndPrefetchNext();
    }

    /**
     * Fallback: translate residual uncached Hebrew text outside student feedback containers.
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
            if (p.closest('#course-feedback, .course-feedback, .cf-en-review-managed, [data-cf-en-skip]')) {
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
            if (res.map[key] && res.map[key] !== key) {
                node.nodeValue = node.nodeValue.replace(key, res.map[key]);
            }
        });
    }

    var exported = {
        hashString: hashString,
        isMostlyHebrew: isMostlyHebrew,
        preReplaceFeedbackLabels: preReplaceFeedbackLabels,
        translateStringsWithCache: translateStringsWithCache,
        processFeedbackContainer: processFeedbackContainer,
        translateSingleReviewBox: translateSingleReviewBox,
        translateResidualHebrewNodes: translateResidualHebrewNodes,
        clearTranslationCache: clearTranslationCache
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        root.CheeseForkReviewTranslator = exported;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this);
