/**
 * Records the scenes of the guide on live YouTube into output/scenes/.
 * node video-guide/record.js [scene...]
 */
import fs from 'node:fs';
import path from 'node:path';
import { startBrowser, wait } from './browser.js';
import { Recorder } from './recorder.js';

const outputPath = path.join(import.meta.dirname, 'output/scenes');
const parallelScenesCount = 3;
const attemptsCount = 10;

// videos of NASA and of the Blender Foundation; the main one has a transcript and chapters by the author:
// the extension does not export the chapters that YouTube generates itself
const mainVideoUrl = 'https://www.youtube.com/watch?v=Zezt6EsG9WE';
const otherChannelVideoUrl = 'https://www.youtube.com/watch?v=RTRF_VseX1k';
const shortsChannelUrl = 'https://www.youtube.com/@NASA/shorts';

const button = (name) => `#af-tweaker-for-youtube-${name}`;
const shortsButton = (name) => `#af-tweaker-for-youtube-shorts-${name}`;
const transcriptSelector = 'transcript-segment-view-model, ytd-transcript-segment-renderer';
const chaptersTabSelector = 'ytd-engagement-panel-section-list-renderer[visibility$=EXPANDED] #subheader button[role=tab][aria-selected=true]:first-child';
const rowZoom = { selector: button('buttons'), scale: 2 };

const openVideo = async (recorder, url) => {
    await recorder.page.navigate(url);
    await recorder.page.waitForSelector(button('buttons'));
    await recorder.page.waitForSelector('#button-container.ytd-video-description-transcript-section-renderer button');

    await recorder.page.waitFor(() => {
        const video = document.querySelector('#movie_player video');

        if (video.paused) {
            video.play();
        }

        return !document.querySelector('#movie_player.ad-showing') && video.currentTime > 1 && video.readyState > 2;
    }, [], 40000);
};

const loadTranscript = async (recorder) => {
    await recorder.page.evaluate((selector) => document.querySelector(selector).click(), button('reload'));
    await recorder.page.waitForSelector(transcriptSelector);
    await wait(1000);
};

