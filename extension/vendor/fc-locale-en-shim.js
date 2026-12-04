/*
 * FullCalendar v3 & Moment.js English LTR shim for CheeseFork's `locale: 'he'`.
 * Loaded via declarativeNetRequest in place of modules/fullcalendar/locale/he.js.
 */
(function (factory) {
    if (typeof define === 'function' && define.amd) {
        define(['jquery', 'moment'], factory);
    } else if (typeof exports === 'object') {
        module.exports = factory(require('jquery'), require('moment'));
    } else {
        factory(window.jQuery, window.moment);
    }
})(function ($, moment) {
    'use strict';

    if (moment && typeof moment.defineLocale === 'function') {
        moment.defineLocale('he', {
            months: 'January_February_March_April_May_June_July_August_September_October_November_December'.split('_'),
            monthsShort: 'Jan_Feb_Mar_Apr_May_Jun_Jul_Aug_Sep_Oct_Nov_Dec'.split('_'),
            weekdays: 'Sunday_Monday_Tuesday_Wednesday_Thursday_Friday_Saturday'.split('_'),
            weekdaysShort: 'Sun_Mon_Tue_Wed_Thu_Fri_Sat'.split('_'),
            weekdaysMin: 'Su_Mo_Tu_We_Th_Fr_Sa'.split('_'),
            longDateFormat: {
                LT: 'HH:mm',
                LTS: 'HH:mm:ss',
                L: 'DD/MM/YYYY',
                LL: 'D MMMM YYYY',
                LLL: 'D MMMM YYYY HH:mm',
                LLLL: 'dddd, D MMMM YYYY HH:mm'
            },
            week: {
                dow: 0,
                doy: 6
            }
        });
    }

    if ($ && $.fullCalendar && typeof $.fullCalendar.locale === 'function') {
        $.fullCalendar.locale('he', {
            isRTL: false,
            firstDay: 0,
            buttonText: {
                month: 'Month',
                week: 'Week',
                day: 'Day',
                list: 'Agenda'
            },
            allDayText: 'All day',
            eventLimitText: 'more',
            noEventsMessage: 'No events to display'
        });
    }
});
