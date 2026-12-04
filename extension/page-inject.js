'use strict';

(function () {
    var root = document.documentElement;
    if (!root) {
        return;
    }

    function isExtensionEnabled() {
        if (root.dataset && root.dataset.cfEnEnabled !== undefined) {
            return root.dataset.cfEnEnabled !== '0';
        }
        try {
            return localStorage.getItem('cf_en_enabled') !== '0';
        } catch (e) {
            return true;
        }
    }

    if (!isExtensionEnabled()) {
        return;
    }

    var I18n = window.CheeseForkI18n;
    var LocalizerMod = window.CheeseForkLocalizer;
    var ReviewTrans = window.CheeseForkReviewTranslator;
    var ScansLocalizer = window.CheeseForkScansLocalizer;
    var isScansSite = typeof location !== 'undefined' && location.hostname === 'scans.cheesefork.cf';
    if (!I18n || !LocalizerMod || !ReviewTrans) {
        return;
    }

    // 1. Force LTR & English immediately at document_start
    function enforceLtr() {
        if (root.lang !== 'en') {
            root.lang = 'en';
        }
        if (root.dir !== 'ltr') {
            root.dir = 'ltr';
        }
        if (!root.classList.contains('cf-en-active')) {
            root.classList.add('cf-en-active');
        }
    }
    enforceLtr();

    var htmlAttrObserver = new MutationObserver(function () {
        enforceLtr();
    });
    htmlAttrObserver.observe(root, { attributes: true, attributeFilter: ['dir', 'lang', 'class'] });

    var baseUrl = root.dataset.cfEnBase || '';
    var localizer = new LocalizerMod.CourseLocalizer({ baseUrl: baseUrl });
    localizer.initForSemester(null); // Load common_dict.json synchronously

    window.__cfEnLocalizer = localizer;

    var combinedExtraDict = {};
    function rebuildCombinedDict() {
        combinedExtraDict = Object.assign(
            {},
            localizer.commonDict.faculties || {},
            localizer.commonDict.frameworks || {},
            localizer.commonDict.lessonTypes || {},
            localizer.commonDict.buildings || {},
            localizer.commonDict.histogramStaffTitles || {},
            localizer.commonDict.staff || {}
        );
    }
    rebuildCombinedDict();

    // Helper: safely hook a global property via Object.defineProperty
    function hookGlobal(propName, onDefine) {
        var existing = window[propName];
        if (existing !== undefined) {
            existing = onDefine(existing) || existing;
        }
        var currentVal = existing;
        try {
            Object.defineProperty(window, propName, {
                configurable: true,
                enumerable: true,
                get: function () {
                    return currentVal;
                },
                set: function (val) {
                    currentVal = onDefine(val) || val;
                }
            });
        } catch (e) {
            // Fallback if property is non-configurable
        }
    }

    // 2. Intercept courses_from_rishum & currentSemester
    var semesterInitDone = false;
    function ensureSemesterDataLoaded() {
        var sem = window.currentSemester;
        if (sem && localizer.loadedSemester !== sem) {
            localizer.initForSemester(sem);
            if (!localizer.loadedSemester) {
                // Request remote semester data for future semesters not bundled locally
                requestRemoteSemester(sem);
            }
        }
        if (!semesterInitDone && sem) {
            semesterInitDone = true;
            var count = Object.keys(localizer.semesterCourses || {}).length;
            window.postMessage({
                source: 'cf-en-page',
                type: 'UPDATE_STATS',
                stats: { semester: sem, localizedCourses: count }
            }, '*');
        }
    }

    function requestRemoteSemester(sem) {
        var reqId = 'sem_' + Date.now();
        function onMsg(event) {
            if (event.source !== window || !event.data || event.data.source !== 'cf-en-bridge') {
                return;
            }
            if (event.data.type === 'FETCH_REMOTE_SEMESTER_RES' && event.data.requestId === reqId) {
                window.removeEventListener('message', onMsg);
                if (event.data.ok && event.data.data && event.data.data.courses) {
                    localizer.semesterCourses = event.data.data.courses;
                    localizer.loadedSemester = sem;
                }
            }
        }
        window.addEventListener('message', onMsg);
        window.postMessage({
            source: 'cf-en-page',
            type: 'FETCH_REMOTE_SEMESTER_REQ',
            requestId: reqId,
            semester: sem
        }, '*');
    }

    hookGlobal('courses_from_rishum', function (val) {
        ensureSemesterDataLoaded();
        return val;
    });

    // 3. Patch CourseManager.prototype safely even when top-level `function CourseManager`
    // replaces window.CourseManager via V8 CreateGlobalFunctionBinding.
    function patchPrototypeObj(proto) {
        if (!proto) {
            return;
        }

        if (typeof proto.getTitle === 'function' && !proto.getTitle.__cfEnMethod) {
            var origGetTitle = proto.getTitle;
            proto.getTitle = function (course) {
                ensureSemesterDataLoaded();
                var general = this.coursesHashmap && this.coursesHashmap[course] && this.coursesHashmap[course].general;
                if (general) {
                    return general['מספר מקצוע'] + ' - ' + localizer.getEnglishCourseName(course, general['שם מקצוע']);
                }
                return origGetTitle.call(this, course);
            };
            proto.getTitle.__cfEnMethod = true;
        }

        if (typeof proto.getDescription === 'function' && !proto.getDescription.__cfEnMethod) {
            proto.getDescription = function (course, options) {
                ensureSemesterDataLoaded();
                return localizer.buildEnglishDescription(this, course, options);
            };
            proto.getDescription.__cfEnMethod = true;
        }

        if (typeof proto.getLessonType === 'function' && !proto.getLessonType.__cfEnMethod) {
            var origGetLessonType = proto.getLessonType;
            proto.getLessonType = function (lesson) {
                var raw = origGetLessonType.call(this, lesson);
                return localizer.getEnglishLessonType(raw);
            };
            proto.getLessonType.__cfEnMethod = true;
        }

        if (typeof proto.getLessonTypeAndNumber === 'function' && !proto.getLessonTypeAndNumber.__cfEnMethod) {
            proto.getLessonTypeAndNumber = function (lesson) {
                if (lesson['סוג'] === 'sadna') {
                    return 'Workshop';
                }
                return localizer.getEnglishLessonType(lesson['סוג']) + ' ' + lesson['מס.'];
            };
            proto.getLessonTypeAndNumber.__cfEnMethod = true;
        }
    }

    function ensureCourseManagerPatched(maybeInstance) {
        if (typeof window.CourseManager === 'function' && window.CourseManager.prototype) {
            patchPrototypeObj(window.CourseManager.prototype);
        }
        if (maybeInstance && typeof maybeInstance === 'object') {
            patchPrototypeObj(Object.getPrototypeOf(maybeInstance));
        }
    }

    function wrapVarConstructor(globalName) {
        hookGlobal(globalName, function (Ctor) {
            if (typeof Ctor !== 'function' || Ctor.__cfEnCtorHooked) {
                return Ctor;
            }
            var Wrapped = function (arg0, options) {
                ensureCourseManagerPatched(options && options.courseManager);
                return Ctor.apply(this, arguments);
            };
            Wrapped.prototype = Ctor.prototype;
            Object.keys(Ctor).forEach(function (k) {
                Wrapped[k] = Ctor[k];
            });
            Wrapped.__cfEnCtorHooked = true;
            return Wrapped;
        });
    }

    ['ColorHash', 'CourseSelect', 'CourseButtonList', 'CourseExamInfo', 'CourseCalendar'].forEach(wrapVarConstructor);

    window.__cfEnDebug = function () {
        var proto = typeof window.CourseManager === 'function' ? window.CourseManager.prototype : null;
        return {
            enabled: isExtensionEnabled(),
            currentSemester: window.currentSemester || null,
            loadedSemester: localizer.loadedSemester || null,
            coursesCount: Object.keys(localizer.semesterCourses || {}).length,
            cmPatched: {
                getTitle: Boolean(proto && proto.getTitle && proto.getTitle.__cfEnMethod),
                getDescription: Boolean(proto && proto.getDescription && proto.getDescription.__cfEnMethod),
                getLessonType: Boolean(proto && proto.getLessonType && proto.getLessonType.__cfEnMethod),
                getLessonTypeAndNumber: Boolean(proto && proto.getLessonTypeAndNumber && proto.getLessonTypeAndNumber.__cfEnMethod)
            },
            commonDictStats: {
                faculties: Object.keys((localizer.commonDict && localizer.commonDict.faculties) || {}).length,
                staff: Object.keys((localizer.commonDict && localizer.commonDict.staff) || {}).length,
                courseNames: Object.keys((localizer.commonDict && localizer.commonDict.courseNames) || {}).length
            }
        };
    };

    // 4. Hook jQuery plugins & AJAX (Selectize, FullCalendar, $.get, $.getJSON)
    function wrapJQuery($) {
        if (!$ || !$.fn || $.__cfEnWrapped) {
            return $;
        }
        $.__cfEnWrapped = true;

        // Intercept $.get for prerequisite course name tooltips
        var origGet = $.get;
        $.get = function (url) {
            if (typeof url === 'string' && url.indexOf('technion-course-names/num/') !== -1) {
                var match = /\/num\/(\d+)/.exec(url);
                var cnum = match && match[1];
                var callback = typeof arguments[1] === 'function' ? arguments[1] : arguments[2];
                if (cnum && localizer.commonDict.courseNames && localizer.commonDict.courseNames[cnum]) {
                    var enName = localizer.commonDict.courseNames[cnum];
                    var dfd = $.Deferred();
                    setTimeout(function () {
                        if (typeof callback === 'function') {
                            callback(enName);
                        }
                        dfd.resolve(enName);
                    }, 0);
                    return dfd.promise();
                }
                if (typeof callback === 'function') {
                    var args = Array.prototype.slice.call(arguments);
                    var cbIdx = typeof args[1] === 'function' ? 1 : 2;
                    args[cbIdx] = function (hebName) {
                        if (I18n.hasHebrew(hebName)) {
                            ReviewTrans.translateStringsWithCache([hebName]).then(function (res) {
                                var tr = res.map[hebName.trim()] || hebName;
                                if (cnum) {
                                    localizer.commonDict.courseNames[cnum] = tr;
                                }
                                callback(tr);
                            });
                        } else {
                            callback(hebName);
                        }
                    };
                    return origGet.apply($, args);
                }
            }
            return origGet.apply($, arguments);
        };

        // Intercept $.getJSON for technion-histograms & scans.cheesefork.cf course names
        var origGetJSON = $.getJSON;
        $.getJSON = function (url) {
            var jqxhr = origGetJSON.apply($, arguments);
            if (typeof url === 'string' && url.indexOf('technion-histograms/') !== -1 && jqxhr && typeof jqxhr.then === 'function') {
                return jqxhr.then(function (data) {
                    if (data && typeof data === 'object') {
                        Object.keys(data).forEach(function (semKey) {
                            var entry = data[semKey];
                            if (entry && Array.isArray(entry.Staff)) {
                                entry.Staff.forEach(function (staffItem) {
                                    if (staffItem && staffItem.name && I18n.hasHebrew(staffItem.name)) {
                                        var en = localizer.getEnglishStaff(staffItem.name);
                                        if (en && !I18n.hasHebrew(en)) {
                                            staffItem.name = en;
                                        }
                                    }
                                });
                            }
                        });
                    }
                    return data;
                });
            }
            if (isScansSite && ScansLocalizer && typeof url === 'string' && url.indexOf('technion-course-names/names') !== -1 && jqxhr && typeof jqxhr.then === 'function') {
                return jqxhr.then(function (data) {
                    return ScansLocalizer.localizeCourseNamesPayload(data, localizer);
                });
            }
            return jqxhr;
        };

        // Watch for $.fn.selectize and $.fn.fullCalendar definitions
        function hookFnPlugin(pluginName, wrapperFactory) {
            var existingFn = $.fn[pluginName];
            if (existingFn) {
                $.fn[pluginName] = wrapperFactory(existingFn);
                return;
            }
            var currentFn;
            try {
                Object.defineProperty($.fn, pluginName, {
                    configurable: true,
                    enumerable: true,
                    get: function () {
                        return currentFn;
                    },
                    set: function (fn) {
                        currentFn = fn ? wrapperFactory(fn) : fn;
                    }
                });
            } catch (e) {
                // Ignore
            }
        }

        hookFnPlugin('selectize', function (origSelectize) {
            return function (config) {
                ensureCourseManagerPatched();
                var el = this && this[0];
                if (el && el.id === 'filter-faculty') {
                    this.find('option').each(function () {
                        var v = this.value;
                        this.textContent = localizer.getEnglishFaculty(v);
                    });
                } else if (el && el.id === 'filter-framework') {
                    this.find('option').each(function () {
                        var v = this.value;
                        this.textContent = localizer.getEnglishFramework(v);
                    });
                } else if (el && el.id === 'course-select' && config && Array.isArray(config.options)) {
                    ensureSemesterDataLoaded();
                    var mapOptions = function (opts) {
                        return opts.map(function (opt) {
                            if (!opt || opt.value === 'partial') {
                                return opt;
                            }
                            var hebText = opt.hebrewText || opt.text || '';
                            var hebTitle = hebText.replace(/^\d+\s*-\s*/, '');
                            var enTitle = localizer.getEnglishCourseName(opt.value, hebTitle);
                            return Object.assign({}, opt, {
                                hebrewText: hebText,
                                text: opt.value + ' - ' + enTitle
                            });
                        });
                    };

                    config.options = mapOptions(config.options);
                    config.searchField = ['text', 'oldCourseNumber', 'hebrewText'];

                    if (config.render && typeof config.render.option === 'function') {
                        var origRenderOption = config.render.option;
                        config.render.option = function (item) {
                            var dom = origRenderOption.apply(this, arguments);
                            if (item.value === 'partial') {
                                dom.textContent = 'Showing first 200 courses';
                                return dom;
                            }
                            // Replace the trailing Hebrew text node " - <Hebrew Name>" with English Name
                            var enName = localizer.getEnglishCourseName(item.value, '');
                            if (enName && dom && dom.childNodes) {
                                for (var k = dom.childNodes.length - 1; k >= 0; k--) {
                                    if (dom.childNodes[k].nodeType === 3) {
                                        dom.childNodes[k].nodeValue = ' - ' + enName;
                                        break;
                                    }
                                }
                            }
                            return dom;
                        };
                    }

                    var res = origSelectize.call(this, config);
                    var instance = this.data('selectize');
                    if (instance && typeof instance.addOption === 'function' && !instance.__cfEnWrapped) {
                        instance.__cfEnWrapped = true;
                        var origAddOption = instance.addOption;
                        instance.addOption = function (data) {
                            if (Array.isArray(data)) {
                                data = mapOptions(data);
                            } else if (data && data.value && data.value !== 'partial') {
                                data = mapOptions([data])[0];
                            }
                            return origAddOption.call(this, data);
                        };
                    }
                    return res;
                }
                return origSelectize.apply(this, arguments);
            };
        });

        hookFnPlugin('fullCalendar', function (origFC) {
            return function (methodOrOpts) {
                if (typeof methodOrOpts === 'object' && methodOrOpts !== null) {
                    methodOrOpts.isRTL = false;
                    methodOrOpts.firstDay = 0;
                    if (typeof methodOrOpts.eventAfterRender === 'function') {
                        var origAfterRender = methodOrOpts.eventAfterRender;
                        methodOrOpts.eventAfterRender = function (event, element) {
                            var res = origAfterRender.apply(this, arguments);
                            if (element && element[0]) {
                                I18n.translateSubtree(element[0], combinedExtraDict);
                            }
                            return res;
                        };
                    }
                } else if ((methodOrOpts === 'renderEvent' || methodOrOpts === 'updateEvent') && arguments[1]) {
                    localizeCalendarEvent(arguments[1]);
                } else if ((methodOrOpts === 'renderEvents' || methodOrOpts === 'updateEvents') && Array.isArray(arguments[1])) {
                    arguments[1].forEach(localizeCalendarEvent);
                }
                return origFC.apply(this, arguments);
            };
        });

        if (isScansSite && ScansLocalizer) {
            var refreshScansDom = function () {
                if (document.body) {
                    ScansLocalizer.localizeRenderedScansDom(document.body, localizer, I18n, ReviewTrans);
                }
            };
            ['DataTable', 'dataTable'].forEach(function (dtName) {
                hookFnPlugin(dtName, function (origDT) {
                    if (typeof origDT !== 'function') {
                        return origDT;
                    }
                    return new Proxy(origDT, {
                        apply: function (target, thisArg, args) {
                            var cfg = args && args[0];
                            if (cfg && typeof cfg === 'object' && !Array.isArray(cfg) && !cfg.nodeType) {
                                ScansLocalizer.patchDataTablesConfig(cfg, refreshScansDom);
                            }
                            return Reflect.apply(target, thisArg, args);
                        }
                    });
                });
            });
            hookFnPlugin('select2', function (origS2) {
                if (typeof origS2 !== 'function') {
                    return origS2;
                }
                return new Proxy(origS2, {
                    apply: function (target, thisArg, args) {
                        var res = Reflect.apply(target, thisArg, args);
                        setTimeout(refreshScansDom, 0);
                        if (thisArg && typeof thisArg.on === 'function' && !thisArg.data('cfEnS2Bound')) {
                            thisArg.data('cfEnS2Bound', true);
                            thisArg.on('select2:open change', function () {
                                setTimeout(refreshScansDom, 0);
                            });
                        }
                        return res;
                    }
                });
            });
        }

        return $;
    }

    function localizeCalendarEvent(ev) {
        if (!ev || ev.__cfEnLocalized || !ev.courseNumber || !ev.lessonData) {
            return;
        }
        ev.__cfEnLocalized = true;
        var fakeCm = {
            getGeneralInfo: function () {
                return { 'שם מקצוע': localizer.getEnglishCourseName(ev.courseNumber, '') };
            }
        };
        ev.title = localizer.formatLessonTitle(fakeCm, ev.courseNumber, ev.lessonData);
    }

    hookGlobal('jQuery', wrapJQuery);
    hookGlobal('$', wrapJQuery);

    if (isScansSite && ScansLocalizer) {
        if (typeof window.fetch === 'function' && !window.fetch.__cfEnWrapped) {
            var origFetch = window.fetch;
            window.fetch = function (input) {
                var url = typeof input === 'string' ? input : (input && input.url) || '';
                var promise = origFetch.apply(this, arguments);
                if (url.indexOf('technion-course-names/names') !== -1) {
                    return promise.then(function (resp) {
                        if (resp && typeof resp.json === 'function') {
                            var origJson = resp.json;
                            var wrappedJson = function () {
                                return origJson.call(resp).then(function (data) {
                                    return ScansLocalizer.localizeCourseNamesPayload(data, localizer);
                                });
                            };
                            try {
                                Object.defineProperty(resp, 'json', {
                                    configurable: true,
                                    writable: true,
                                    value: wrappedJson
                                });
                            } catch (e) {
                                resp.json = wrappedJson;
                            }
                        }
                        return resp;
                    });
                }
                return promise;
            };
            window.fetch.__cfEnWrapped = true;
        }

        hookGlobal('yadcf', function (yadcfObj) {
            if (!yadcfObj || yadcfObj.__cfEnWrapped || typeof yadcfObj.init !== 'function') {
                return yadcfObj;
            }
            yadcfObj.__cfEnWrapped = true;
            var origInit = yadcfObj.init;
            yadcfObj.init = function (table, columns) {
                ScansLocalizer.patchYadcfColumns(columns, I18n);
                var res = origInit.apply(this, arguments);
                setTimeout(function () {
                    if (document.body) {
                        ScansLocalizer.localizeRenderedScansDom(document.body, localizer, I18n, ReviewTrans);
                    }
                }, 0);
                return res;
            };
            return yadcfObj;
        });
    }

    // 5. Hook BootstrapDialog
    hookGlobal('BootstrapDialog', function (BD) {
        if (!BD || BD.__cfEnWrapped) {
            return BD;
        }
        BD.__cfEnWrapped = true;

        var origShow = BD.show;
        BD.show = function (opts) {
            if (opts && typeof opts === 'object') {
                if (typeof opts.title === 'string') {
                    opts.title = I18n.translatePhrase(opts.title);
                }
                if (typeof opts.message === 'string') {
                    opts.message = I18n.translateHtmlSnippet(opts.message);
                } else if (opts.message && opts.message[0]) {
                    I18n.translateSubtree(opts.message[0], combinedExtraDict);
                }
                if (Array.isArray(opts.buttons)) {
                    opts.buttons.forEach(function (btn) {
                        if (btn && typeof btn.label === 'string') {
                            btn.label = I18n.translatePhrase(btn.label);
                        }
                    });
                }

                var origOnShown = opts.onshown;
                opts.onshown = function (dialog) {
                    var res = origOnShown ? origOnShown.apply(this, arguments) : undefined;
                    try {
                        var modalEl = dialog && dialog.getModal && dialog.getModal()[0];
                        if (modalEl) {
                            translateDomRoot(modalEl);
                        }
                    } catch (e) {
                        // Ignore
                    }
                    return res;
                };
            }
            return origShow.apply(this, arguments);
        };

        return BD;
    });

    // 6. Hook introJs
    hookGlobal('introJs', function (fn) {
        if (typeof fn !== 'function' || fn.__cfEnWrapped) {
            return fn;
        }
        var wrapped = function () {
            var inst = fn.apply(this, arguments);
            if (inst && typeof inst.setOptions === 'function') {
                var origSetOptions = inst.setOptions;
                inst.setOptions = function (opts) {
                    if (opts && typeof opts === 'object') {
                        ['nextLabel', 'prevLabel', 'skipLabel', 'doneLabel'].forEach(function (k) {
                            if (typeof opts[k] === 'string') {
                                opts[k] = I18n.translatePhrase(opts[k]);
                            }
                        });
                    }
                    return origSetOptions.call(this, opts);
                };
            }
            return inst;
        };
        wrapped.__cfEnWrapped = true;
        return wrapped;
    });

    // 7. Hook ics.js for English calendar export
    hookGlobal('ics', function (origIcs) {
        if (typeof origIcs !== 'function' || origIcs.__cfEnWrapped) {
            return origIcs;
        }
        var wrapped = function () {
            var cal = origIcs.apply(this, arguments);
            if (cal && typeof cal.addEvent === 'function') {
                var origAddEvent = cal.addEvent;
                cal.addEvent = function (subject, description, location, begin, stop, rrule) {
                    var subEn = translateIcsSubject(subject);
                    var descEn = description ? localizer.getEnglishStaff(description).replace(/\n/g, ', ') : '';
                    var locEn = translateIcsLocation(location);
                    return origAddEvent.call(this, subEn, descEn, locEn, begin, stop, rrule);
                };
            }
            return cal;
        };
        wrapped.__cfEnWrapped = true;
        return wrapped;
    });

    function translateIcsSubject(subject) {
        if (!subject || !I18n.hasHebrew(subject)) {
            return subject;
        }
        var m = /^(מועד [אב])'?\s*-\s*(.+)$/.exec(subject);
        if (m) {
            var moedEn = m[1] === 'מועד א' ? 'Moed A' : 'Moed B';
            var courseEn = findCourseNameByHebrew(m[2]) || m[2];
            return moedEn + ' - ' + courseEn;
        }
        var parts = subject.split(' - ');
        if (parts.length >= 2) {
            var lt = localizer.getEnglishLessonType(parts[0]);
            var rest = parts.slice(1).join(' - ');
            var cEn = findCourseNameByHebrew(rest) || rest;
            return lt + ' - ' + cEn;
        }
        return I18n.translatePhrase(subject);
    }

    function translateIcsLocation(loc) {
        if (!loc || !I18n.hasHebrew(loc)) {
            return loc;
        }
        var buildings = localizer.commonDict.buildings || {};
        var keys = Object.keys(buildings).sort(function (a, b) { return b.length - a.length; });
        for (var i = 0; i < keys.length; i++) {
            if (loc.indexOf(keys[i]) === 0) {
                return buildings[keys[i]] + loc.slice(keys[i].length);
            }
        }
        return loc;
    }

    function findCourseNameByHebrew(hebName) {
        var list = window.courses_from_rishum;
        if (!Array.isArray(list)) {
            return null;
        }
        for (var i = 0; i < list.length; i++) {
            var g = list[i].general;
            if (g && g['שם מקצוע'] === hebName) {
                return localizer.getEnglishCourseName(g['מספר מקצוע'], hebName);
            }
        }
        return null;
    }

    // 8. DOM MutationObserver + SAP link rewriting + dynamic translation sweep
    function rewriteExternalLinks(container) {
        if (!container || !container.querySelectorAll) {
            return;
        }
        var links = container.querySelectorAll('a[href*="sap-language=HE"]');
        for (var i = 0; i < links.length; i++) {
            links[i].href = links[i].href
                .replace(/sap-language=HE/g, 'sap-language=EN')
                .replace(/sap-ui-language=HE/g, 'sap-ui-language=EN');
        }
    }

    function translateHistogramStaffNames(container) {
        if (!container || !container.querySelectorAll) {
            return;
        }
        var semSelectOptions = container.querySelectorAll('.histogram-semesters option');
        var staffCells = container.querySelectorAll('.histogram-staff-table tbody td:first-child');
        if (!semSelectOptions.length && !staffCells.length) {
            return;
        }

        var trailingHebRe = /([\u0590-\u05FF][\u0590-\u05FF'"\-\s]*)$/;
        var missingSet = new Set();

        function tryLocalStaff(hebName) {
            var en = localizer.getEnglishStaff(hebName);
            return en && !I18n.hasHebrew(en) ? en : null;
        }

        semSelectOptions.forEach(function (opt) {
            var m = trailingHebRe.exec(opt.textContent || '');
            if (m) {
                var heb = m[1].trim();
                var localEn = tryLocalStaff(heb);
                if (localEn) {
                    opt.textContent = opt.textContent.slice(0, m.index) + localEn;
                } else {
                    missingSet.add(heb);
                }
            }
        });

        staffCells.forEach(function (td) {
            var heb = (td.textContent || '').trim();
            if (heb && I18n.hasHebrew(heb)) {
                var localEn = tryLocalStaff(heb);
                if (localEn) {
                    td.textContent = localEn;
                } else {
                    missingSet.add(heb);
                }
            }
        });

        if (missingSet.size > 0) {
            var missing = Array.from(missingSet);
            ReviewTrans.translateStringsWithCache(missing).then(function (res) {
                var map = res.map || {};
                Object.keys(map).forEach(function (heb) {
                    if (map[heb] && map[heb] !== heb) {
                        localizer.dynamicCache['staff:' + heb] = map[heb];
                    }
                });
                semSelectOptions.forEach(function (opt) {
                    var m = trailingHebRe.exec(opt.textContent || '');
                    if (m) {
                        var heb = m[1].trim();
                        if (map[heb] && map[heb] !== heb) {
                            opt.textContent = opt.textContent.slice(0, m.index) + map[heb];
                        }
                    }
                });
                staffCells.forEach(function (td) {
                    var heb = (td.textContent || '').trim();
                    if (heb && map[heb] && map[heb] !== heb) {
                        td.textContent = map[heb];
                    }
                });
            });
        }
    }

    function translateDomRoot(node) {
        if (!node) {
            return;
        }
        I18n.translateSubtree(node, combinedExtraDict);
        rewriteExternalLinks(node);
        if (document.title && I18n.hasHebrew(document.title)) {
            document.title = I18n.translatePhrase(document.title);
        }

        if (node.nodeType === 1) {
            if (isScansSite && ScansLocalizer) {
                ScansLocalizer.localizeRenderedScansDom(node, localizer, I18n, ReviewTrans);
            }
            translateHistogramStaffNames(node);

            // Handle student feedback carousels
            if (node.id === 'course-feedback' || node.classList.contains('course-feedback') || node.querySelector('#course-feedback, .course-feedback')) {
                var fbContainer = node.id === 'course-feedback' ? node : (node.querySelector('#course-feedback') || node);
                ReviewTrans.processFeedbackContainer(fbContainer);
            }
            // Fallback translation for any residual Hebrew inside course info / histograms / diff dialog (never feedback)
            if (node.matches('.course-information, .inline-histograms, .modal-dialog, .course-metadata-diff-container') ||
                node.querySelector('.course-information, .inline-histograms, .histogram-staff-table')) {
                ReviewTrans.translateResidualHebrewNodes(node);
            }
        }
    }

    var scheduledNodes = new Set();
    var flushScheduled = false;

    function queueNode(node) {
        scheduledNodes.add(node);
        if (!flushScheduled) {
            flushScheduled = true;
            Promise.resolve().then(function () {
                flushScheduled = false;
                var list = Array.from(scheduledNodes);
                scheduledNodes.clear();
                list.forEach(function (n) {
                    if (n.isConnected || n === document.body) {
                        translateDomRoot(n);
                    }
                });
            });
        }
    }

    function startDomObserver() {
        if (!document.body) {
            return;
        }
        ensureCourseManagerPatched();
        translateDomRoot(document.body);
        if (document.title && I18n.hasHebrew(document.title)) {
            document.title = I18n.translatePhrase(document.title);
        }
        if (location.pathname.indexOf('share-histograms') !== -1 || location.pathname.indexOf('course-widget') !== -1) {
            ReviewTrans.translateResidualHebrewNodes(document.body);
        }

        // Add subtle English badge in footer
        var footerP = document.querySelector('footer p');
        if (footerP && !footerP.querySelector('.cf-en-footer-pill')) {
            var pill = document.createElement('span');
            pill.className = 'cf-en-footer-pill';
            pill.textContent = 'EN Mode';
            pill.title = 'Localized by CheeseFork English extension';
            footerP.appendChild(pill);
        }

        var observer = new MutationObserver(function (mutations) {
            for (var i = 0; i < mutations.length; i++) {
                var m = mutations[i];
                if (m.type === 'childList') {
                    for (var j = 0; j < m.addedNodes.length; j++) {
                        var added = m.addedNodes[j];
                        if (added.nodeType === 1) {
                            queueNode(added);
                        } else if (added.nodeType === 3 && added.parentElement) {
                            I18n.translateTextNode(added, combinedExtraDict);
                        }
                    }
                    // Also recheck feedback container if timeline items were inserted into carousel
                    if (m.target && m.target.nodeType === 1 && m.target.closest && m.target.closest('#course-feedback')) {
                        queueNode(m.target.closest('#course-feedback'));
                    }
                } else if (m.type === 'characterData' && m.target) {
                    I18n.translateTextNode(m.target, combinedExtraDict);
                } else if (m.type === 'attributes' && m.target && m.target.nodeType === 1) {
                    I18n.translateAttributes(m.target);
                }
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['title', 'data-original-title', 'placeholder']
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startDomObserver);
    } else {
        startDomObserver();
    }
})();
