'use strict';

(function (root) {
    var HEBREW_RE = /[\u0590-\u05FF]/;

    function toEightDigitCandidate(courseId) {
        if (/^\d{6}$/.test(courseId)) {
            if (/^9730\d\d$/.test(courseId)) {
                return '970300' + courseId.slice(4);
            }
            return '0' + courseId.slice(0, 3) + '0' + courseId.slice(3);
        }
        return courseId;
    }

    function localizeCourseNamesPayload(data, localizer) {
        if (!data || typeof data !== 'object' || !localizer || !localizer.commonDict) {
            return data;
        }
        var courseNames = localizer.commonDict.courseNames || {};
        Object.keys(data).forEach(function (cid) {
            var en = courseNames[cid] || courseNames[toEightDigitCandidate(cid)];
            if (en && !HEBREW_RE.test(en)) {
                data[cid] = en;
            }
        });
        return data;
    }

    function patchDataTablesConfig(config, onAfterDraw) {
        if (!config || typeof config !== 'object') {
            return config;
        }
        config.language = Object.assign({}, config.language || {}, {
            processing: 'Processing...',
            lengthMenu: 'Show _MENU_ entries',
            zeroRecords: 'No matching records found',
            emptyTable: 'No matching records found',
            info: 'Showing _START_ to _END_ of _TOTAL_ entries',
            infoEmpty: 'Showing 0 to 0 of 0 entries',
            infoFiltered: '(filtered from _MAX_ total entries)',
            search: 'Search:',
            paginate: {
                first: 'First',
                previous: 'Previous',
                next: 'Next',
                last: 'Last'
            }
        });

        var origDrawCallback = config.drawCallback;
        config.drawCallback = function () {
            var res = origDrawCallback ? origDrawCallback.apply(this, arguments) : undefined;
            if (typeof onAfterDraw === 'function') {
                setTimeout(onAfterDraw, 0);
            }
            return res;
        };
        return config;
    }

    function patchYadcfColumns(columns, I18n) {
        if (!Array.isArray(columns)) {
            return columns;
        }
        columns.forEach(function (col) {
            if (col && typeof col.filter_default_label === 'string' && I18n) {
                col.filter_default_label = I18n.translatePhrase(col.filter_default_label);
            }
        });
        return columns;
    }

    function translateSelectOptionsPreserveValue(selectEl, translatorFn) {
        if (!selectEl || !selectEl.options) {
            return;
        }
        for (var i = 0; i < selectEl.options.length; i++) {
            var opt = selectEl.options[i];
            if (!opt.hasAttribute('value')) {
                opt.setAttribute('value', opt.textContent);
            }
            var orig = opt.textContent;
            if (orig && HEBREW_RE.test(orig)) {
                var next = translatorFn(orig);
                if (next && next !== orig) {
                    opt.textContent = next;
                }
            }
        }
    }

    function localizeRenderedScansDom(container, localizer, I18n, ReviewTrans) {
        if (!container || !I18n) {
            return;
        }

        function translateValueText(str) {
            if (!str || !HEBREW_RE.test(str)) {
                return str;
            }
            var phrase = I18n.translatePhrase(str);
            if (phrase !== str) {
                return phrase;
            }
            if (localizer) {
                var staff = localizer.getEnglishStaff(str.trim());
                if (staff && staff !== str.trim() && !HEBREW_RE.test(staff)) {
                    return str.replace(str.trim(), staff);
                }
            }
            return str;
        }

        // 1. Preserve option values on #update-details-form-container & yadcf selects before translating labels
        if (container.querySelectorAll) {
            var selects = container.querySelectorAll('#detail-semester, #detail-term, .yadcf-filter, select[id^="yadcf-filter"]');
            for (var s = 0; s < selects.length; s++) {
                translateSelectOptionsPreserveValue(selects[s], translateValueText);
            }

            // 2. Select2 rendered labels & open dropdown items
            var s2Nodes = container.querySelectorAll('.select2-selection__rendered, .select2-results__option');
            for (var j = 0; j < s2Nodes.length; j++) {
                var el = s2Nodes[j];
                // Keep clear "x" span intact when translating selection__rendered
                for (var k = 0; k < el.childNodes.length; k++) {
                    var ch = el.childNodes[k];
                    if (ch.nodeType === 3 && HEBREW_RE.test(ch.nodeValue)) {
                        var next = translateValueText(ch.nodeValue);
                        if (next !== ch.nodeValue) {
                            ch.nodeValue = next;
                        }
                    }
                }
            }

            // 3. DataTables cells (#scans-table tbody td) & missing strings for cached batch translation
            var missingMap = new Map(); // trimmedHebrew -> Array<function(enText)>

            function registerMissing(hebText, applyFn) {
                var key = (hebText || '').trim();
                if (!key || !HEBREW_RE.test(key)) {
                    return;
                }
                // Check dynamicCache first
                if (localizer && localizer.dynamicCache[key]) {
                    applyFn(localizer.dynamicCache[key]);
                    return;
                }
                if (!missingMap.has(key)) {
                    missingMap.set(key, []);
                }
                missingMap.get(key).push(applyFn);
            }

            // Check #main-title / document.title for older courses not in commonDict
            var mainTitleEl = document.getElementById('main-title');
            if (mainTitleEl && HEBREW_RE.test(mainTitleEl.textContent)) {
                var titleMatch = /^(\d{6,8})\s*-\s*(.+?)\s*-\s*(?:מאגר סריקות|Exam Scans Archive)$/.exec(mainTitleEl.textContent.trim());
                if (titleMatch) {
                    var cid = titleMatch[1];
                    var hebTitle = titleMatch[2].trim();
                    var cachedCourse = localizer && localizer.getEnglishCourseName(cid, '');
                    if (cachedCourse && !HEBREW_RE.test(cachedCourse)) {
                        var fullTitle = cid + ' - ' + cachedCourse + ' - Exam Scans Archive';
                        mainTitleEl.textContent = fullTitle;
                        document.title = fullTitle;
                    } else if (HEBREW_RE.test(hebTitle)) {
                        registerMissing(hebTitle, function (enName) {
                            var full = cid + ' - ' + enName + ' - Exam Scans Archive';
                            if (localizer && localizer.commonDict && localizer.commonDict.courseNames) {
                                localizer.commonDict.courseNames[cid] = enName;
                            }
                            mainTitleEl.textContent = full;
                            document.title = full;
                        });
                    }
                }
            }

            var cells = container.querySelectorAll('#scans-table tbody td');
            for (var c = 0; c < cells.length; c++) {
                var td = cells[c];
                if (td.dataset.cfEnScansChecked === '1') {
                    continue;
                }
                td.dataset.cfEnScansChecked = '1';

                var walker = document.createTreeWalker(td, NodeFilter.SHOW_TEXT, null);
                var textNodes = [];
                var tn;
                while ((tn = walker.nextNode())) {
                    if (tn.nodeValue && HEBREW_RE.test(tn.nodeValue)) {
                        textNodes.push(tn);
                    }
                }
                textNodes.forEach(function (textNode) {
                    var orig = textNode.nodeValue;
                    var next = translateValueText(orig);
                    if (next !== orig) {
                        textNode.nodeValue = next;
                        return;
                    }
                    // Queue uncached staff names & scan comments for fast cached batch translation
                    registerMissing(orig, function (translated) {
                        textNode.nodeValue = textNode.nodeValue.replace(orig.trim(), translated);
                    });
                });
            }

            // Also translate any remaining Hebrew in Select2 dropdowns / yadcf labels / virtual-select items
            var extraDropdowns = container.querySelectorAll('.select2-results__option, .select2-selection__rendered');
            for (var d = 0; d < extraDropdowns.length; d++) {
                var optEl = extraDropdowns[d];
                for (var n = 0; n < optEl.childNodes.length; n++) {
                    var child = optEl.childNodes[n];
                    if (child.nodeType === 3 && HEBREW_RE.test(child.nodeValue)) {
                        (function (nodeRef, rawVal) {
                            registerMissing(rawVal, function (tr) {
                                nodeRef.nodeValue = nodeRef.nodeValue.replace(rawVal.trim(), tr);
                            });
                        })(child, child.nodeValue);
                    }
                }
            }

            if (missingMap.size > 0 && ReviewTrans && typeof ReviewTrans.translateStringsWithCache === 'function') {
                var keys = Array.from(missingMap.keys());
                ReviewTrans.translateStringsWithCache(keys).then(function (res) {
                    var map = (res && res.map) || {};
                    keys.forEach(function (k) {
                        var tr = map[k];
                        if (tr && tr !== k) {
                            if (localizer) {
                                localizer.dynamicCache[k] = tr;
                            }
                            var callbacks = missingMap.get(k) || [];
                            callbacks.forEach(function (cb) { cb(tr); });
                        }
                    });
                });
            }
        }
    }

    var exported = {
        localizeCourseNamesPayload: localizeCourseNamesPayload,
        patchDataTablesConfig: patchDataTablesConfig,
        patchYadcfColumns: patchYadcfColumns,
        translateSelectOptionsPreserveValue: translateSelectOptionsPreserveValue,
        localizeRenderedScansDom: localizeRenderedScansDom
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        root.CheeseForkScansLocalizer = exported;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this);
