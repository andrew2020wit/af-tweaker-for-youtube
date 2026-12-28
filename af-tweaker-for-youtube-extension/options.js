const fontSizeInput = document.getElementById('transcript-font-size');
const saveButton = document.getElementById('save-button');
const statusElement = document.getElementById('status');

const transcriptFontSizeLSKey = 'transcriptFontSizeYtExt';
const statusMilliseconds = 1500;

// chrome.storage.local keys of the Shorts settings; shorts.js has the same keys and default values
const checkboxSettings = [
    { key: 'isShortsFullscreenButtonShown', elementId: 'shorts-fullscreen-button-shown', defaultValue: true },
    { key: 'isShortsSaveButtonHidden', elementId: 'shorts-save-button-hidden', defaultValue: false },
    { key: 'isShortsShareButtonHidden', elementId: 'shorts-share-button-hidden', defaultValue: false },
    { key: 'isShortsRemixButtonHidden', elementId: 'shorts-remix-button-hidden', defaultValue: false },
];

let statusTimer = null;

function restoreOptions() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        const keys = [transcriptFontSizeLSKey, ...checkboxSettings.map(setting => setting.key)];

        chrome.storage.local.get(keys, (result) => {
            if (result && result[transcriptFontSizeLSKey]) {
                fontSizeInput.value = result[transcriptFontSizeLSKey];
            }

            for (const setting of checkboxSettings) {
                document.getElementById(setting.elementId).checked = result?.[setting.key] ?? setting.defaultValue;
            }
        });
    }
}

function saveOptions() {
    const value = fontSizeInput.value.trim();

    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
        return;
    }

    const checkboxValues = Object.fromEntries(checkboxSettings.map(setting => {
        return [setting.key, document.getElementById(setting.elementId).checked];
    }));

    // an empty value restores the default font size
    if (!value) {
        chrome.storage.local.remove(transcriptFontSizeLSKey, () => {
            if (showStorageError()) {
                return;
            }

            saveItems(checkboxValues);
        });

        return;
    }

    if (!CSS.supports('font-size', value)) {
        showStatus('Not a CSS font size. Use, for example, 20px or 1.5rem.', true);

        return;
    }

    saveItems({ [transcriptFontSizeLSKey]: value, ...checkboxValues });
}

/**
 * @param {Record<string, string|boolean>} items
 */
function saveItems(items) {
    chrome.storage.local.set(items, () => {
        if (!showStorageError()) {
            showStatus('Options saved.');
        }
    });
}

/**
 * Shows the error of a chrome.storage write; call it from the write callback, where chrome.runtime.lastError is set.
 *
 * @returns {boolean} true if the write failed
 */
function showStorageError() {
    const error = chrome.runtime?.lastError;

    if (!error) {
        return false;
    }

    showStatus('Not saved: ' + error.message, true);

    return true;
}

/**
 * Shows a message next to the save button: a confirmation for 1.5 seconds, an error until the next save.
 *
 * @param {string} message
 * @param {boolean} [isError]
 */
function showStatus(message, isError = false) {
    if (!statusElement) {
        return;
    }

    clearTimeout(statusTimer);
    statusElement.textContent = message;
    statusElement.classList.toggle('error', isError);

    if (!isError) {
        statusTimer = setTimeout(() => {
            statusElement.textContent = '';
        }, statusMilliseconds);
    }
}

document.addEventListener('DOMContentLoaded', restoreOptions);
saveButton.addEventListener('click', saveOptions);
