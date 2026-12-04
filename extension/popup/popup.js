'use strict';

document.addEventListener('DOMContentLoaded', function () {
    var elEnabled = document.getElementById('opt-enabled');
    var elAutoReviews = document.getElementById('opt-auto-reviews');
    var elShowOriginal = document.getElementById('opt-show-original');
    var elSemesters = document.getElementById('stat-semesters');
    var elActive = document.getElementById('stat-active');
    var btnReload = document.getElementById('btn-reload');

    chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, function (res) {
        var s = (res && res.settings) || { enabled: true, autoTranslateReviews: true, showOriginalToggle: true };
        elEnabled.checked = !!s.enabled;
        elAutoReviews.checked = !!s.autoTranslateReviews;
        elShowOriginal.checked = !!s.showOriginalToggle;
    });

    fetch(chrome.runtime.getURL('data/common_dict.json'))
        .then(function (r) { return r.json(); })
        .then(function (dict) {
            if (dict && Array.isArray(dict.bundledSemesters)) {
                elSemesters.textContent = dict.bundledSemesters.join(', ');
            }
        })
        .catch(function () {
            elSemesters.textContent = 'Pending build';
        });

    chrome.storage.local.get(['lastStats'], function (items) {
        if (items && items.lastStats && items.lastStats.semester) {
            elActive.textContent = items.lastStats.semester + ' (' + (items.lastStats.localizedCourses || 0) + ' courses)';
        }
    });

    function savePatch(patch) {
        chrome.runtime.sendMessage({ type: 'SET_SETTINGS', settings: patch });
    }

    elEnabled.addEventListener('change', function () {
        savePatch({ enabled: elEnabled.checked });
    });
    elAutoReviews.addEventListener('change', function () {
        savePatch({ autoTranslateReviews: elAutoReviews.checked });
    });
    elShowOriginal.addEventListener('change', function () {
        savePatch({ showOriginalToggle: elShowOriginal.checked });
    });

    btnReload.addEventListener('click', function () {
        if (chrome.tabs && chrome.tabs.query) {
            chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                if (tabs && tabs[0] && tabs[0].url && tabs[0].url.indexOf('cheesefork.cf') !== -1) {
                    chrome.tabs.reload(tabs[0].id);
                    window.close();
                } else {
                    window.open('https://cheesefork.cf/', '_blank');
                }
            });
        } else {
            window.open('https://cheesefork.cf/', '_blank');
        }
    });
});
