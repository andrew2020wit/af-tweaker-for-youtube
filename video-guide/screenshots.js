/**
 * Makes the screenshots for the Chrome Web Store on live YouTube: output/screenshots/*.png, 1280x800, 24-bit PNG.
 * node video-guide/screenshots.js
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { startBrowser, viewport, wait } from './browser.js';
import { addPageStyle } from './recorder.js';
import { button, mainVideoUrl, openVideo, otherChannelVideoUrl, shortsButton, shortsChannelUrl, transcriptSelector } from './youtube.js';

const execFilePromise = promisify(execFile);
const outputPath = path.join(import.meta.dirname, 'output/screenshots');
const size = { width: 1280, height: 800 };

// other people's recommended videos, the playlist and ads are not shown
const pageStyle = '#related, #player-ads, ytd-ad-slot-renderer { visibility: hidden !important; } ytd-playlist-panel-renderer { display: none !important; }';

const clickButton = (page, selector) => page.evaluate((pageSelector) => document.querySelector(pageSelector).click(), selector);

const escapeHtml = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

/** @returns {Promise<string>} a data URL; the clip is in CSS pixels, its scale is on top of the scale of the page */
const capture = async (page, clip = { x: 0, y: 0, width: viewport.width, height: viewport.height }, scale = 1) => {
    const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale } });

    return `data:image/png;base64,${data}`;
};

const getRectangle = (page, selector) => page.evaluate((pageSelector) => {
    const { x, y, width, height } = document.querySelector(pageSelector).getBoundingClientRect();

    return { x, y, width, height };
}, selector);

/** Captures one row of icons, each in a square of the same size, so that labels can be put under them. */
const captureIcons = async (page, selectors, iconSize) => {
    const images = [];

    for (const selector of selectors) {
        const { x, y, width, height } = await getRectangle(page, selector);
        const clip = { x: x + (width - iconSize) / 2, y: y + (height - iconSize) / 2, width: iconSize, height: iconSize };
        images.push(await capture(page, clip, 2));
    }

    return images;
};

