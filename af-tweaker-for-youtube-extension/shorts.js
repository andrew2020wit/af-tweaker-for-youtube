// Everything for YouTube Shorts (/shorts/<id>) is in this file; main.js is for regular videos.
runAfTweakerForYoutubeShorts()

function runAfTweakerForYoutubeShorts() {
    const idPrefix = 'af-tweaker-for-youtube-shorts-';

    const buttonsElementId = idPrefix + 'buttons';
    const fullscreenButtonId = idPrefix + 'fullscreen';
    const doubleSpeedButtonId = idPrefix + 'double-speed';

    const normalSpeed = 1;
    const doubleSpeed = 2;
    const checkIntervalMilliseconds = 200;

    // chrome.storage.local keys with their default values; options.js has the same list
    const defaultSettings = {
        isShortsFullscreenButtonShown: true,
        isShortsSaveButtonHidden: false,
        isShortsShareButtonHidden: false,
        isShortsRemixButtonHidden: false,
    };

    // The labels of YouTube's buttons are localized, and their order varies (a Short that is an ad has a menu in place of "Remix"),
    // so "Share" and "Remix" are recognized by the start of their icon path. The icon of "Save" changes when the Short
    // is saved, but it is the only toggle button right in the bar ("Like" is inside an element of its own).
    const actionBarSelector = 'ytd-shorts reel-action-bar-view-model';
    const saveButtonSelector = `${actionBarSelector} > toggle-button-view-model`;
    const shareButtonSelector = `${actionBarSelector} > button-view-model:has(path[d^="M10 3.158V7.51c-5.428"])`;
    const remixButtonSelector = `${actionBarSelector} > button-view-model:has(path[d^="M10.564 1.095a11"])`;

    const buttonsHtml = `
        <button type="button" id="${fullscreenButtonId}" title="fullscreen" aria-label="fullscreen">
            <svg class="${idPrefix}enter-icon" xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px"><path d="M120-120v-200h80v120h120v80H120Zm520 0v-80h120v-120h80v200H640ZM120-640v-200h200v80H200v120h-80Zm640 0v-120H640v-80h200v200h-80Z"/></svg>
            <svg class="${idPrefix}exit-icon" xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px"><path d="M240-120v-120H120v-80h200v200h-80Zm400 0v-200h200v80H720v120h-80ZM120-640v-80h120v-120h80v200H120Zm520 0v-200h80v120h120v80H640Z"/></svg>
        </button>
        <button type="button" id="${doubleSpeedButtonId}" title="double speed for this video" aria-label="double speed for this video" aria-pressed="false">
            <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px"><path d="M200-280v-160q0-33 23.5-56.5T280-520h80v-80H200v-80h160q33 0 56.5 23.5T440-600v80q0 33-23.5 56.5T360-440h-80v80h160v80H200Zm280 0 120-200-120-200h80l80 133 80-133h80L680-480l120 200h-80l-80-133-80 133h-80Z"/></svg>
        </button>
    `;

    // the Short that plays at the double speed; null at the normal speed
    let doubleSpeedShort = null;
    // true from a Space press handled here to its release
    let isSpacePressHandled = false;

    /**
     * @returns {string|null} the id of the open Short; null on other pages
     */
    function getShortId() {
        return window.location.pathname.match(/^\/shorts\/([^/]+)/)?.[1] || null;
    }

    /**
     * @returns {HTMLVideoElement|null} YouTube has one Shorts player and loads every next Short into the same element
     */
    function getShortsVideo() {
        return document.querySelector('#shorts-player video');
    }

    /**
     * YouTube renders the action bar (the column with "Like") anew for every Short, so the buttons are added again.
     */
    function addButtons() {
        const actionBar = document.querySelector(actionBarSelector);

        if (!actionBar || document.getElementById(buttonsElementId)) {
            return;
        }

        const buttonsElement = document.createElement('div');

        buttonsElement.id = buttonsElementId;
        buttonsElement.insertAdjacentHTML('beforeend', buttonsHtml);
        actionBar.prepend(buttonsElement);

        document.getElementById(fullscreenButtonId).addEventListener('click', () => {
            toggleFullscreen();
        });

        document.getElementById(doubleSpeedButtonId).addEventListener('click', () => {
            toggleDoubleSpeed();
        });

        updateDoubleSpeedButton();
    }

    /**
     * The whole document goes fullscreen, not the player: YouTube then turns on its own fullscreen layout of Shorts,
     * where the buttons, the comments and the switch to the next Short keep working.
     */
    function toggleFullscreen() {
        const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

        change.catch(error => {
            console.error('AF Tweaker for YouTube: toggleFullscreen:', error);
        });
    }

    function toggleDoubleSpeed() {
        const video = getShortsVideo();

        if (doubleSpeedShort) {
            resetSpeed();
        } else if (video) {
            doubleSpeedShort = {id: getShortId(), source: video.currentSrc};
            video.playbackRate = doubleSpeed;
            updateDoubleSpeedButton();
        }
    }

    function resetSpeed() {
        const video = getShortsVideo();

        doubleSpeedShort = null;

        if (video?.playbackRate === doubleSpeed) {
            video.playbackRate = normalSpeed;
        }

        updateDoubleSpeedButton();
    }

    /**
     * Keeps the double speed while the same Short plays and drops it when another one opens.
     */
    function checkDoubleSpeed() {
        if (!doubleSpeedShort) {
            return;
        }

        const video = getShortsVideo();

        // the player gets the next Short a moment before the URL changes, so the source is compared too
        if (!video || doubleSpeedShort.id !== getShortId() || doubleSpeedShort.source !== video.currentSrc) {
            resetSpeed();
        } else if (video.playbackRate !== doubleSpeed) {
            video.playbackRate = doubleSpeed;
        }
    }

    function updateDoubleSpeedButton() {
        document.getElementById(doubleSpeedButtonId)?.setAttribute('aria-pressed', String(!!doubleSpeedShort));
    }

    /**
     * @param {KeyboardEvent} event
     * @returns {boolean} true if the key goes to a text field, or to a dialog or a menu opened over the Short
     */
    function isKeyForOtherElement(event) {
        const target = event.composedPath()[0];

        return target instanceof Element
            && !!target.closest('input:not([type=range]), textarea, select, [contenteditable]:not([contenteditable=false]), ytd-popup-container, [role=dialog]');
    }

    /**
     * Space plays and pauses the Short, also when a button has the focus after a click: Space would press that button again.
     *
     * @param {KeyboardEvent} event
     */
    function handleKeydown(event) {
        const hasModifier = event.ctrlKey || event.altKey || event.metaKey || event.shiftKey;
        const video = getShortsVideo();

        if (event.key !== ' ' || hasModifier || !getShortId() || !video || isKeyForOtherElement(event)) {
            return;
        }

        event.preventDefault();
        event.stopImmediatePropagation();
        isSpacePressHandled = true;

        if (!event.repeat) {
            togglePlayback(video);
        }
    }

    /**
     * Firefox presses the focused button on the release of Space, so the release is handled too.
     *
     * @param {KeyboardEvent} event
     */
    function handleKeyup(event) {
        if (event.key !== ' ' || !isSpacePressHandled) {
            return;
        }

        isSpacePressHandled = false;
        event.preventDefault();
        event.stopImmediatePropagation();
    }

    /**
     * @param {HTMLVideoElement} video
     */
    function togglePlayback(video) {
        if (!video.paused) {
            video.pause();

            return;
        }

        video.play().catch(error => {
            // for example, the Short was switched before it started to play
            console.warn('AF Tweaker for YouTube: togglePlayback:', error);
        });
    }

    function addStyles() {
        const buttonsStyle = document.createElement('style');
        const hiddenButtonsStyle = document.createElement('style');
        const settings = {...defaultSettings};

        buttonsStyle.textContent = `
            #${buttonsElementId} button {
                display: flex;
                align-items: center;
                justify-content: center;
                width: 48px;
                height: 48px;
                margin: 0 0 12px;
                padding: 0;
                border: none;
                border-radius: 50%;
                cursor: pointer;
                color: #0f0f0f;
                fill: currentcolor;
                background-color: rgb(0 0 0 / 0.05);
            }

            #${buttonsElementId} button:hover {
                background-color: rgb(0 0 0 / 0.1);
            }

            html[dark] #${buttonsElementId} button {
                color: #f1f1f1;
                background-color: rgb(255 255 255 / 0.1);
            }

            html[dark] #${buttonsElementId} button:hover {
                background-color: rgb(255 255 255 / 0.2);
            }

            #${buttonsElementId} button[aria-pressed=true],
            html[dark] #${buttonsElementId} button[aria-pressed=true] {
                background-color: hsl(100 16% 45% / 0.47);
            }

            :root:not(:fullscreen) .${idPrefix}exit-icon,
            :root:fullscreen .${idPrefix}enter-icon {
                display: none;
            }
        `;

        const updateHiddenButtonsStyle = () => {
            const selectors = [
                !settings.isShortsFullscreenButtonShown && `#${fullscreenButtonId}`,
                settings.isShortsSaveButtonHidden && saveButtonSelector,
                settings.isShortsShareButtonHidden && shareButtonSelector,
                settings.isShortsRemixButtonHidden && remixButtonSelector,
            ].filter(selector => selector);

            hiddenButtonsStyle.textContent = selectors.map(selector => `${selector} { display: none !important; }`).join('\n');
        };

        document.head.append(buttonsStyle, hiddenButtonsStyle);

        if (typeof chrome === 'undefined' || !chrome.storage?.local) {
            return;
        }

        chrome.storage.local.get(Object.keys(defaultSettings), (result) => {
            Object.assign(settings, result);
            updateHiddenButtonsStyle();
        });

        chrome.storage.onChanged?.addListener((changes, areaName) => {
            if (areaName !== 'local') {
                return;
            }

            for (const key of Object.keys(defaultSettings)) {
                if (changes[key]) {
                    settings[key] = changes[key].newValue ?? defaultSettings[key];
                }
            }

            updateHiddenButtonsStyle();
        });
    }

    addStyles();
    // the buttons of the previous copy of the script, which Firefox leaves in the open tabs after an update
    document.getElementById(buttonsElementId)?.remove();

    setInterval(() => {
        checkDoubleSpeed();
        addButtons();
    }, checkIntervalMilliseconds);

    // on window in the capture phase, to come before YouTube's own handlers
    window.addEventListener('keydown', handleKeydown, true);
    window.addEventListener('keyup', handleKeyup, true);
}