const scenes = {
    async buttons(recorder) {
        await openVideo(recorder, mainVideoUrl);
        await recorder.start();
        await recorder.step('intro');
        await wait(3000);
        await recorder.step('row', rowZoom);
        await wait(700);

        for (const name of ['reload', 'reload-with-chapters', 'new-tab', 'download', 'copy-url', 'single-speed', '1-5-speed', 'double-speed']) {
            await recorder.hover(button(name), 350);
            await wait(250);
        }

        await wait(600);
    },

    async transcript(recorder) {
        // YouTube shows the panel with the chapters tab only to some visitors: the scene fails at once and is repeated with a new profile
        await openVideo(recorder, mainVideoUrl);
        await recorder.page.evaluate((selector) => document.querySelector(selector).click(), button('reload-with-chapters'));
        await recorder.page.waitForSelector(chaptersTabSelector, 5000);

        await openVideo(recorder, mainVideoUrl);
        await recorder.start();
        await recorder.step('load', rowZoom);
        await wait(1200);
        await recorder.click(button('reload'));
        await wait(700);
        await recorder.page.waitForSelector(transcriptSelector);
        await recorder.step('loaded');
        await wait(1000);
        await recorder.moveMouse(1080, 400);
        await recorder.scroll(40, 25);
        await wait(2000);

        await recorder.pause();
        await openVideo(recorder, mainVideoUrl);
        await recorder.start();
        await recorder.step('chapters', rowZoom);
        await wait(1500);
        await recorder.click(button('reload-with-chapters'));
        await recorder.page.waitForSelector(chaptersTabSelector);
        await wait(500);
        await recorder.step('chaptersLoaded');
        await wait(4000);
    },

    async newTab(recorder) {
        await openVideo(recorder, mainVideoUrl);
        await loadTranscript(recorder);
        const oldTargets = await recorder.browser.getPageTargets();
        await recorder.start();
        await recorder.step('open', rowZoom);
        await wait(1500);
        await recorder.click(button('new-tab'));
        await wait(300);
        await recorder.pause();

        const newTarget = (await recorder.browser.getPageTargets())
            .find(({ targetId }) => !oldTargets.some((oldTarget) => oldTarget.targetId === targetId));
        await recorder.usePage(await recorder.browser.attach(newTarget.targetId));
        await wait(700);
        await recorder.start();
        await recorder.step('page');
        await wait(2500);
        await recorder.click('.page-navigation li:nth-child(3) a');
        await wait(1500);
        await recorder.step('links');
        await recorder.scroll(30, 20);
        await wait(3000);
    },

    async markdown(recorder) {
        const downloadPath = path.join(recorder.directory, 'download');
        fs.mkdirSync(downloadPath);
        await recorder.browser.connection.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath });
        await openVideo(recorder, mainVideoUrl);
        await loadTranscript(recorder);
        await recorder.start();
        await recorder.step('download', rowZoom);
        await wait(1500);
        await recorder.click(button('download'));
        await wait(1500);

        const fileName = fs.readdirSync(downloadPath).find((name) => name.endsWith('.md'));

        return { fileName, markdown: fs.readFileSync(path.join(downloadPath, fileName), 'utf8') };
    },

    async copyUrl(recorder) {
        const url = `${mainVideoUrl}&list=PLiuUQ9asub3Ta8mqP5LNiOhOygRzue8kN&index=2&t=42s`;
        await recorder.browser.connection.send('Browser.grantPermissions', { permissions: ['clipboardReadWrite'] });
        await openVideo(recorder, url);
        await recorder.start();
        await recorder.step('copy', rowZoom);
        await wait(1500);
        await recorder.click(button('copy-url'));
        await wait(1500);

        return { url, copiedUrl: await recorder.page.evaluate(() => navigator.clipboard.readText()) };
    },

    async speed(recorder) {
        const getSpeed = () => recorder.page.evaluate(() => document.querySelector('#movie_player video').playbackRate);
        await openVideo(recorder, mainVideoUrl);
        await recorder.start();
        await recorder.step('set', rowZoom);
        await wait(1300);
        await recorder.click(button('double-speed'));
        await wait(2800);
        const speeds = [await getSpeed()];

        await recorder.pause();
        await openVideo(recorder, otherChannelVideoUrl);
        await recorder.start();
        await recorder.step('otherChannel', rowZoom);
        await wait(3500);
        speeds.push(await getSpeed());

        await recorder.pause();
        await openVideo(recorder, mainVideoUrl);
        await recorder.start();
        await recorder.step('restored', rowZoom);
        await wait(3800);
        speeds.push(await getSpeed());

        return { speeds };
    },

    async shorts(recorder) {
        const getSpeed = () => recorder.page.evaluate(() => document.querySelector('#shorts-player video').playbackRate);
        const isPaused = () => recorder.page.evaluate(() => document.querySelector('#shorts-player video').paused);
        await recorder.page.navigate(shortsChannelUrl);
        await recorder.page.waitForSelector('ytd-rich-item-renderer a[href^="/shorts/"]');
        await wait(1000);
        // opened from the channel page, the next Shorts are of the same channel
        await recorder.page.evaluate(() => document.querySelector('ytd-rich-item-renderer a[href^="/shorts/"]').click());
        await recorder.page.waitForSelector(shortsButton('double-speed'));
        await recorder.page.waitFor(() => document.querySelector('#shorts-player video').currentTime > 0.5);
        const urls = [await recorder.page.evaluate(() => location.pathname)];

        await recorder.start();
        await recorder.step('buttons', { selector: shortsButton('double-speed'), scale: 1.5 });
        await wait(2500);
        await recorder.step('speed', { selector: shortsButton('double-speed'), scale: 1.5 });
        await recorder.click(shortsButton('double-speed'));
        await wait(2000);
        const speeds = [await getSpeed()];
        await recorder.click('#navigation-button-down button');
        await recorder.page.waitFor((pathname) => location.pathname !== pathname, urls, 5000);
        await wait(2000);
        speeds.push(await getSpeed());
        urls.push(await recorder.page.evaluate(() => location.pathname));

        await recorder.step('space');
        await wait(500);
        await recorder.press('Space');
        await wait(1500);
        const pauses = [await isPaused()];
        await recorder.press('Space');
        await wait(1500);
        pauses.push(await isPaused());

        await recorder.step('fullscreen');
        await recorder.click(shortsButton('fullscreen'));
        await wait(3500);
        const isFullscreen = await recorder.page.evaluate(() => !!document.fullscreenElement);

        return { speeds, urls, pauses, isFullscreen };
    },

    async home(recorder) {
        // without the watch history, the home page of a signed-out user is empty
        for (const url of [mainVideoUrl, otherChannelVideoUrl]) {
            await openVideo(recorder, url);
            await wait(9000);
        }

        await recorder.page.navigate('https://www.youtube.com/');
        await recorder.page.waitForSelector('ytd-rich-grid-renderer ytd-rich-item-renderer img');
        await wait(4000);
        const getScroll = () => recorder.page.evaluate(() => Math.round(scrollY));
        const positions = [await getScroll()];
        // away from the videos: YouTube plays a preview under the cursor
        await recorder.moveMouse(36, 560, 1);
        await recorder.start();
        await recorder.step('scroll');
        await wait(1800);

        for (let i = 0; i < 4; i++) {
            if (i === 1) {
                await recorder.step('rows');
            }

            await recorder.press('Space');
            await wait(2300);
            positions.push(await getScroll());
        }

        return { positions };
    },

    async options(recorder) {
        await recorder.page.navigate(`chrome-extension://${recorder.browser.extensionId}/options.html`);
        await recorder.page.waitForSelector('#save-button');
        await recorder.start();
        await recorder.step('open');
        await wait(2800);
        await recorder.step('settings');
        await recorder.click('#transcript-font-size');
        await recorder.type('24px');
        await wait(300);
        await recorder.click('#shorts-share-button-hidden');
        await recorder.click('#shorts-remix-button-hidden');
        await wait(300);
        await recorder.click('#save-button');
        await wait(1300);
        const status = await recorder.page.evaluate(() => document.querySelector('#status').textContent);
        await wait(1200);

        return { status };
    },
};

