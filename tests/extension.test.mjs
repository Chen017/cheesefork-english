import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');

function loadExtensionScript(relPath, extraGlobals = {}) {
    const code = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    const sandbox = {
        console,
        setTimeout,
        clearTimeout,
        fetch: globalThis.fetch,
        AbortController: globalThis.AbortController,
        URL,
        TextEncoder,
        TextDecoder,
        Map,
        Set,
        Promise,
        Math,
        Date,
        RegExp,
        Array,
        Object,
        String,
        Number,
        Boolean,
        Error,
        encodeURIComponent,
        decodeURIComponent,
        addEventListener: () => {},
        removeEventListener: () => {},
        postMessage: () => {},
        ...extraGlobals
    };
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    vm.runInNewContext(code, sandbox, { filename: relPath });
    return sandbox;
}

const i18nCtx = loadExtensionScript('extension/src/i18n-ui.js');
const I18n = i18nCtx.CheeseForkI18n;

const bgCtx = loadExtensionScript('extension/background.js');
const Bg = bgCtx.CheeseForkBg;

const scansCtx = loadExtensionScript('extension/src/scans-localizer.js');
const ScansLocalizer = scansCtx.CheeseForkScansLocalizer;

test('dist/ manifest.json, DNR rules, vendor assets, and icons are complete and valid MV3', () => {
    const manifestPath = path.join(DIST, 'manifest.json');
    assert.ok(fs.existsSync(manifestPath), 'dist/manifest.json must exist');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.manifest_version, 3);
    assert.ok(manifest.host_permissions.includes('https://scans.cheesefork.cf/*'));
    assert.ok(manifest.content_scripts.every((cs) => cs.matches.includes('https://scans.cheesefork.cf/*')));
    assert.ok(manifest.web_accessible_resources[0].matches.includes('https://scans.cheesefork.cf/*'));

    const rulesPath = path.join(DIST, 'rules/dnr_rules.json');
    const rules = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
    assert.ok(rules.length >= 7);
    for (const r of rules) {
        if (r.action?.redirect?.extensionPath) {
            const p = path.join(DIST, r.action.redirect.extensionPath.replace(/^\//, ''));
            assert.ok(fs.existsSync(p), `DNR target missing: ${r.action.redirect.extensionPath}`);
        }
    }

    assert.ok(fs.existsSync(path.join(DIST, 'vendor/bootstrap-4.0.0.min.css')));
    assert.ok(fs.existsSync(path.join(DIST, 'vendor/bootstrap-4.5.3.min.css')));
    assert.ok(fs.existsSync(path.join(DIST, 'vendor/fc-locale-en-shim.js')));
    assert.ok(fs.existsSync(path.join(DIST, 'vendor/select2-en-shim.js')));
    assert.ok(fs.existsSync(path.join(DIST, 'icons/icon128.png')));
});

test('dist/data/ English course bundles have >99% English coverage', () => {
    const common = JSON.parse(fs.readFileSync(path.join(DIST, 'data/common_dict.json'), 'utf8'));
    assert.ok(common.bundledSemesters.includes('202601'));
    assert.ok(Object.keys(common.faculties).length >= 24);
    assert.ok(Object.keys(common.buildings).length >= 30);
    assert.ok(Object.keys(common.staff).length >= 1500);
    assert.ok(Object.keys(common.courseNames).length >= 1500);

    const sem2026 = JSON.parse(fs.readFileSync(path.join(DIST, 'data/courses_en_202601.json'), 'utf8'));
    const courses = Object.values(sem2026.courses);
    assert.ok(courses.length > 1000);
    const hebNames = courses.filter((c) => /[\u0590-\u05FF]/.test(c.n || '')).length;
    const hebNotes = courses.filter((c) => /[\u0590-\u05FF]/.test(c.nt || '')).length;
    assert.equal(hebNames, 0, 'Expected 0 leftover Hebrew course names');
    assert.equal(hebNotes, 0, 'Expected 0 leftover Hebrew course notes');
});

test('i18n-ui translates all major static and parameterized Hebrew UI strings', () => {
    assert.equal(I18n.hasHebrew('שלום'), true);
    assert.equal(I18n.hasHebrew('Hello'), false);

    const samples = [
        ['כניסה', 'Login'],
        ['ייצוא לקובץ iCalendar', 'Export iCalendar'],
        ['סינון קורסים', 'Filter Courses'],
        ['חורף 2026-2027', 'Winter 2026-2027'],
        ['אביב 2026', 'Spring 2026'],
        ['קיץ 2026', 'Summer 2026'],
        ['מציג מידע עבור סמסטר חורף 2026-2027.', 'Showing data for Winter 2026-2027.'],
        ['מקצוע אחד, 3 נקודות', '1 course, 3 credits'],
        ['5 מקצועות, 19.5 נקודות', '5 courses, 19.5 credits'],
        ['מציג 120 מתוך 1277 קורסים', 'Showing 120 of 1277 courses'],
        ['13 חוות דעת', '13 reviews'],
        ['הסתרת אירועים מסוג Lecture', 'Hide Lecture events'],
        ['ועוד 3 אחרים', '+3 more'],
        ['02340114 - מבוא למדעי המחשב (לא מועבר בסמסטר)', '02340114 - מבוא למדעי המחשב (Not offered this semester)'],
        ['מציג מידע עבור סמסטר', 'Showing data for'],
        ['תוכנת על ידי', 'Created by'],
        ['- idk, 29 באוגוסט 2026', '- idk, 29 August 2026'],
        ["מבחן מועד א': 74", 'Exam Moed A: 74'],
        ["סופי מועד ב': 66", 'Final Moed B: 66'],
        ['סופי: 87', 'Final: 87'],
        ['הטכניון - מאגר סריקות', 'Technion - Exam Scans Archive'],
        ["01040066 - Algebra A - מאגר סריקות", '01040066 - Algebra A - Exam Scans Archive'],
        ['1 עד 10 מתוך 25 רשומות', 'Showing 1 to 10 of 25 entries'],
        ["מועד א'", 'Moed A'],
        ['בוחן אמצע', 'Midterm'],
        ['מרצה אחראי', 'Lecturer'],
        ['מתרגל אחראי', 'Head TA']
    ];

    for (const [heb, expected] of samples) {
        assert.equal(I18n.translatePhrase(heb), expected, `Failed phrase: ${heb}`);
    }

    // Word-boundary safety inside HTML snippets
    const snippet = '<div>הפקולטה למתמטיקה</div><div>קבוצה 77 סגורה לסיניים בלבד</div><div>סגור</div>';
    const outSnippet = I18n.translateHtmlSnippet(snippet);
    assert.ok(!outSnippet.includes('הFaculty'), 'Must not corrupt הפקולטה into הFaculty');
    assert.ok(!outSnippet.includes('Closeה'), 'Must not corrupt סגורה into Closeה');
    assert.ok(outSnippet.includes('<div>Close</div>'), 'Exact segment Close still translates');
});

test('CourseLocalizer localizes display strings without mutating raw Hebrew course structures', () => {
    const rawCourse = {
        general: {
            'מספר מקצוע': '02340124',
            'שם מקצוע': 'מבוא לתכנות מערכות',
            'פקולטה': 'הפקולטה למדעי המחשב',
            'מסגרת לימודים': 'לימודי הסמכה',
            'נקודות': '4',
            'סילבוס': 'סילבוס בעברית',
            'מקצועות קדם': '(02340114) או (02340117)',
            'אחראים': 'ד"ר הילה פלג',
            'מועד א': '01-02-2027 09:00 - 12:00',
            'הערות': 'הערה בעברית'
        },
        schedule: [
            {
                'קבוצה': 10,
                'מס.': 10,
                'סוג': 'הרצאה',
                'יום': 'ראשון',
                'שעה': '10:30 - 12:30',
                'בניין': 'טאוב- מדמ"ח',
                'חדר': '1',
                'מרצה/מתרגל': 'ד"ר הילה פלג'
            }
        ]
    };

    const mockDoc = {
        createElement: () => ({
            _text: '',
            set textContent(v) { this._text = String(v); },
            get innerHTML() {
                return this._text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            }
        })
    };

    const localizerCtx = loadExtensionScript('extension/src/course-localizer.js', { document: mockDoc });
    const { CourseLocalizer } = localizerCtx.CheeseForkLocalizer;

    const localizer = new CourseLocalizer({
        commonDict: {
            faculties: { 'הפקולטה למדעי המחשב': 'Faculty of Computer Science' },
            frameworks: { 'לימודי הסמכה': 'Undergraduate' },
            lessonTypes: { 'הרצאה': 'Lecture' },
            buildings: { 'טאוב- מדמ"ח': 'Taub (Computer Science)' },
            academicTitles: { 'ד"ר': 'Dr.' },
            staff: { 'ד"ר הילה פלג': 'Dr. Hila Peleg' },
            courseNames: {}
        },
        semesterCourses: {
            '02340124': {
                n: 'Introduction to Systems Programming',
                s: 'Advanced C programming and memory management.',
                r: 'Dr. Hila Peleg',
                nt: 'English note'
            }
        }
    });

    const fakeCourseManager = {
        getGeneralInfo: () => rawCourse.general,
        isComputerScienceCourse: () => true,
        toOldCourseNumber: () => '234124'
    };

    const desc = localizer.buildEnglishDescription(fakeCourseManager, '02340124', {
        html: true,
        relatedCourseInfo: true,
        links: true
    });

    assert.ok(desc.includes('02340124 - Introduction to Systems Programming'));
    assert.ok(desc.includes('Faculty: Faculty of Computer Science'));
    assert.ok(desc.includes('Study Framework: Undergraduate'));
    assert.ok(desc.includes('Advanced C programming and memory management.'));
    assert.ok(desc.includes('Prerequisites: (02340114) OR (02340117)'));
    assert.ok(desc.includes('sap-language=EN&sap-ui-language=EN'));
    assert.ok(!/[\u0590-\u05FF]/.test(desc), 'Description should contain zero Hebrew');

    const calTitle = localizer.formatLessonTitle(fakeCourseManager, '02340124', rawCourse.schedule[0]);
    assert.equal(calTitle, 'Lecture 10\nTaub (Computer Science) 1\nDr. Hila Peleg\nIntroduction to Systems Programming');

    // Reversed Last First staff lookup for technion-histograms
    const histLocalizer = new CourseLocalizer({
        commonDict: {
            faculties: {},
            frameworks: {},
            lessonTypes: {},
            buildings: {},
            academicTitles: { 'ד"ר': 'Dr.', 'פרופ"ח': 'Assoc. Prof.' },
            staff: { 'פרופ"ח ברק פישביין': 'Assoc. Prof. Barak Fishbain' },
            courseNames: {}
        }
    });
    assert.equal(histLocalizer.getEnglishStaff('פישביין ברק'), 'Barak Fishbain');

    // Raw object remains untouched
    assert.equal(rawCourse.general['שם מקצוע'], 'מבוא לתכנות מערכות');
    assert.equal(rawCourse.schedule[0]['סוג'], 'הרצאה');
    assert.equal(rawCourse.schedule[0]['יום'], 'ראשון');
});

test('CourseManager hook survives real top-level function CourseManager CreateGlobalFunctionBinding', () => {
    const mockDoc = {
        documentElement: {
            lang: 'he',
            dir: 'rtl',
            classList: {
                _set: new Set(),
                contains(c) { return this._set.has(c); },
                add(c) { this._set.add(c); }
            },
            dataset: { cfEnEnabled: '1' }
        },
        readyState: 'loading',
        addEventListener: () => {},
        createElement: () => ({
            _text: '',
            set textContent(v) { this._text = String(v); },
            get innerHTML() {
                return this._text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            }
        })
    };
    const noopObserver = class {
        observe() {}
    };

    const ctx = loadExtensionScript('extension/src/i18n-ui.js', {
        document: mockDoc,
        MutationObserver: noopObserver
    });
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'extension/src/course-localizer.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'extension/src/review-translator.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'extension/page-inject.js'), 'utf8'), ctx);

    // Pre-populate localizer with English course
    ctx.__cfEnLocalizer.semesterCourses = {
        '01040168': { n: 'Algebra B', s: 'Determinants and eigenvalues.', r: 'Dr. Alan Lew' }
    };
    ctx.__cfEnLocalizer.loadedSemester = '202601';
    ctx.currentSemester = '202601';

    // Simulate real browser scripts:
    // 1) course-manager.js uses top-level `'use strict'; function CourseManager` (V8 CreateGlobalFunctionBinding)
    vm.runInNewContext(`
        'use strict';
        function CourseManager(allCourses) {
            this.coursesHashmap = {};
            allCourses.forEach((c) => { this.coursesHashmap[c.general['מספר מקצוע']] = c; });
        }
        CourseManager.prototype.isComputerScienceCourse = () => false;
        CourseManager.prototype.toOldCourseNumber = (c) => c;
        CourseManager.prototype.getGeneralInfo = function (c) { return this.coursesHashmap[c].general; };
        CourseManager.prototype.getTitle = function (c) {
            return this.coursesHashmap[c].general['מספר מקצוע'] + ' - ' + this.coursesHashmap[c].general['שם מקצוע'];
        };
        CourseManager.prototype.getDescription = function () { return 'HEBREW_ORIG'; };
    `, ctx);

    // 2) course-button-list.js uses `var CourseButtonList = (function () { ... })();`
    vm.runInNewContext(`
        var CourseButtonList = (function () {
            function CourseButtonList(_el, opts) {
                this.title = opts.courseManager.getTitle('01040168');
                this.desc = opts.courseManager.getDescription('01040168', { html: true });
            }
            return CourseButtonList;
        })();
    `, ctx);

    // 3) cheesefork.js instantiates CourseManager and CourseButtonList
    const result = vm.runInNewContext(`
        var cm = new CourseManager([{
            general: { 'מספר מקצוע': '01040168', 'שם מקצוע': 'אלגברה ב' },
            schedule: []
        }]);
        var list = new CourseButtonList(null, { courseManager: cm });
        ({ list: list, dbg: window.__cfEnDebug() });
    `, ctx);

    assert.equal(result.list.title, '01040168 - Algebra B');
    assert.ok(result.list.desc.includes('Determinants and eigenvalues.'));
    assert.ok(!/[\u0590-\u05FF]/.test(result.list.desc));
    assert.equal(result.dbg.cmPatched.getTitle, true);
    assert.equal(result.dbg.cmPatched.getDescription, true);
});

