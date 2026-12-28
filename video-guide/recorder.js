/** Records a scene: the frames of the page, the captions' times, and visible mouse and keyboard actions. */
import fs from 'node:fs';
import path from 'node:path';
import { wait } from './browser.js';

const frameQuality = 88;

/** Runs in the page: headless Chrome draws no cursor, so it is drawn here, with clicks and pressed keys. */
const showInput = () => {
    if (window.isGuideInputShown || window.top !== window) {
        return;
    }

    window.isGuideInputShown = true;

    const svgNamespace = 'http://www.w3.org/2000/svg';
    const cursor = document.createElementNS(svgNamespace, 'svg');
    cursor.setAttribute('viewBox', '0 0 24 24');
    cursor.style.cssText = 'position:fixed;left:0;top:0;width:30px;height:30px;z-index:2147483647;pointer-events:none;'
        + 'filter:drop-shadow(0 1px 2px rgba(0,0,0,.5));transform:translate(-100px,-100px)';

    const cursorPath = document.createElementNS(svgNamespace, 'path');
    cursorPath.setAttribute('d', 'M3 2v17l4.6-4.2 2.9 6.7 3-1.3-2.9-6.6H17z');
    cursorPath.setAttribute('fill', '#111');
    cursorPath.setAttribute('stroke', '#fff');
    cursorPath.setAttribute('stroke-width', '1.4');
    cursor.append(cursorPath);

    const keycap = document.createElement('div');
    keycap.style.cssText = 'position:fixed;left:50%;bottom:36px;transform:translateX(-50%);z-index:2147483647;pointer-events:none;'
        + 'padding:12px 64px;border-radius:10px;background:#111d;color:#fff;font:600 22px "Segoe UI",sans-serif;'
        + 'border:2px solid #fff9;box-shadow:0 4px 14px #0008;opacity:0;transition:opacity .15s';

    // YouTube replaces parts of the page, but not the children of <html>
    const attach = () => document.documentElement.append(cursor, keycap);

    if (document.documentElement) {
        attach();
    } else {
        document.addEventListener('DOMContentLoaded', attach);
    }

    const options = { capture: true, passive: true };

    window.addEventListener('mousemove', (event) => {
        cursor.style.transform = `translate(${event.clientX - 4}px,${event.clientY - 3}px)`;
    }, options);

    window.addEventListener('mousedown', (event) => {
        const ripple = document.createElement('div');
        ripple.style.cssText = `position:fixed;left:${event.clientX - 24}px;top:${event.clientY - 24}px;width:48px;height:48px;`
            + 'border-radius:50%;background:#ff003366;border:2px solid #f03;box-sizing:border-box;z-index:2147483646;pointer-events:none';
        document.documentElement.append(ripple);

        ripple.animate([{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(1.2)', opacity: 0 }], { duration: 600 })
            .onfinish = () => ripple.remove();
    }, options);

    let keycapTimer;

    window.addEventListener('keydown', (event) => {
        const label = { Space: 'Space' }[event.code];

        if (!label || event.target.matches?.('input')) {
            return;
        }

        keycap.textContent = label;
        keycap.style.opacity = '1';
        clearTimeout(keycapTimer);
        keycapTimer = setTimeout(() => {
            keycap.style.opacity = '0';
        }, 700);
    }, options);
};

/** Recommended videos and ads are blurred, since the guide is to be published; hiding them would leave gaps in the rows. */
const pageStyle = `
    ytd-rich-item-renderer > *, #related #items > * { filter: blur(16px); }
    #related ytd-ad-slot-renderer, #player-ads, #masthead-ad { display: none !important; }
`;

export const addPageStyle = (css) => {
    const add = () => {
        const style = document.createElement('style');
        style.textContent = css;
        document.documentElement.append(style);
    };

    if (document.documentElement) {
        add();
    } else {
        document.addEventListener('DOMContentLoaded', add);
    }
};

export class Recorder {
    #browser;
    #directory;
    #frames = [];
    #steps = [];
    #mouse = { x: 640, y: 420 };
    #recordedPage;
    #recordedTime = 0;
    #startTime;
    page;

    constructor(browser, directory) {
        this.#browser = browser;
        this.#directory = directory;
        fs.rmSync(directory, { recursive: true, force: true });
        fs.mkdirSync(path.join(directory, 'frames'), { recursive: true });
    }

    async usePage(page) {
        this.page = page;
        await page.send('Page.setBypassCSP', { enabled: true });

        const scripts = [`(${showInput})()`, `(${addPageStyle})(${JSON.stringify(pageStyle)})`];

        for (const script of scripts) {
            await page.send('Page.addScriptToEvaluateOnNewDocument', { source: script });
            await page.send('Runtime.evaluate', { expression: script });
        }

        page.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
            page.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);

            if (this.#recordedPage !== page) {
                return;
            }

            // the time of the first frame after a pause can be a little earlier than the start
            const previousTime = this.#frames.at(-1)?.time ?? 0;
            const time = Math.max(this.#recordedTime + metadata.timestamp - this.#startTime, this.#recordedTime, previousTime);
            const file = `frames/${String(this.#frames.length).padStart(5, '0')}.jpg`;
            this.#frames.push({ file, time });
            fs.writeFileSync(path.join(this.#directory, file), Buffer.from(data, 'base64'));
        });
    }

    /** What happens between pause() and start(), such as page loading, is cut out. */
    async start() {
        await this.page.send('Page.bringToFront');
        await this.#moveMouseTo(this.#mouse, 1);
        await wait(150);
        this.#startTime = Date.now() / 1000;
        this.#recordedPage = this.page;
        await this.page.send('Page.startScreencast', { format: 'jpeg', quality: frameQuality });
    }

    async pause() {
        await this.#recordedPage.send('Page.stopScreencast');
        this.#recordedTime = this.#getTime();
        this.#recordedPage = undefined;
    }

    #getTime() {
        return this.#recordedPage ? this.#recordedTime + Date.now() / 1000 - this.#startTime : this.#recordedTime;
    }

    /** Starts a caption; zoom: { selector, scale } or { x, y, scale } is what the picture is centered on. */
    async step(name, zoom = undefined) {
        const center = zoom?.selector ? await this.#getCenter(zoom.selector) : zoom;
        this.#steps.push({ name, time: this.#getTime(), zoom: zoom && { x: center.x, y: center.y, scale: zoom.scale } });
    }

    #getCenter(selector) {
        return this.page.waitFor((pageSelector) => {
            const rectangle = [...document.querySelectorAll(pageSelector)]
                .map((element) => element.getBoundingClientRect())
                .find(({ width, top, bottom }) => width && bottom > 0 && top < innerHeight);

            return rectangle && { x: rectangle.x + rectangle.width / 2, y: rectangle.y + rectangle.height / 2 };
        }, [selector]);
    }

    async #moveMouseTo({ x, y }, duration = 700) {
        const start = this.#mouse;
        const startTime = Date.now();
        let progress = 0;

        while (progress < 1) {
            progress = Math.min((Date.now() - startTime) / duration, 1);
            const eased = progress * progress * (3 - 2 * progress);

            await this.page.send('Input.dispatchMouseEvent', {
                type: 'mouseMoved',
                x: start.x + (x - start.x) * eased,
                y: start.y + (y - start.y) * eased,
            });

            await wait(12);
        }

        this.#mouse = { x, y };
    }

    async hover(selector, duration) {
        await this.#moveMouseTo(await this.#getCenter(selector), duration);
    }

    moveMouse(x, y, duration) {
        return this.#moveMouseTo({ x, y }, duration);
    }

    async click(selector) {
        await this.hover(selector);
        await wait(250);

        for (const type of ['mousePressed', 'mouseReleased']) {
            await this.page.send('Input.dispatchMouseEvent', { type, ...this.#mouse, button: 'left', clickCount: 1 });
        }
    }

    async press(code) {
        const key = { Space: { key: ' ', text: ' ', windowsVirtualKeyCode: 32 } }[code];

        await this.page.send('Input.dispatchKeyEvent', { type: 'keyDown', code, ...key });
        await wait(60);
        await this.page.send('Input.dispatchKeyEvent', { type: 'keyUp', code, ...key, text: undefined });
    }

    async type(text) {
        for (const character of text) {
            await this.page.send('Input.insertText', { text: character });
            await wait(130);
        }
    }

    async scroll(deltaY, count = 1) {
        for (let i = 0; i < count; i++) {
            await this.page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...this.#mouse, deltaX: 0, deltaY });
            await wait(30);
        }
    }

    save(data = {}) {
        const scene = { duration: this.#getTime(), steps: this.#steps, frames: this.#frames, data };
        fs.writeFileSync(path.join(this.#directory, 'scene.json'), JSON.stringify(scene, null, 2));

        return scene;
    }

    get browser() {
        return this.#browser;
    }

    get directory() {
        return this.#directory;
    }
}
