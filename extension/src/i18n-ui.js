'use strict';

(function (root) {
    var HEBREW_RE = /[\u0590-\u05FF]/;

    function hasHebrew(str) {
        return typeof str === 'string' && HEBREW_RE.test(str);
    }

    /**
     * Exact UI phrase translations covering index.html, cheesefork.js, all 6 components,
     * share-histograms.html, and share-histograms.js.
     */
    var EXACT_MAP = {
        // Navbar & Page Titles
        'שינויים': 'Changes',
        'המערכת שלי': 'My Schedule',
        'כניסה': 'Login',
        'יציאה': 'Logout',
        'שיתוף מערכת': 'Share Schedule',
        'ייצוא לקובץ iCalendar': 'Export iCalendar',
        'בטל שינויים': 'Undo',
        'החזר שינויים': 'Redo',
        'סמסטר': 'Semester',
        'CheeseFork - חוות דעת': 'CheeseFork - Reviews',
        'CheeseFork - היסטוגרמות': 'CheeseFork - Histograms',
        'CheeseFork - שיתוף היסטוגרמות': 'CheeseFork - Share Histograms',
        'לרשימת הקורסים': 'Course List',
        'לרשימת הסגל': 'Staff List',
        'לרשימת החדרים': 'Rooms List',

        // Navbar tooltips & Intro.js
        'יש לבצע כניסה על מנת לשתף את המערכת': 'Sign in to share your schedule',
        'מאפשר לייבא את המערכת לכלי שתומך בקבצי iCalendar כגון Google Calendar': 'Import your schedule into any iCalendar-compatible app such as Google Calendar',
        'היכנסו על מנת לגשת למערכת מכל מקום (אופציונאלי אך מאוד מומלץ)': 'Sign in to access your schedule from anywhere (optional, highly recommended)',
        'ביחרו את המקצועות הרצויים': 'Select your desired courses',
        'תתחילו לבנות את המערכת שלכם בצורה אינטראקטיבית ונוחה': 'Build your schedule interactively with ease',
        'הבא': 'Next',
        'קודם': 'Back',
        'דלג': 'Skip',
        'בואו נתחיל': "Let's start",

        // Course Search & Sidebar
        'לחצו לבחירת מקצוע...': 'Click to select a course...',
        'מציג 200 קורסים ראשונים': 'Showing first 200 courses',
        'מציג מערכת של משתמש אחר': "Viewing another user's schedule",
        'מציג את המערכת של': 'Viewing schedule of',
        'לא נבחרו מקצועות': 'No courses selected',
        'מקצוע אחד': '1 course',
        'נקודה אחת': '1 credit',
        'לחצו כאן לסינון מתקדם של הקורסים המוצגים': 'Click for advanced course filtering',
        'לחצו כאן להצגת היסטוגרמות וחוות דעת על הקורס': 'Click here to view grade histograms and student reviews',

        // Filter Form Modal
        'סינון קורסים': 'Filter Courses',
        'פקולטה': 'Faculty',
        'מסגרת לימודים': 'Study Framework',
        'מספר נקודות מינימלי': 'Minimum Credits',
        'מספר נקודות מקסימלי': 'Maximum Credits',
        'קורסים שהושלמו (עבור שלושת האפשרויות הבאות)': 'Completed courses (for the three options below)',
        'מספרי קורסים, מופרדים ברווח או פסיק': 'Course numbers, separated by space or comma',
        'אפשר להדביק פה גם גיליון ציונים - כל טקסט המכיל מספרי קורסים יתאים': 'You can paste a transcript here too — any text containing course numbers will work',
        'אל תציג קורסים שחסר עבורם קדם': 'Hide courses with missing prerequisites',
        'אל תציג קורסים שחסר עבורם צמוד': 'Hide courses with missing corequisites',
        'אל תציג קורסים ללא זיכוי נוסף': 'Hide courses with no additional credit (overlapping)',
        "מועד א' מתאריך": 'Moed A from date',
        'עד תאריך': 'To date',
        "מועד ב' מתאריך": 'Moed B from date',
        "מספר ימי למידה מינימלי למועד א'": 'Min. study days for Moed A',
        "מספר ימי למידה מינימלי למועד ב'": 'Min. study days for Moed B',
        'אל תציג קורסים עם מבחן': 'Hide courses with an exam',
        'אל תציג קורסים ללא מבחן': 'Hide courses without an exam',
        'הגבל לקורסים': 'Limit to courses',
        'אל תציג קורסים': 'Exclude courses',
        'מספרי קורסים': 'Course numbers',
        'סינון': 'Filter',
        'איפוס': 'Reset',
        'סגור': 'Close',

        // Exam Info Bar
        'מספר ימי למידה למבחנים:': 'Study days before exams:',
        "מועדי א':": 'Moed A:',
        "מועדי ב':": 'Moed B:',
        'ועוד מועד אחד נוסף': 'and 1 more exam date',

        // Footer
        'מציג מידע עבור סמסטר': 'Showing data for',
        'תוכנת על ידי': 'Created by',
        'מיכאל מלצב': 'Michael Maltsev',
        'מדיניות פרטיות': 'Privacy Policy',

        // Calendar & Context Dialogs
        'הסתר': 'Hide',
        'הוספת אירוע מותאם אישית': 'Add Custom Event',
        'עריכת אירוע מותאם אישית': 'Edit Custom Event',
        'תיאור האירוע': 'Event description',
        'הוסף': 'Add',
        'ערוך': 'Edit',
        'הסר': 'Remove',
        'אופס': 'Oops',
        'המערכת ריקה': 'Your schedule is empty',
        'שגיאה': 'Error',
        'לא ניתן לטעון את נתוני ימי החופשה עבור הסמסטר הנוכחי.': 'Could not load holiday/day-off data for the current semester.',

        // Auth, Share & Export Dialogs
        'כניסה למערכת': 'Sign In',
        'יציאה מהמערכת': 'Sign Out',
        'האם אתם בטוחים שברצונכם לצאת מהמערכת?': 'Are you sure you want to sign out?',
        'ביטול': 'Cancel',
        'הקישור לשיתוף המערכת:': 'Schedule share link:',
        'לחצו כאן לפתיחה': 'Click here to open',
        'העתק קישור': 'Copy link',
        'ההעתקה נכשלה': 'Copy failed',
        'לחצו כאן להורדה': 'Click here to download',
        'מעדכן את הקובץ בשרת...': 'Updating file on server...',
        'משתמש לא מזוהה': 'Unknown user',

        // Course Changes Diff Dialog
        'שינויים במערכת השעות': 'Schedule Changes',
        'אשר שינויים': 'Acknowledge Changes',
        'מידע כללי': 'General Information',
        'הקורס לא קיים יותר': 'This course no longer exists',

        // WhatsApp / Telegram / Discord Modal
        'קבוצת וואטסאפ/טלגרם': 'WhatsApp/Telegram Group',
        'קבוצת וואטסאפ/טלגרם/דיסקורד': 'WhatsApp / Telegram / Discord Group',
        'קבוצת וואטסאפ': 'WhatsApp Group',
        'קבוצת טלגרם': 'Telegram Group',
        'שרת דיסקורד': 'Discord Server',
        'באפשרותכם להצטרף לקבוצות בעזרת הלינקים הבאים:': 'You can join the groups using the following links:',
        'באפשרותכם להצטרף לקבוצה בעזרת הלינק הבא:': 'You can join the group using the following link:',
        'לא קיימים קישורי הצטרפות לקבוצת וואטסאפ/טלגרם/דיסקורד עבור קורס זה. אם יש ברשותכם קישור עדכני, אנא לחצו על כפתור העדכון והזינו אותו.': 'No WhatsApp/Telegram/Discord group links exist for this course yet. If you have an up-to-date link, click Update Links to add it.',
        'עדכן קישורים': 'Update Links',
        'טוען נתונים...': 'Loading data...',
        'יש להתחבר לחשבון שלכם במערכת כדי לצפות בקישורים לקבוצות הקורס.': 'Please sign in to view course group links.',
        'טעינת הנתונים נכשלה. נסו שוב מאוחר יותר.': 'Failed to load data. Please try again later.',
        'שירות Firebase אינו זמין כרגע.': 'Firebase service is currently unavailable.',

        // Course Info Modal Links & Labels
        'פורטל הסטודנטים': 'Student Portal',
        'קטלוג מקצועות מקוון': 'Online Course Catalog (SAP)',
        'אתר ה-WebCourse': 'WebCourse Site',
        'חיפוש קבוצה בפייסבוק': 'Search Facebook Groups',
        'סריקות מבחנים': 'Exam Scans',
        '(לא מועבר בסמסטר)': '(Not offered this semester)',

        // Course Feedback Section & Forms
        'חוות דעת': 'Reviews',
        'חוות דעת אחת': '1 review',
        'כללי': 'Overall',
        'עומס': 'Workload',
        'לא קיימות חוות דעת לקורס זה.': 'No reviews available for this course yet.',
        'פרסום חוות דעת': 'Post a Review',
        'שם או כינוי': 'Name or Nickname',
        'יש להכניס שם או כינוי': 'Please enter a name or nickname',
        'יש לבחור סמסטר': 'Please select a semester',
        'לחצו לבחירת סמסטר...': 'Click to select a semester...',
        'איכות חוות הדעת חשובה לנו, אנא הוסיפו פרטים על הקורס שיכולים לעזור לסטודנטים אחרים': 'Review quality matters — please add details that can help fellow students',
        'עומס הקורס': 'Course Workload',
        'לחצו לבחירה...': 'Click to select...',
        'עמוס מאוד': 'Very Heavy',
        'עמוס': 'Heavy',
        'בינוני': 'Moderate',
        'טיפה עמוס': 'Light-Moderate',
        'לא עמוס כלל': 'Very Light',
        'יש לבחור אפשרות מתאימה': 'Please choose an option',
        'דירוג כללי': 'Overall Rating',
        'מומלץ מאוד': 'Highly Recommended',
        'מומלץ': 'Recommended',
        'פחות מומלץ': 'Less Recommended',
        'לא מומלץ כלל': 'Not Recommended',
        'פרסם': 'Publish',
        'דלג על הקורס': 'Skip Course',
        'כדי לפרסם חוות דעת יש להתחבר לחשבון שלכם במערכת.': 'To post a review, please sign in to your account.',
        'התחברו באתר CheeseFork': 'Sign in on CheeseFork',
        'ולאחר מכן רעננו עמוד זה.': 'and then refresh this page.',
        'דיווח על תוכן לא ראוי': 'Report Inappropriate Content',
        'כתובת דואר אלקטרוני': 'Email address',
        'יש להזין כתובת דואר אלקטרוני חוקית': 'Please enter a valid email address',
        'סיבת הדיווח': 'Reason for report',
        'יש להזין את סיבת הדיווח': 'Please enter a reason for reporting',
        'דווח': 'Report',
        'הדיווח נשלח בהצלחה': 'Report Submitted',
        'תודה על הדיווח! נטפל בו בהקדם האפשרי.': 'Thank you for your report! We will review it as soon as possible.',

        // Feedback Structured Template Labels
        'שם המרצה:': 'Lecturer:',
        'חוות דעת - הרצאות:': 'Lectures Review:',
        'שם המתרגל/ת:': 'TA:',
        'חוות דעת - תרגולים:': 'Tutorials Review:',
        'שעורי הבית:': 'Homework:',
        'המבחן:': 'Exam:',
        'השורה התחתונה:': 'Bottom Line:',

        // Histograms Section
        'היסטוגרמות': 'Grade Histograms',
        'עליכם לשתף את ההיסטגרמות שלכם לפני שתוכלו להציג היסטוגרמות שסטודנטים אחרים שיתפו. השיתוף אוטומטי ולוקח מספר דקות.':
            'Please share your own grade histograms before viewing histograms shared by other students. Sharing is automatic and takes a couple of minutes.',
        'שיתוף היסטוגרמות': 'Share Histograms',
        'כבר שיתפתי': 'I Already Shared',
        'שיתוף בפעם אחרת': 'Remind Me Later',
        'שיתפתי': 'I Shared',
        'סטודנטים': 'Students',
        'עברו': 'Passed',
        'נכשלו': 'Failed',
        'אחוז עוברים': 'Pass %',
        'ציון מינימלי': 'Min Grade',
        'ציון מקסימלי': 'Max Grade',
        'ממוצע': 'Average',
        'חציון': 'Median',
        'איש סגל': 'Staff Member',
        'תפקיד': 'Role',
        'לא קיימות היסטוגרמות לקורס זה.': 'No histograms available for this course.',
        "מבחן מועד א'": 'Exam Moed A',
        "סופי מועד א'": 'Final Moed A',
        "מבחן מועד ב'": 'Exam Moed B',
        "סופי מועד ב'": 'Final Moed B',
        "מבחן מועד ג'": 'Exam Moed C',
        "סופי מועד ג'": 'Final Moed C',
        'סופי': 'Final',
        'מרצה - אחראי מקצוע': 'Lecturer in Charge',
        'סגל מנהלי - עם הרשאות מרצה אחראי': 'Admin Staff (Course Coordinator Permissions)',

        // Periodic Promo Popups
        'פרסום חוות דעת עבור סמסטרים קודמים': 'Share Reviews for Previous Semesters',
        'פרסום חוות דעת עבור סמסטר זה': 'Share Reviews for This Semester',
        'אל תציג את ההודעה שוב': "Don't show this message again",
        'הגרף השבועי': 'Weekly Graph',
        'אל תציג את ההודעה פעם בשבוע': "Don't show this weekly reminder",
        'סריקות לקראת המבחנים': 'Exam Scans for Finals',
        'מעבר למערכת הסריקות': 'Go to Exam Scans',

        // scans.cheesefork.cf (Technion Exam Scans Archive)
        'הטכניון - מאגר סריקות': 'Technion - Exam Scans Archive',
        'לשליחת סריקה חדשה': 'To upload a new scan,',
        'לחצו כאן': 'click here',
        'ניתן לגשת ל-Google Drive': 'You can access Google Drive',
        'כאן': 'here',
        'בחרו קורס': 'Select a course',
        'הצג': 'View',
        'הסריקה': 'Scan',
        'קורס': 'Course',
        'ציון': 'Grade',
        'מועד': 'Term',
        'מרצה אחראי': 'Lecturer',
        'מתרגל אחראי': 'Head TA',
        'פעולות': 'Actions',
        'הצג הכל': 'Show all',
        'הוסף הערה': 'Add Comment',
        'עדכן פרטים': 'Update Details',
        'עדכן': 'Update',
        'שליחת סריקה חדשה': 'Upload New Scan',
        'הוסף הערה כאן...': 'Add a comment here...',
        'ניתן לכתוב הערות בעברית או באנגלית בלבד': 'Comments may only be written in Hebrew or English',
        'מספר קורס': 'Course Number',
        'יש להכניס ציון חוקי': 'Please enter a valid grade',
        'לחצו לבחירת מועד...': 'Click to select a term...',
        'יש לבחור מועד': 'Please select a term',
        "מועד א'": 'Moed A',
        "מועד ב'": 'Moed B',
        "מועד ג'": 'Moed C',
        'בוחן אמצע': 'Midterm',
        'לא נמצאו תוצאות': 'No results found',
        'לא נמצאו רשומות מתאימות': 'No matching records found',
        'מעבד...': 'Processing...',
        'חפש:': 'Search:',
        'ראשון': 'First',
        'אחרון': 'Last',
        'פריטים': 'entries',
        'אתר זה איננו קשור לטכניון - מכון טכנולוגי לישראל, ואין לראות בטכניון או מי מטעמו כאחראי לעיצובו של האתר ולתכניו.':
            'This site is not affiliated with the Technion – Israel Institute of Technology, and the Technion bears no responsibility for its design or content.'
    };

    // Multi-word / HTML-containing dialog & promo templates
    var HTML_REPLACEMENTS = [
        [
            /זוכרים את הפעם האחרונה שבה הרכבתם מערכת\?.*?השאירו חוות דעת על קורסים שעשיתם:/g,
            'Remember the last time you built a schedule and wished there was more honest info beyond dry syllabus text? Help future students by switching to a previous semester and leaving reviews for courses you took:'
        ],
        [
            /זוכרים את הפעם האחרונה שבה הרכבתם מערכת\?.*?ומהפעם אפשר לעשות את זה ממש פה!|זוכרים את הפעם האחרונה שבה הרכבתם מערכת\?.*?אפשר לעשות את זה ממש פה!/g,
            'Remember the last time you built a schedule and wished there was more honest info beyond dry syllabus text? Now you can share your experience with fellow students right here!'
        ],
        [
            /בכל יום חמישי אנחנו מפרסמים בעמוד הפייסבוק שלנו גרף מעניין שקשור למקצועות בטכניון\./g,
            'Every Thursday we post an interesting Technion course data chart on our Facebook page.'
        ],
        [
            /לומדים למבחנים\?.*?בהצלחה במבחנים!<br>/g,
            'Studying for exams? Looking for past exam scans from previous semesters, or have great scans to help others? Visit the <a href="https://scans.cheesefork.cf/" target="_blank" rel="noopener">Exam Scans Archive</a>. Good luck!<br>'
        ],
        [
            /קובץ ה-iCalendar נשמר בשרת של CheeseFork[\s\S]*?מתבצע אחת למספר שעות\./g,
            'Your iCalendar file is hosted on CheeseFork and automatically syncs whenever you open this window. This URL stays fixed per user and semester, so you can subscribe to it directly in Google Calendar or Outlook (most calendar apps refresh subscribed URLs every few hours).'
        ],
        [
            /הקישור לקובץ iCalendar:/g,
            'iCalendar link:'
        ],
        [
            /מעכשיו תוכלו להתעדכן בכל השינויים שקורים בקורסים שלכם דרך CheeseFork!\s*לחצו על הכפתור <b>אשר שינויים<\/b>[\s\S]*?בחלון השינויים\./g,
            'You can now track updates to your selected courses right inside CheeseFork! Click <b>Acknowledge Changes</b>, and any future schedule or syllabus updates to your enrolled courses will appear here.'
        ],
        [
            /<strong>שימו לב:<\/strong>\s*חוות הדעת אנונימיות[\s\S]*?יוסרו מהמערכת\./g,
            '<strong>Note:</strong> Reviews are displayed anonymously, though your user ID is stored internally for moderation. Reviews containing profanity, off-topic content, or personal attacks against staff will be removed.'
        ],
        [
            /טופס זה מאפשר לדווח על חוות דעת שמכילה תוכן לא ראוי\.[\s\S]*?<\/ul>/g,
            'Use this form to report inappropriate review content.<br><strong>Examples of inappropriate content:</strong><ul><li>Profanity or abusive language</li><li>Off-topic remarks unrelated to the course</li><li>Personal attacks against staff</li></ul><strong>Examples of acceptable criticism:</strong><ul><li>Direct constructive critique (e.g., disorganized lectures or tough grading)</li></ul>'
        ]
    ];

    /**
     * Regex pattern rules for parameterized Hebrew strings.
     */
    var REGEX_RULES = [
        // Semester friendly names
        [/^חורף (\d{4}-\d{4})$/, 'Winter $1'],
        [/^אביב (\d{4})$/, 'Spring $1'],
        [/^קיץ (\d{4})$/, 'Summer $1'],
        [/^סמסטר (חורף \d{4}-\d{4}|אביב \d{4}|קיץ \d{4}|Winter \d{4}-\d{4}|Spring \d{4}|Summer \d{4})$/, function (_, s) {
            return translatePhrase(s);
        }],

        // Footer semester line
        [/^מציג מידע עבור סמסטר\s*(.+?)\.?$/, function (_, sem) {
            return 'Showing data for ' + translatePhrase(sem).replace(/\.$/, '') + '.';
        }],

        // General info summary line
        [/^(מקצוע אחד|\d+ מקצועות),\s*(נקודה אחת|[\d.]+ נקודות)$/, function (_, cPart, pPart) {
            var cText = cPart === 'מקצוע אחד' ? '1 course' : cPart.replace(/\s*מקצועות$/, ' courses');
            var pText = pPart === 'נקודה אחת' ? '1 credit' : pPart.replace(/\s*נקודות$/, ' credits');
            return cText + ', ' + pText;
        }],

        // Filter count line
        [/^מציג (\d+) מתוך (\d+) קורסים$/, 'Showing $1 of $2 courses'],

        // Filter button tooltip
        [/^לחצו כאן לסינון מתקדם של הקורסים המוצגים \((\d+\/\d+)\)$/, 'Click for advanced course filtering ($1)'],

        // Reviews count header
        [/^(\d+) חוות דעת$/, '$1 reviews'],

        // Logged in user tooltip
        [/^מחובר בתור:\s*(.+)$/, 'Signed in as: $1'],

        // Staff overflow in calendar events
        [/^ועוד (\d+) אחרים$/, '+$1 more'],

        // Extra exam dates tooltip
        [/^ועוד (\d+) מועדים נוספים$/, 'and $1 more exam dates'],

        // Hide lesson type dialog title & body
        [/^הסתרת אירועים מסוג (.+)$/, 'Hide $1 events'],
        [
            /^הפעולה תסתיר אירועים מסוג (.+?) עבור הקורס (.+?)\. ניתן לבטל את ההסתרה על ידי ביטול בחירת הקורס ובחירתו מחדש\.$/,
            'This will hide $1 events for $2. You can unhide them anytime by deselecting and re-selecting the course.'
        ],

        // Hidden lesson types tooltip
        [/^אירועים מהסוגים הבאים הוסתרו מהמערכת:\n([\s\S]+)$/, 'Hidden lesson types:\n$1'],

        // Crawler view headers
        [/^קורסים - (.+)$/, 'Courses - $1'],
        [/^סגל - (.+)$/, 'Staff - $1'],
        [/^חדרים - (.+)$/, 'Rooms - $1'],

        // scans.cheesefork.cf dynamic titles & DataTables status
        [/^(\d{6,8})\s*-\s*(.+?)\s*-\s*מאגר סריקות$/, '$1 - $2 - Exam Scans Archive'],
        [/^(\d{6,8})\s*-\s*מאגר סריקות$/, '$1 - Exam Scans Archive'],
        [/^(\d+) עד (\d+) מתוך (\d+) רשומות(?:\s*\(מסונן מסך (\d+) רשומות\))?$/, function (_, s, e, t, max) {
            return 'Showing ' + s + ' to ' + e + ' of ' + t + ' entries' + (max ? ' (filtered from ' + max + ' total entries)' : '');
        }],
        [/^\(מסונן מסך (\d+) רשומות\)$/, '(filtered from $1 total entries)'],
        [/^יום ([א-ו]|ראשון|שני|שלישי|רביעי|חמישי|שישי)(?:\s+(.*))?$/, function (_, d, rest) {
            var dayMap = {
                'ראשון': 'Sunday', 'שני': 'Monday', 'שלישי': 'Tuesday',
                'רביעי': 'Wednesday', 'חמישי': 'Thursday', 'שישי': 'Friday',
                'א': 'Sunday', 'ב': 'Monday', 'ג': 'Tuesday',
                'ד': 'Wednesday', 'ה': 'Thursday', 'ו': 'Friday'
            };
            return (dayMap[d] || d) + (rest ? ' ' + rest : '');
        }],

        // Pre-requisite course tooltip not offered this semester
        [/^(\d{6,8}) - (.+?) \(לא מועבר בסמסטר\)$/, '$1 - $2 (Not offered this semester)'],

        // Histogram exam category with optional average grade (e.g. "מבחן מועד א': 74")
        [/^(מבחן מועד [אבג]'|סופי מועד [אבג]'|סופי)(\s*:\s*[\s\S]*)?$/, function (_, cat, rest) {
            var catMap = {
                "מבחן מועד א'": 'Exam Moed A',
                "סופי מועד א'": 'Final Moed A',
                "מבחן מועד ב'": 'Exam Moed B',
                "סופי מועד ב'": 'Final Moed B',
                "מבחן מועד ג'": 'Exam Moed C',
                "סופי מועד ג'": 'Final Moed C',
                'סופי': 'Final'
            };
            return (catMap[cat] || cat) + (rest || '');
        }],

        // Histogram semester dropdown summary format: "חורף 2025-2026    א' 76  ב' 66  סופי 77  ..."
        [/^(חורף \d{4}-\d{4}|אביב \d{4}|קיץ \d{4})([\s\S]*)$/, function (_, sem, rest) {
            var semEn = translatePhrase(sem);
            var restEn = rest
                .replace(/א'\s+/g, 'A: ')
                .replace(/ב'\s+/g, 'B: ')
                .replace(/ג'\s+/g, 'C: ')
                .replace(/סופי\s+/g, 'Final: ');
            return semEn + restEn;
        }],

        // Crawler metadata lines like "מרצה/מתרגל: ..."
        [/^(פקולטה|מסגרת לימודים|שם מקצוע|מספר מקצוע|נקודות|סילבוס|מקצועות קדם|מקצועות צמודים|מקצועות זהים|מקצועות ללא זיכוי נוסף \(מוכלים\)|מקצועות ללא זיכוי נוסף \(מכילים\)|מקצועות ללא זיכוי נוסף|אחראים|הערות|מועד א|מועד ב|מועד ג|בוחן מועד א|בוחן מועד ב|בוחן מועד ג|מרצה\/מתרגל|יום|שעה|בניין|חדר):(\s*[\s\S]*)$/, function (_, key, val) {
            var keyMap = {
                'פקולטה': 'Faculty',
                'מסגרת לימודים': 'Study Framework',
                'שם מקצוע': 'Course Name',
                'מספר מקצוע': 'Course Number',
                'נקודות': 'Credits',
                'סילבוס': 'Syllabus',
                'מקצועות קדם': 'Prerequisites',
                'מקצועות צמודים': 'Corequisites',
                'מקצועות זהים': 'Identical Courses',
                'מקצועות ללא זיכוי נוסף (מוכלים)': 'Overlapping (Included)',
                'מקצועות ללא זיכוי נוסף (מכילים)': 'Overlapping (Including)',
                'מקצועות ללא זיכוי נוסף': 'No Additional Credit',
                'אחראים': 'In Charge',
                'הערות': 'Notes',
                'מועד א': 'Moed A',
                'מועד ב': 'Moed B',
                'מועד ג': 'Moed C',
                'בוחן מועד א': 'Midterm A',
                'בוחן מועד ב': 'Midterm B',
                'בוחן מועד ג': 'Midterm C',
                'מרצה/מתרגל': 'Instructor',
                'יום': 'Day',
                'שעה': 'Time',
                'בניין': 'Building',
                'חדר': 'Room'
            };
            return (keyMap[key] || key) + ':' + val;
        }]
    ];

    var HEBREW_MONTHS = {
        'ינואר': 'January',
        'פברואר': 'February',
        'מרץ': 'March',
        'מרס': 'March',
        'אפריל': 'April',
        'מאי': 'May',
        'יוני': 'June',
        'יולי': 'July',
        'אוגוסט': 'August',
        'ספטמבר': 'September',
        'אוקטובר': 'October',
        'נובמבר': 'November',
        'דצמבר': 'December'
    };

    var HEBREW_DATE_RE = /(\d{1,2})\s+ב(ינואר|פברואר|מרץ|מרס|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר)\s+(\d{4})/g;

    function translateHebrewDates(str) {
        if (typeof str !== 'string' || !HEBREW_RE.test(str)) {
            return str;
        }
        return str.replace(HEBREW_DATE_RE, function (_, day, monthHeb, year) {
            return day + ' ' + (HEBREW_MONTHS[monthHeb] || monthHeb) + ' ' + year;
        });
    }

    function translatePhrase(input) {
        if (typeof input !== 'string' || !input) {
            return input;
        }
        if (!HEBREW_RE.test(input)) {
            return input;
        }
        var trimmed = input.trim();
        if (Object.prototype.hasOwnProperty.call(EXACT_MAP, trimmed)) {
            var leading = input.slice(0, input.indexOf(trimmed));
            var trailing = input.slice(input.indexOf(trimmed) + trimmed.length);
            return leading + EXACT_MAP[trimmed] + trailing;
        }
        for (var i = 0; i < REGEX_RULES.length; i++) {
            var rule = REGEX_RULES[i];
            if (rule[0].test(trimmed)) {
                var replaced = trimmed.replace(rule[0], rule[1]);
                if (replaced !== trimmed) {
                    var lead = input.slice(0, input.indexOf(trimmed));
                    var trail = input.slice(input.indexOf(trimmed) + trimmed.length);
                    return lead + replaced + trail;
                }
            }
        }
        var withDates = translateHebrewDates(input);
        if (withDates !== input) {
            return withDates;
        }
        return input;
    }

    function translateHtmlSnippet(html) {
        if (typeof html !== 'string' || !HEBREW_RE.test(html)) {
            return html;
        }
        var out = html;
        for (var i = 0; i < HTML_REPLACEMENTS.length; i++) {
            out = out.replace(HTML_REPLACEMENTS[i][0], HTML_REPLACEMENTS[i][1]);
        }
        // Only translate whole text segments between HTML tags, never substrings inside Hebrew words!
        out = out.replace(/>([^<]+)</g, function (_, textSegment) {
            if (!HEBREW_RE.test(textSegment)) {
                return '>' + textSegment + '<';
            }
            return '>' + translatePhrase(textSegment) + '<';
        });
        return out;
    }

    function translateTextNode(node, extraDict) {
        if (!node || node.nodeType !== 3) {
            return false;
        }
        var orig = node.nodeValue;
        if (!orig || !HEBREW_RE.test(orig)) {
            return false;
        }
        // Skip review text body nodes handled separately by review-translator
        var parent = node.parentElement;
        if (parent && parent.closest('.cf-en-review-managed, [data-cf-en-skip]')) {
            return false;
        }

        var next = translatePhrase(orig);
        if (next === orig && extraDict) {
            var trimmed = orig.trim();
            if (extraDict[trimmed]) {
                next = orig.replace(trimmed, extraDict[trimmed]);
            }
        }
        if (next !== orig) {
            node.nodeValue = next;
            return true;
        }
        return false;
    }

    function translateAttributes(el) {
        if (!el || el.nodeType !== 1) {
            return;
        }
        ['title', 'placeholder', 'data-original-title', 'data-intro', 'alt'].forEach(function (attr) {
            var val = el.getAttribute(attr);
            if (!val || !HEBREW_RE.test(val)) {
                return;
            }
            var next = translatePhrase(val);
            if (next === val && val.indexOf('<') !== -1) {
                next = translateHtmlSnippet(val);
            }
            if (next !== val) {
                el.setAttribute(attr, next);
            }
        });
    }

    function translateSubtree(rootEl, extraDict) {
        if (!rootEl) {
            return;
        }
        if (rootEl.nodeType === 1) {
            translateAttributes(rootEl);
            var attrsEls = rootEl.querySelectorAll('[title], [placeholder], [data-original-title], [data-intro], [alt]');
            for (var i = 0; i < attrsEls.length; i++) {
                translateAttributes(attrsEls[i]);
            }
        }
        var walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
        var nodes = [];
        var current;
        while ((current = walker.nextNode())) {
            if (current.parentElement && (current.parentElement.tagName === 'SCRIPT' || current.parentElement.tagName === 'STYLE' || current.parentElement.tagName === 'TEXTAREA')) {
                continue;
            }
            nodes.push(current);
        }
        for (var j = 0; j < nodes.length; j++) {
            translateTextNode(nodes[j], extraDict);
        }
    }

    var exported = {
        EXACT_MAP: EXACT_MAP,
        REGEX_RULES: REGEX_RULES,
        hasHebrew: hasHebrew,
        translateHebrewDates: translateHebrewDates,
        translatePhrase: translatePhrase,
        translateHtmlSnippet: translateHtmlSnippet,
        translateTextNode: translateTextNode,
        translateAttributes: translateAttributes,
        translateSubtree: translateSubtree
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else {
        root.CheeseForkI18n = exported;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this);
