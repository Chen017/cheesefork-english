'use strict';

(function (root) {
    var HEBREW_RE = /[\u0590-\u05FF]/;

    function CourseLocalizer(options) {
        this.baseUrl = (options && options.baseUrl) || '';
        this.commonDict = (options && options.commonDict) || {
            faculties: {},
            frameworks: {},
            lessonTypes: {},
            buildings: {},
            days: {},
            academicTitles: {},
            histogramStaffTitles: {},
            staff: {},
            courseNames: {}
        };
        this.semesterCourses = (options && options.semesterCourses) || {};
        this.loadedSemester = (options && options.loadedSemester) || null;
        this.dynamicCache = {};
        this.bareStaffIndex = {};
        this.rebuildBareStaffIndex();
    }

    CourseLocalizer.prototype.rebuildBareStaffIndex = function () {
        var index = {};
        var staffMap = (this.commonDict && this.commonDict.staff) || {};
        var titlesMap = (this.commonDict && this.commonDict.academicTitles) || {};
        var hebTitles = Object.keys(titlesMap).sort(function (a, b) { return b.length - a.length; });
        var enTitles = ['Assoc. Prof.', 'Asst. Prof.', 'Prof.', 'Dr.', 'Mr.', 'Ms.', 'Eng.', 'Arch.'];

        function stripHebTitle(s) {
            for (var i = 0; i < hebTitles.length; i++) {
                if (s.indexOf(hebTitles[i] + ' ') === 0) {
                    return s.slice(hebTitles[i].length + 1).trim();
                }
            }
            return s;
        }

        function stripEnTitle(s) {
            for (var i = 0; i < enTitles.length; i++) {
                if (s.indexOf(enTitles[i] + ' ') === 0) {
                    return s.slice(enTitles[i].length + 1).trim();
                }
            }
            return s;
        }

        Object.keys(staffMap).forEach(function (hebFull) {
            var enFull = staffMap[hebFull];
            if (!enFull || HEBREW_RE.test(enFull)) {
                return;
            }
            var bareHeb = stripHebTitle(hebFull.trim()).replace(/\s+/g, ' ');
            var bareEn = stripEnTitle(enFull.trim()).replace(/\s+/g, ' ');
            if (!bareHeb || !bareEn) {
                return;
            }
            if (!index[bareHeb]) {
                index[bareHeb] = bareEn;
            }
            var parts = bareHeb.split(' ');
            if (parts.length === 2) {
                var rev2 = parts[1] + ' ' + parts[0];
                if (!index[rev2]) {
                    index[rev2] = bareEn;
                }
            } else if (parts.length === 3) {
                var rev3a = parts[1] + ' ' + parts[2] + ' ' + parts[0];
                var rev3b = parts[2] + ' ' + parts[0] + ' ' + parts[1];
                if (!index[rev3a]) {
                    index[rev3a] = bareEn;
                }
                if (!index[rev3b]) {
                    index[rev3b] = bareEn;
                }
            }
        });

        this.bareStaffIndex = index;
    };

    CourseLocalizer.prototype.loadSyncJson = function (relativePath) {
        if (!this.baseUrl || typeof XMLHttpRequest === 'undefined') {
            return null;
        }
        try {
            var xhr = new XMLHttpRequest();
            xhr.open('GET', this.baseUrl + relativePath, false);
            xhr.send(null);
            if (xhr.status >= 200 && xhr.status < 300 && xhr.responseText) {
                return JSON.parse(xhr.responseText);
            }
        } catch (e) {
            // Ignore synchronous load failure
        }
        return null;
    };

    CourseLocalizer.prototype.initForSemester = function (semester) {
        var common = this.loadSyncJson('data/common_dict.json');
        if (common) {
            this.commonDict = common;
            this.rebuildBareStaffIndex();
        }
        if (semester) {
            var semData = this.loadSyncJson('data/courses_en_' + semester + '.json');
            if (semData && semData.courses) {
                this.semesterCourses = semData.courses;
                this.loadedSemester = semester;
            }
        }
    };

    CourseLocalizer.prototype.getCourseEntry = function (courseNumber) {
        return this.semesterCourses[courseNumber] || null;
    };

    CourseLocalizer.prototype.getEnglishCourseName = function (courseNumber, fallbackHebrew) {
        var entry = this.getCourseEntry(courseNumber);
        if (entry && entry.n && !HEBREW_RE.test(entry.n)) {
            return entry.n;
        }
        if (this.commonDict.courseNames && this.commonDict.courseNames[courseNumber]) {
            return this.commonDict.courseNames[courseNumber];
        }
        if (this.dynamicCache[courseNumber]) {
            return this.dynamicCache[courseNumber];
        }
        return (entry && entry.n) || fallbackHebrew || '';
    };

    CourseLocalizer.prototype.getEnglishFaculty = function (hebFaculty) {
        if (!hebFaculty) {
            return '';
        }
        return (this.commonDict.faculties && this.commonDict.faculties[hebFaculty]) || hebFaculty;
    };

    CourseLocalizer.prototype.getEnglishFramework = function (hebFramework) {
        if (!hebFramework) {
            return '';
        }
        var map = this.commonDict.frameworks || {};
        return hebFramework.split('\n').map(function (line) {
            var t = line.trim();
            return map[t] || t;
        }).join(', ');
    };

    CourseLocalizer.prototype.getEnglishLessonType = function (hebType) {
        if (!hebType) {
            return '';
        }
        if (hebType === 'sadna') {
            return 'Workshop';
        }
        var map = this.commonDict.lessonTypes || {};
        return map[hebType] || map[hebType.trim()] || hebType.trim();
    };

    CourseLocalizer.prototype.getEnglishBuilding = function (hebBuilding) {
        if (!hebBuilding) {
            return '';
        }
        var map = this.commonDict.buildings || {};
        return map[hebBuilding] || map[hebBuilding.trim()] || hebBuilding;
    };

    CourseLocalizer.prototype.getEnglishStaff = function (hebStaffMultiline) {
        if (!hebStaffMultiline) {
            return '';
        }
        var staffMap = this.commonDict.staff || {};
        var titlesMap = this.commonDict.academicTitles || {};
        var self = this;

        return hebStaffMultiline.split('\n').map(function (line) {
            var trimmed = line.trim();
            if (!trimmed) {
                return '';
            }
            if (staffMap[trimmed]) {
                return staffMap[trimmed];
            }
            // Also check dynamic cache & bare/reversed staff index (for Last First in histograms)
            if (self.dynamicCache['staff:' + trimmed]) {
                return self.dynamicCache['staff:' + trimmed];
            }
            if (self.bareStaffIndex && self.bareStaffIndex[trimmed]) {
                return self.bareStaffIndex[trimmed];
            }
            // Strip academic title if present and look up bare name
            var keys = Object.keys(titlesMap).sort(function (a, b) { return b.length - a.length; });
            for (var i = 0; i < keys.length; i++) {
                var ht = keys[i];
                if (trimmed.indexOf(ht + ' ') === 0) {
                    var rest = trimmed.slice(ht.length + 1).trim();
                    if (staffMap[rest]) {
                        return titlesMap[ht] + ' ' + staffMap[rest];
                    }
                    if (self.bareStaffIndex && self.bareStaffIndex[rest]) {
                        return titlesMap[ht] + ' ' + self.bareStaffIndex[rest];
                    }
                    if (self.dynamicCache['staff:' + rest]) {
                        return titlesMap[ht] + ' ' + self.dynamicCache['staff:' + rest];
                    }
                    return titlesMap[ht] + ' ' + rest;
                }
            }
            return trimmed;
        }).filter(Boolean).join('\n');
    };

    CourseLocalizer.prototype.getEnglishHistogramTitle = function (hebTitle) {
        if (!hebTitle) {
            return '';
        }
        var map = this.commonDict.histogramStaffTitles || {};
        return map[hebTitle.trim()] || hebTitle;
    };

    CourseLocalizer.prototype.formatPrereqExpr = function (expr) {
        if (!expr) {
            return '';
        }
        return expr
            .replace(/(ו-)\s+/g, '$1')
            .replace(/(\()\s+/g, '$1')
            .replace(/\s+(\))/g, '$1')
            .replace(/\s+/g, ' ')
            .replace(/או/g, ' OR ')
            .replace(/ו-/g, ' AND ')
            .replace(/\s{2,}/g, ' ')
            .trim();
    };

    CourseLocalizer.prototype.buildEnglishDescription = function (courseManager, course, options) {
        options = options || {};
        var general = courseManager.getGeneralInfo(course);
        var entry = this.getCourseEntry(course) || {};

        var enName = this.getEnglishCourseName(course, general['שם מקצוע']);
        var header = general['מספר מקצוע'] + ' - ' + enName;

        if (general['פקולטה']) {
            header += '\nFaculty: ' + this.getEnglishFaculty(general['פקולטה']);
        }

        if (general['מסגרת לימודים']) {
            header += '\nStudy Framework: ' + this.getEnglishFramework(general['מסגרת לימודים']);
        }

        if (general['נקודות']) {
            header += '\nCredits: ' + general['נקודות'];
        }

        var content = '';
        var syllabus = entry.s || general['סילבוס'] || '';
        if (syllabus) {
            content += '\n\n' + syllabus;
        }

        if (options.relatedCourseInfo) {
            var relatedPairs = [
                ['מקצועות קדם', 'Prerequisites', true],
                ['מקצועות צמודים', 'Corequisites', false],
                ['מקצועות זהים', 'Identical Courses', false],
                ['מקצועות ללא זיכוי נוסף (מוכלים)', 'No Additional Credit (Included)', false],
                ['מקצועות ללא זיכוי נוסף (מכילים)', 'No Additional Credit (Including)', false],
                ['מקצועות ללא זיכוי נוסף', 'No Additional Credit', false]
            ];
            var self = this;
            relatedPairs.forEach(function (pair) {
                var key = pair[0];
                var label = pair[1];
                var isBool = pair[2];
                if (general[key]) {
                    var val = isBool
                        ? self.formatPrereqExpr(general[key])
                        : general[key].replace(/\s+/g, ' ').trim();
                    content += '\n\n' + label + ': ' + val;
                }
            });
        }

        var resp = entry.r || this.getEnglishStaff(general['אחראים'] || '');
        if (resp) {
            content += '\n\nIn Charge: ' + resp.replace(/\n/g, ', ');
        }

        var preExamLabels = [
            ['בוחן מועד א', 'Midterm A'],
            ['בוחן מועד ב', 'Midterm B'],
            ['בוחן מועד ג', 'Midterm C'],
            ['בוחן מועד ד', 'Midterm D'],
            ['בוחן מועד ה', 'Midterm E'],
            ['בוחן מועד ו', 'Midterm F']
        ];
        var preExamContent = '';
        preExamLabels.forEach(function (pair) {
            if (general[pair[0]]) {
                preExamContent += '\n' + pair[1] + ': ' + formatExamDateText(general[pair[0]].replace(/\n\n/g, '\n========\n'));
            }
        });
        if (preExamContent) {
            content += '\n' + preExamContent;
        }

        var examLabels = [
            ['מועד א', 'Moed A'],
            ['מועד ב', 'Moed B'],
            ['מועד ג', 'Moed C']
        ];
        var examContent = '';
        examLabels.forEach(function (pair) {
            if (general[pair[0]]) {
                examContent += '\n' + pair[1] + ': ' + formatExamDateText(general[pair[0]].replace(/\n\n/g, '\n========\n'));
            }
        });
        if (examContent) {
            content += '\n' + examContent;
        }

        var notes = entry.nt || general['הערות'] || '';
        if (notes) {
            content += '\n\nNotes: ' + notes;
        }

        if (!options.html) {
            return header + content;
        }

        var escapeHtml = function (str) {
            var div = document.createElement('div');
            div.textContent = str;
            return div.innerHTML.replace(/\n/g, '<br>');
        };

        var headerHtml = escapeHtml(header);
        var linksHtml = '';
        var contentHtml = escapeHtml(content);

        if (options.links) {
            var sem = typeof root.currentSemester !== 'undefined' ? root.currentSemester : '202601';
            var loggingProps;

            if (sem < '202401') {
                loggingProps = options.logging ? ' onclick="gtag(\'event\', \'info-click-link-rishum\')"' : '';
                linksHtml += '<br><br><a href="https://students.technion.ac.il/local/technionsearch/course/' + course + '" target="_blank" rel="noopener"' + loggingProps + '>' +
                    '<img src="assets/icon-students.png" alt="icon" width="16" height="16"> Student Portal</a>';
            } else {
                var currentSemesterYear = sem.slice(0, 4);
                var currentSemesterSapSemester = parseInt(sem.slice(4), 10) - 1 + 200;
                loggingProps = options.logging ? ' onclick="gtag(\'event\', \'info-click-link-sap\')"' : '';
                linksHtml += '<br><br><a href="https://portalex.technion.ac.il/ovv/?sap-theme=sap_belize&sap-language=EN&sap-ui-language=EN#/details/' + currentSemesterYear + '/' + currentSemesterSapSemester + '/SM/' + course + '" target="_blank" rel="noopener"' + loggingProps + '>' +
                    '<img src="assets/icon-sap.png" alt="icon" width="16" height="16"> Online Course Catalog (SAP)</a>';
            }

            if (courseManager.isComputerScienceCourse(course)) {
                loggingProps = options.logging ? ' onclick="gtag(\'event\', \'info-click-link-webcourse\')"' : '';
                linksHtml += '<br><a href="https://webcourse.cs.technion.ac.il/' + course + '/" target="_blank" rel="noopener"' + loggingProps + '>' +
                    '<img src="assets/icon-webcourse.png" alt="icon" width="16" height="16"> WebCourse Site</a>';
            }

            loggingProps = options.logging ? ' onclick="gtag(\'event\', \'info-click-link-facebook\')"' : '';
            linksHtml += '<br><a href="https://www.facebook.com/search/groups/?q=' + courseManager.toOldCourseNumber(course) + '" target="_blank" rel="noopener"' + loggingProps + '>' +
                '<img src="assets/icon-facebook.png" alt="icon" width="16" height="16"> Search Facebook Groups</a>';

            loggingProps = options.logging ? ' onclick="gtag(\'event\', \'info-click-link-tscans\')"' : '';
            linksHtml += '<br><a href="https://scans.cheesefork.cf/?course=' + course + '" target="_blank" rel="noopener"' + loggingProps + '>' +
                '<img src="assets/icon-scans.png" alt="icon" width="16" height="16"> Exam Scans</a>';

            if (options.whatsappGroupLink) {
                loggingProps = options.logging ? ' onclick="gtag(\'event\', \'info-click-link-whatsapp\')"' : '';
                linksHtml += '<br><a href="#" class="whatsapp-group-link"' + loggingProps + '>' +
                    '<img src="assets/icon-whatsapp.png" alt="icon" width="16" height="16"> WhatsApp / Telegram Group</a>';
            }
        }

        return headerHtml + linksHtml + contentHtml;
    };

    function formatExamDateText(raw) {
        if (!raw) {
            return '';
        }
        // Convert legacy "בתאריך DD.MM.YYYY יום א משעה HH:MM עד השעה HH:MM" if present
        return raw.replace(
            /בתאריך\s+(\d+\.\d+\.\d+)\s+יום\s+([א-ו])\s+משעה\s+(\d+(?::\d+)?)\s+עד השעה\s+(\d+(?::\d+)?)/g,
            function (_, d, dayHeb, s, e) {
                var dayMap = { 'א': 'Sun', 'ב': 'Mon', 'ג': 'Tue', 'ד': 'Wed', 'ה': 'Thu', 'ו': 'Fri' };
                return d + ' (' + (dayMap[dayHeb] || dayHeb) + ') ' + s + ' - ' + e;
            }
        );
    }

    CourseLocalizer.prototype.formatLessonTitle = function (courseManager, course, lesson) {
        var general = courseManager.getGeneralInfo(course);
        var title = this.getEnglishLessonType(lesson['סוג']);
        if (lesson['סוג'] !== 'sadna' && lesson['מס.'] !== undefined) {
            title += ' ' + lesson['מס.'];
        }
        if (lesson['בניין']) {
            title += '\n' + this.getEnglishBuilding(lesson['בניין']);
            if (lesson['חדר']) {
                title += ' ' + lesson['חדר'];
            }
        }
        if (lesson['מרצה/מתרגל']) {
            var enStaff = this.getEnglishStaff(lesson['מרצה/מתרגל']);
            var staffLines = enStaff.split('\n');
            if (staffLines.length > 3) {
                var count = staffLines.length;
                staffLines = staffLines.slice(0, 2);
                staffLines.push('+' + (count - 2) + ' more');
            }
            title += '\n' + staffLines.join('\n');
        }
        title += '\n' + this.getEnglishCourseName(course, general['שם מקצוע']);
        return title;
    };

    var exported = {
        CourseLocalizer: CourseLocalizer
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        root.CheeseForkLocalizer = exported;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this);
