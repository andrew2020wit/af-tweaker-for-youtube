/**
 * A minimal Chrome DevTools Protocol client: starts the installed Chrome with a separate profile and the extension,
 * without any npm packages.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const extensionPath = path.resolve(import.meta.dirname, '../af-tweaker-for-youtube-extension');
const chromePath = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

export const viewport = { width: 1280, height: 720, scale: 2 };

export const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** The commands go through a pipe: only then Chrome lets load an unpacked extension (Extensions.loadUnpacked). */
class Connection {
    #lastId = 0;
    #pendingCommands = new Map();
    #listeners = new Set();
    #input;

    constructor(input, output) {
        this.#input = input;
        let buffer = '';
        output.setEncoding('utf8');

        output.on('data', (chunk) => {
            const messages = (buffer + chunk).split('\0');
            buffer = messages.pop();

            for (const message of messages) {
                this.#handleMessage(JSON.parse(message));
            }
        });
    }

    #handleMessage(message) {
        if (!message.id) {
            for (const listener of this.#listeners) {
                listener(message);
            }

            return;
        }

        const pendingCommand = this.#pendingCommands.get(message.id);
        this.#pendingCommands.delete(message.id);

        if (message.error) {
            pendingCommand.reject(new Error(`${pendingCommand.method}: ${message.error.message}`));
        } else {
            pendingCommand.resolve(message.result);
        }
    }

    send(method, params = {}, sessionId = undefined) {
        this.#lastId++;
        const id = this.#lastId;

        return new Promise((resolve, reject) => {
            this.#pendingCommands.set(id, { method, resolve, reject });
            this.#input.write(JSON.stringify({ id, method, params, sessionId }) + '\0');
        });
    }

    addListener(listener) {
        this.#listeners.add(listener);
    }
}

export class Page {
    constructor(connection, sessionId, targetId) {
        this.connection = connection;
        this.sessionId = sessionId;
        this.targetId = targetId;
    }

    send(method, params) {
        return this.connection.send(method, params, this.sessionId);
    }

    on(method, listener) {
        this.connection.addListener((message) => {
            if (message.sessionId === this.sessionId && message.method === method) {
                listener(message.params);
            }
        });
    }

    /** Runs a function in the page; the arguments and the result go as JSON. */
    async evaluate(pageFunction, ...pageArguments) {
        const { result, exceptionDetails } = await this.send('Runtime.evaluate', {
            expression: `(${pageFunction})(...${JSON.stringify(pageArguments)})`,
            awaitPromise: true,
            returnByValue: true,
            userGesture: true,
        });

        if (exceptionDetails) {
            throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        }

        return result.value;
    }

    async waitFor(pageFunction, pageArguments = [], timeout = 20000) {
        const deadline = Date.now() + timeout;

        while (Date.now() < deadline) {
            const value = await this.evaluate(pageFunction, ...pageArguments).catch(() => undefined);

            if (value) {
                return value;
            }

            await wait(200);
        }

        throw new Error(`Timeout: ${pageFunction} ${JSON.stringify(pageArguments)}`);
    }

    waitForSelector(selector, timeout) {
        return this.waitFor((pageSelector) => !!document.querySelector(pageSelector), [selector], timeout);
    }

    async navigate(url) {
        await this.send('Page.navigate', { url });
        await wait(1000);
    }

    async screenshot() {
        const { data } = await this.send('Page.captureScreenshot', { format: 'png' });

        return Buffer.from(data, 'base64');
    }
}

/** Starts headless Chrome with a new temporary profile, which is deleted on close(). */
export const startBrowser = async () => {
    const profilePath = fs.mkdtempSync(path.join(os.tmpdir(), 'af-tweaker-guide-'));

    const chromeProcess = spawn(chromePath, [
        '--headless=new',
        '--remote-debugging-pipe',
        '--enable-unsafe-extension-debugging',
        `--user-data-dir=${profilePath}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--lang=en-US',
        '--mute-audio',
        '--hide-scrollbars',
        // the size of the page in fullscreen; 800x600 by default in headless Chrome
        `--screen-info={${viewport.width * viewport.scale}x${viewport.height * viewport.scale} devicePixelRatio=${viewport.scale}}`,
        `--window-size=${viewport.width},${viewport.height}`,
        // without it the recorded frames are not scaled, whatever the emulated device scale is
        `--force-device-scale-factor=${viewport.scale}`,
        'about:blank',
    ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

    const connection = new Connection(chromeProcess.stdio[3], chromeProcess.stdio[4]);
    const { id: extensionId } = await connection.send('Extensions.loadUnpacked', { path: extensionPath });

    const attach = async (targetId) => {
        const { sessionId } = await connection.send('Target.attachToTarget', { targetId, flatten: true });
        const page = new Page(connection, sessionId, targetId);
        await page.send('Page.enable');
        await page.send('Runtime.enable');

        await page.send('Emulation.setDeviceMetricsOverride', {
            width: viewport.width,
            height: viewport.height,
            deviceScaleFactor: viewport.scale,
            mobile: false,
        });

        return page;
    };

    return {
        extensionId,
        connection,
        attach,

        async openPage(url = 'about:blank') {
            const { targetId } = await connection.send('Target.createTarget', { url });

            return attach(targetId);
        },

        async getPageTargets() {
            const { targetInfos } = await connection.send('Target.getTargets');

            return targetInfos.filter((targetInfo) => targetInfo.type === 'page');
        },

        async close() {
            const exit = new Promise((resolve) => chromeProcess.once('exit', resolve));
            await connection.send('Browser.close').catch(() => undefined);
            await exit;

            // the child processes of Chrome hold the files a little longer
            fs.rmSync(profilePath, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
        },
    };
};