const recordScene = async (name) => {
    const browser = await startBrowser();

    try {
        const recorder = new Recorder(browser, path.join(outputPath, name));
        await recorder.usePage(await browser.openPage());

        try {
            const data = await scenes[name](recorder);
            await recorder.pause();
            const scene = recorder.save(data);
            const { markdown, ...summary } = scene.data;
            const framesPerSecond = (scene.frames.length / scene.duration).toFixed(1);
            console.log(`${name}: ${scene.duration.toFixed(1)}s, ${framesPerSecond} fps`, JSON.stringify(summary));
        } catch (error) {
            fs.writeFileSync(path.join(recorder.directory, 'error.png'), await recorder.page.screenshot());
            throw error;
        }
    } finally {
        await browser.close();
    }
};

const requestedNames = process.argv.slice(2);
const queue = requestedNames.length ? requestedNames : Object.keys(scenes);

await Promise.all(Array.from({ length: parallelScenesCount }, async () => {
    while (queue.length) {
        const name = queue.shift();
        let isRecorded = false;

        for (let i = 1; i <= attemptsCount && !isRecorded; i++) {
            try {
                await recordScene(name);
                isRecorded = true;
            } catch (error) {
                console.error(`${name}, attempt ${i}: ${error.message}`);
            }
        }

        if (!isRecorded) {
            process.exitCode = 1;
        }
    }
}));