test('background translator fast-fails timed-out provider and falls back cleanly', async () => {
    Bg.clearMemoryCache();
    const calls = [];
    const mockFetch = async (url, init) => {
        calls.push(url);
        if (url.includes('translate.googleapis.com')) {
            return new Promise((resolve, reject) => {
                if (init?.signal) {
                    init.signal.addEventListener('abort', () => reject(new Error('aborted')));
                }
            });
        }
        if (url.includes('clients5.google.com')) {
            return {
                ok: true,
                status: 200,
                json: async () => (['Great course and clear lectures.'])
            };
        }
        throw new Error('Unexpected URL: ' + url);
    };

    const res = await Bg.translateBatch(['קורס מצוין והרצאות ברורות'], mockFetch, { timeoutMs: 40 });
    assert.equal(res.translations[0], 'Great course and clear lectures.');
    assert.equal(res.provider, 'google-clients5');
    assert.equal(calls.length, 2);
});

test('background translator falls back across free providers when primary fails', async () => {
    Bg.clearMemoryCache();
    const calls = [];
    const mockFetch = async (url) => {
        calls.push(url);
        if (url.includes('translate.googleapis.com')) {
            return { ok: false, status: 429 };
        }
        if (url.includes('clients5.google.com')) {
            return { ok: false, status: 503 };
        }
        if (url.includes('mymemory.translated.net')) {
            return {
                ok: true,
                status: 200,
                json: async () => ({
                    responseData: { translatedText: 'Great lecturer and fair exam.' }
                })
            };
        }
        throw new Error('Unexpected URL: ' + url);
    };

    const res = await Bg.translateBatch(['מרצה מעולה ומבחן הוגן'], mockFetch);
    assert.equal(res.translations[0], 'Great lecturer and fair exam.');
    assert.equal(res.provider, 'mymemory');
    assert.equal(calls.length, 3);
});

