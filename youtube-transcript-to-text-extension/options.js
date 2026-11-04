const fontSizeInput = document.getElementById('transcript-font-size');
const saveButton = document.getElementById('save-button');
const statusElement = document.getElementById('status');

const transcriptFontSizeLSKey = 'transcriptFontSizeYtExt';
const statusMilliseconds = 1500;

let statusTimer = null;

function restoreOptions() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([transcriptFontSizeLSKey], (result) => {
            if (result && result[transcriptFontSizeLSKey]) {
                fontSizeInput.value = result[transcriptFontSizeLSKey];
            }
        });
    }
}

function saveOptions() {
    const value = fontSizeInput.value.trim();

    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
        return;
    }

    // an empty value restores the default font size
    if (!value) {
        chrome.storage.local.remove(transcriptFontSizeLSKey, () => {
            showStorageResult('Default font size restored.');
        });

        return;
    }

    if (!CSS.supports('font-size', value)) {
        showStatus('Not a CSS font size. Use, for example, 20px or 1.5rem.', true);

        return;
    }

    chrome.storage.local.set({ [transcriptFontSizeLSKey]: value }, () => {
        showStorageResult('Options saved.');
    });
}

/**
 * Shows the result of a chrome.storage write; call it from the write callback, where chrome.runtime.lastError is set.
 *
 * @param {string} successMessage
 */
function showStorageResult(successMessage) {
    const error = chrome.runtime?.lastError;

    if (error) {
        showStatus('Not saved: ' + error.message, true);

        return;
    }

    showStatus(successMessage);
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