const openPage = async (browser) => {
    const page = await browser.openPage();
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${addPageStyle})(${JSON.stringify(pageStyle)})` });

    return page;
};

const captures = {
    async video(browser) {
        const downloadPath = path.join(outputPath, 'download');
        await browser.connection.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath });
        await browser.connection.send('Browser.grantPermissions', { permissions: ['clipboardReadWrite'] });

        const page = await openPage(browser);
        const pageUrl = `${mainVideoUrl}&list=PLiuUQ9asub3Ta8mqP5LNiOhOygRzue8kN&index=2&t=2s`;
        await openVideo(page, pageUrl);
        await page.evaluate(() => document.querySelector('#movie_player').setPlaybackQualityRange?.('hd1080', 'hd1080'));
        await clickButton(page, button('reload'));
        await page.waitForSelector(transcriptSelector);
        // the player hides its controls and switches to the chosen quality
        await wait(7000);

        const watchPage = await capture(page);
        const names = ['reload', 'reload-with-chapters', 'new-tab', 'download', 'copy-url', 'single-speed', '1-5-speed', 'double-speed'];
        const icons = await captureIcons(page, names.map(button), 30);

        await clickButton(page, button('copy-url'));
        await wait(300);
        const copiedUrl = await page.evaluate(() => navigator.clipboard.readText());

        await clickButton(page, button('reload-with-chapters'));
        await page.waitForSelector('ytd-engagement-panel-section-list-renderer[target-id$=-chapters][visibility$=EXPANDED]');
        await wait(1500);
        const chaptersPage = await capture(page);

        await clickButton(page, button('download'));
        await wait(2000);
        const fileName = fs.readdirSync(downloadPath).find((name) => name.endsWith('.md'));
        const markdown = fs.readFileSync(path.join(downloadPath, fileName), 'utf8');

        const oldTargets = await browser.getPageTargets();
        await clickButton(page, button('new-tab'));
        await wait(1000);
        const newTarget = (await browser.getPageTargets()).find(({ targetId }) => !oldTargets.some((target) => target.targetId === targetId));
        const newTab = await browser.attach(newTarget.targetId);
        await newTab.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 720, deviceScaleFactor: viewport.scale, mobile: false });
        await wait(700);
        const transcriptPage = await capture(newTab, { x: 0, y: 0, width: 640, height: 720 });

        return { watchPage, icons, pageUrl, copiedUrl, chaptersPage, fileName, markdown, transcriptPage };
    },

    async speed(browser) {
        const page = await openPage(browser);

        const captureHeader = async () => {
            // the clip would cut the like button
            await page.evaluate(() => document.querySelector('ytd-watch-metadata #actions').style.setProperty('visibility', 'hidden'));
            const { y } = await getRectangle(page, button('buttons'));

            return capture(page, { x: 16, y: y - 6, width: 640, height: 122 });
        };

        await openVideo(page, mainVideoUrl);
        await clickButton(page, button('double-speed'));
        await wait(1000);
        const firstChannel = await captureHeader();
        await openVideo(page, otherChannelVideoUrl);
        await wait(1000);

        return { firstChannel, otherChannel: await captureHeader() };
    },

    async shorts(browser) {
        const page = await openPage(browser);
        await page.navigate(shortsChannelUrl);
        await page.waitForSelector('ytd-rich-item-renderer a[href^="/shorts/"]');
        await wait(1000);
        await page.evaluate(() => document.querySelectorAll('ytd-rich-item-renderer a[href^="/shorts/"]')[0].click());
        await page.waitForSelector(shortsButton('double-speed'));
        await page.waitFor(() => document.querySelector('#shorts-player video').currentTime > 3);
        await clickButton(page, shortsButton('double-speed'));
        await wait(600);

        return {
            shortsPage: await capture(page),
            shortsIcons: await captureIcons(page, [shortsButton('fullscreen'), shortsButton('double-speed')], 56),
        };
    },
};

const style = `
    * { box-sizing: border-box; }
    body { margin: 0; width: ${size.width}px; height: ${size.height}px; overflow: hidden; background: #14171f; color: #fff; font-family: "Segoe UI", sans-serif; }
    h1 { margin: 0; height: 80px; display: flex; align-items: center; justify-content: center; font-size: 34px; font-weight: 600; }
    .page { position: absolute; left: 0; top: 80px; width: 1280px; height: 720px; }
    .callout { position: absolute; background: #fff; color: #111; border-radius: 20px; box-shadow: 0 10px 50px #000b; border: 3px solid #ff0033; }
    .icons { left: 60px; right: 60px; top: 380px; padding: 22px 20px 20px; display: flex; }
    .icon { flex: 1; text-align: center; font-size: 19px; font-weight: 600; line-height: 1.2; }
    .icon img { display: block; width: 92px; margin: 0 auto 8px; }
    .icon.speed { flex: 3; }
    .icon.speed div { display: flex; justify-content: space-around; }
    .shorts-icons { left: 60px; top: 220px; padding: 26px 36px; }
    .shorts-icons div { display: flex; align-items: center; gap: 22px; font-size: 26px; font-weight: 600; margin: 8px 0; }
    .shorts-icons img { width: 92px; }
    .shorts-icons p { margin: 14px 0 0; font-size: 21px; color: #444; line-height: 1.5; }
    .half { position: absolute; top: 80px; width: 624px; height: 704px; overflow: hidden; border-radius: 12px; background: #fff; color: #222; }
    .half img { width: 624px; display: block; }
    .label { height: 44px; display: flex; align-items: center; padding: 0 20px; background: #dfe3ea; color: #222; font-size: 19px; font-weight: 600; }
    pre { margin: 0; padding: 14px 20px; font: 15px/1.45 Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
    .markdown-heading { color: #b3002d; font-weight: 700; }
    .markdown-link { color: #0a58ca; }
    .cards { padding: 10px 60px 0; display: flex; flex-direction: column; gap: 18px; }
    .card { background: #fff; color: #111; border-radius: 16px; overflow: hidden; }
    .card.channel { height: 256px; display: flex; align-items: center; }
    .card.channel img { width: 920px; margin-left: 24px; }
    .card.channel b { flex: 1; text-align: center; font-size: 60px; color: #2e7d32; }
    .card.channel b small { display: block; font-size: 20px; color: #444; font-weight: 600; }
    .card.url { padding: 26px 28px; font: 19px/1.8 Consolas, monospace; }
    .removed { color: #c62828; text-decoration: line-through; }
    .kept { color: #2e7d32; font-weight: 700; }
`;

const makeMarkdownHtml = (markdown) => markdown.split('\n').slice(0, 60).map((line) => {
    const className = { '#': 'markdown-heading', '[': 'markdown-link' }[line[0]] ?? '';

    return `<span class="${className}">${escapeHtml(line)}</span>`;
}).join('\n');

const makeScreenshots = (data) => {
    const iconLabels = ['Load transcript', 'Load with chapters', 'Read in a new tab', 'Save as Markdown', 'Copy clean link'];
    const icons = iconLabels.map((label, index) => `<div class="icon"><img src="${data.icons[index]}">${label}</div>`).join('');
    const speedIcons = data.icons.slice(iconLabels.length).map((icon) => `<img src="${icon}">`).join('');

    return {
        '1-buttons': `<h1>Handy buttons right under the video</h1>
            <img class="page" src="${data.watchPage}">
            <div class="callout icons">${icons}<div class="icon speed"><div>${speedIcons}</div>Speed, remembered for each channel</div></div>`,

        '2-transcript-and-chapters': `<h1>Transcript and chapters with one click</h1><img class="page" src="${data.chaptersPage}">`,

        '3-export': `<h1>Read the transcript in a new tab or save it as a file</h1>
            <div class="half" style="left: 12px"><div class="label">New tab</div><img src="${data.transcriptPage}"></div>
            <div class="half" style="right: 12px"><div class="label">Markdown file</div><pre>${makeMarkdownHtml(data.markdown)}</pre></div>`,

        '4-speed-and-links': `<h1>Speed for each channel, clean video links</h1>
            <div class="cards">
                <div class="card channel"><img src="${data.firstChannel}"><b>2X<small>on this channel</small></b></div>
                <div class="card channel"><img src="${data.otherChannel}"><b>1X<small>on another one</small></b></div>
                <div class="card url">${escapeHtml(data.copiedUrl)}<span class="removed">${escapeHtml(data.pageUrl.slice(data.copiedUrl.length))}</span><br>
                    <span class="kept">${escapeHtml(data.copiedUrl)}</span></div>
            </div>`,

        '5-shorts': `<h1>More control over Shorts</h1>
            <img class="page" src="${data.shortsPage}">
            <div class="callout shorts-icons">
                <div><img src="${data.shortsIcons[0]}">Fullscreen</div>
                <div><img src="${data.shortsIcons[1]}">Double speed</div>
                <p>Space: play and pause<br>Hide Save, Share, Remix</p>
            </div>`,
    };
};

const runInBrowser = async (action) => {
    const browser = await startBrowser();

    try {
        return await action(browser);
    } finally {
        await browser.close();
    }
};

fs.rmSync(outputPath, { recursive: true, force: true });
fs.mkdirSync(path.join(outputPath, 'download'), { recursive: true });

const data = Object.assign({}, ...await Promise.all(Object.values(captures).map(runInBrowser)));

if (!data.pageUrl.startsWith(data.copiedUrl)) {
    throw new Error(`Unexpected copied link: ${data.copiedUrl}`);
}

await runInBrowser(async (browser) => {
    const page = await browser.openPage();
    await page.send('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor: 1, mobile: false });

    for (const [name, body] of Object.entries(makeScreenshots(data))) {
        await page.evaluate(async (html) => {
            document.documentElement.innerHTML = html;
            await Promise.all([...document.images].map((image) => image.decode()));
        }, `<head><style>${style}</style></head><body>${body}</body>`);

        const temporaryPath = path.join(outputPath, 'download', `${name}.png`);
        fs.writeFileSync(temporaryPath, await page.screenshot());
        // the store does not accept PNG with an alpha channel
        await execFilePromise('ffmpeg', ['-v', 'error', '-y', '-i', temporaryPath, '-pix_fmt', 'rgb24', path.join(outputPath, `${name}.png`)]);
    }
});

fs.rmSync(path.join(outputPath, 'download'), { recursive: true });
console.log(outputPath);