test('ScansLocalizer translates names_new.json, DataTables config, yadcf filters, and preserves select values', () => {
    const namesPayload = {
        '01040066': "אלגברה א'",
        '234124': 'מבוא לתכנות מערכות'
    };
    const localizerStub = {
        commonDict: {
            courseNames: {
                '01040066': 'Algebra A',
                '02340124': 'Introduction to Systems Programming'
            }
        }
    };

    ScansLocalizer.localizeCourseNamesPayload(namesPayload, localizerStub);
    assert.equal(namesPayload['01040066'], 'Algebra A');
    assert.equal(namesPayload['234124'], 'Introduction to Systems Programming');

    const dtConfig = {};
    ScansLocalizer.patchDataTablesConfig(dtConfig, () => {});
    assert.equal(dtConfig.language.search, 'Search:');
    assert.equal(dtConfig.language.paginate.next, 'Next');

    const yadcfCols = [
        { column_number: 3, filter_default_label: 'סמסטר' },
        { column_number: 4, filter_default_label: 'מועד' },
        { column_number: 5, filter_default_label: 'מרצה אחראי' }
    ];
    ScansLocalizer.patchYadcfColumns(yadcfCols, I18n);
    assert.equal(yadcfCols[0].filter_default_label, 'Semester');
    assert.equal(yadcfCols[1].filter_default_label, 'Term');
    assert.equal(yadcfCols[2].filter_default_label, 'Lecturer');

    // Verify option value attribute is preserved before translating textContent
    const optAttrs = {};
    const optStub = {
        textContent: "מועד א'",
        hasAttribute: (k) => k in optAttrs,
        setAttribute: (k, v) => { optAttrs[k] = v; }
    };
    ScansLocalizer.translateSelectOptionsPreserveValue({ options: [optStub] }, I18n.translatePhrase);
    assert.equal(optStub.textContent, 'Moed A');
    assert.equal(optAttrs.value, "מועד א'");
});

