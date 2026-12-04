/*
 * Select2 4.0.8 English locale shim for scans.cheesefork.cf (`language: 'he'`).
 * Loaded via declarativeNetRequest in place of select2/4.0.8/js/i18n/he.js.
 */
(function () {
    if (typeof jQuery === 'undefined' || !jQuery.fn || !jQuery.fn.select2 || !jQuery.fn.select2.amd) {
        return;
    }
    jQuery.fn.select2.amd.define('select2/i18n/he', [], function () {
        return {
            errorLoading: function () {
                return 'The results could not be loaded.';
            },
            inputTooLong: function (args) {
                var overChars = args.input.length - args.maximum;
                return 'Please delete ' + overChars + ' character' + (overChars === 1 ? '' : 's');
            },
            inputTooShort: function (args) {
                var remainingChars = args.minimum - args.input.length;
                return 'Please enter ' + remainingChars + ' or more characters';
            },
            loadingMore: function () {
                return 'Loading more results...';
            },
            maximumSelected: function (args) {
                return 'You can only select ' + args.maximum + ' item' + (args.maximum === 1 ? '' : 's');
            },
            noResults: function () {
                return 'No results found';
            },
            searching: function () {
                return 'Searching...';
            },
            removeAllItems: function () {
                return 'Remove all items';
            }
        };
    });
})();
