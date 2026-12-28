import { afterEach, beforeEach, vi } from 'vitest';
import { removeWindowListeners } from './helpers/extension.js';

// jsdom does not implement innerText; for the simplified fixtures it equals textContent
if (!('innerText' in HTMLElement.prototype)) {
    Object.defineProperty(HTMLElement.prototype, 'innerText', {
        configurable: true,
        get() {
            return this.textContent;
        },
        set(value) {
            this.textContent = value;
        },
    });
}

beforeEach(() => {
    // main.js starts endless timer loops; fake timers let tests drive them and clear them afterwards
    vi.useFakeTimers();
});

afterEach(() => {
    removeWindowListeners();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.title = '';
    localStorage.clear();
    history.replaceState(null, '', '/');
});