test('scans.cheesefork.cf page-inject preserves jQuery plugin static properties via Proxy and intercepts fetch', async () => {
    const mockDoc = {
        documentElement: {
            lang: 'he',
            dir: 'rtl',
            classList: {
                _set: new Set(),
                contains(c) { return this._set.has(c); },
                add(c) { this._set.add(c); }
            },
            dataset: { cfEnEnabled: '1' }
        },
        readyState: 'loading',
        addEventListener: () => {}
    };
    const noopObserver = class {
        observe() {}
    };
    const mockFetch = async () => ({
        ok: true,
        status: 200,
        json: async () => ({ '02340124': 'מבוא לתכנות מערכות' })
    });

    const ctx = loadExtensionScript('extension/src/i18n-ui.js', {
        document: mockDoc,
        MutationObserver: noopObserver,
        location: { hostname: 'scans.cheesefork.cf', pathname: '/' },
        fetch: mockFetch,
        Proxy,
        Reflect
    });
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'extension/src/course-localizer.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'extension/src/review-translator.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'extension/src/scans-localizer.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'extension/page-inject.js'), 'utf8'), ctx);

    ctx.__cfEnLocalizer.commonDict.courseNames = { '02340124': 'Introduction to Systems Programming' };

    // Simulate jQuery + DataTables + Bootstrap4 DataTables + Select2 assigning static properties AFTER hooking
    const capturedConfig = vm.runInNewContext(`
        var captured = null;
        var jq = function () {
            return {
                DataTable: jq.fn.DataTable,
                select2: jq.fn.select2,
                data: function () { return false; },
                on: function () {}
            };
        };
        jq.fn = jq.prototype;
        window.jQuery = window.$ = jq;

        var dtFn = function (cfg) { captured = cfg; return { rows: { add: () => ({ draw: () => {} }) } }; };
        dtFn.ext = { classes: {} };
        dtFn.Api = function () {};
        jQuery.fn.dataTable = dtFn;
        jQuery.fn.DataTable = dtFn;

        // Post-hook mutation like dataTables.bootstrap4.js does:
        jQuery.fn.dataTable.ext.classes.sPageButton = 'paginate_button page-item';

        var s2Fn = function () { return this; };
        s2Fn.amd = { define: function (name) { return name; } };
        jQuery.fn.select2 = s2Fn;

        jQuery('#scans-table').DataTable({ language: { search: 'חפש:' } });
        ({
            captured: captured,
            sPageButton: jQuery.fn.dataTable.ext.classes.sPageButton,
            hasApi: typeof jQuery.fn.DataTable.Api === 'function',
            amdDefined: jQuery.fn.select2.amd.define('select2/i18n/he')
        });
    `, ctx);

    assert.equal(capturedConfig.captured.language.search, 'Search:');
    assert.equal(capturedConfig.sPageButton, 'paginate_button page-item');
    assert.equal(capturedConfig.hasApi, true);
    assert.equal(capturedConfig.amdDefined, 'select2/i18n/he');

    const resp = await ctx.fetch('https://michael-maltsev.github.io/technion-course-names/names_new.json');
    const names = await resp.json();
    assert.equal(names['02340124'], 'Introduction to Systems Programming');
});
