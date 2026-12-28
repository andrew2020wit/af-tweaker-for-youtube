/**
 * Makes the videos from the recorded scenes: output/guide.<language>.mp4 and output/description.<language>.txt.
 * node video-guide/build.js [language...]
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { startBrowser, viewport } from './browser.js';
import { texts } from './texts.js';

const execFilePromise = promisify(execFile);

const outputPath = path.join(import.meta.dirname, 'output');
const iconPath = path.join(import.meta.dirname, '../af-tweaker-for-youtube-extension/icons/128-icon.png');
const parallelEncodingsCount = 4;
const framesPerSecond = 30;
const zoomSeconds = 0.7;
const fadeSeconds = 0.2;
// the same colors for the JPEG frames and the PNG cards: they are joined without encoding
const colorFilter = 'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p';
const footage = { x: 160, y: 24, width: 1600, height: 900 };

const chromeStoreUrl = 'https://chromewebstore.google.com/detail/save-youtube-transcript-a/cmahblfkoacaigpfdefeoapecbccogoo';
const firefoxUrl = 'https://addons.mozilla.org/firefox/addon/youtube-transcript-to-text/';

const escapeHtml = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

const readScene = (name) => JSON.parse(fs.readFileSync(path.join(outputPath, 'scenes', name, 'scene.json'), 'utf8'));

const style = `
    * { box-sizing: border-box; }
    body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #14171f; color: #fff; font-family: "Segoe UI", sans-serif; }
    .caption { position: absolute; left: 80px; right: 80px; top: 924px; height: 156px; display: flex; flex-direction: column;
        align-items: center; justify-content: center; text-align: center; }
    .heading { color: #ff5a6e; font-size: 24px; font-weight: 600; margin-bottom: 4px; }
    .text { font-size: 36px; line-height: 1.25; text-wrap: balance; }
    .footage { position: absolute; left: ${footage.x}px; top: ${footage.y}px; width: ${footage.width}px; height: ${footage.height}px; }
    .center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
    .icon { width: 176px; padding: 24px; border-radius: 36px; background: #fff; }
    h1 { font-size: 84px; margin: 36px 0 12px; }
    .subtitle { font-size: 38px; color: #c6cbd8; }
    .guide { margin-top: 48px; padding: 10px 32px; border-radius: 40px; background: #ff0033; font-size: 32px; font-weight: 600; }
    .editor { padding: 0; background: #fff; color: #222; border-radius: 12px; overflow: hidden; }
    .file-name { background: #e7e9ee; padding: 14px 28px; font-size: 22px; }
    pre { margin: 0; padding: 20px 28px; font: 22px/1.4 Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
    .markdown-heading { color: #b3002d; font-weight: 700; }
    .markdown-link { color: #0a58ca; }
    .urls { display: flex; flex-direction: column; justify-content: center; gap: 28px; }
    .url { background: #222734; border-radius: 16px; padding: 32px 44px; }
    .url small { display: block; font-size: 26px; color: #9aa3b8; margin-bottom: 12px; }
    .url code { font: 36px/1.4 Consolas, monospace; overflow-wrap: anywhere; }
    .removed { color: #ff7a8a; text-decoration: line-through; }
    .kept { color: #7ee2a0; }
    .store { font-size: 30px; margin-top: 30px; color: #c6cbd8; }
    .store b { display: block; color: #fff; font-size: 38px; }
    .trademark { position: absolute; bottom: 36px; left: 0; right: 0; text-align: center; font-size: 20px; color: #8b93a7; }
`;

const makeCaption = (sceneTexts, stepName) => `<div class="caption">
    <div class="heading">${escapeHtml(sceneTexts.heading)}</div>
    <div class="text">${escapeHtml(sceneTexts[stepName])}</div>
</div>`;

const iconHtml = `<img class="icon" src="data:image/png;base64,${fs.readFileSync(iconPath, 'base64')}">`;

const cards = {
    title: (language) => `<div class="center">
        ${iconHtml}
        <h1>${language.title}</h1>
        <div class="subtitle">${language.subtitle}</div>
        <div class="guide">${language.guide}</div>
    </div>`,

    markdown(language) {
        const { fileName, markdown } = readScene('markdown').data;

        const html = markdown.split('\n').slice(0, 60).map((line) => {
            const className = { '#': 'markdown-heading', '[': 'markdown-link' }[line[0]] ?? '';

            return `<span class="${className}">${escapeHtml(line)}</span>`;
        }).join('\n');

        return `<div class="footage editor"><div class="file-name">${escapeHtml(fileName)}</div><pre>${html}</pre></div>
            ${makeCaption(language.scenes.markdown, 'result')}`;
    },

    copyUrl(language) {
        const { url, copiedUrl } = readScene('copyUrl').data;

        if (!url.startsWith(copiedUrl)) {
            throw new Error(`Unexpected copied link: ${copiedUrl}`);
        }

        return `<div class="footage urls">
                <div class="url"><small>${language.pageAddress}</small>
                    <code>${escapeHtml(copiedUrl)}<span class="removed">${escapeHtml(url.slice(copiedUrl.length))}</span></code></div>
                <div class="url"><small>${language.copiedLink}</small><code class="kept">${escapeHtml(copiedUrl)}</code></div>
            </div>
            ${makeCaption(language.scenes.copyUrl, 'result')}`;
    },

    end: (language) => `<div class="center">
        ${iconHtml}
        <h1>${language.installTitle}</h1>
        <div class="subtitle">${language.installNote}</div>
        <div class="store"><b>Chrome Web Store</b>AF Tweaker for YouTube</div>
        <div class="store"><b>Firefox Add-ons</b>addons.mozilla.org/firefox/addon/youtube-transcript-to-text</div>
    </div>
    <div class="trademark">${language.trademark}</div>`,
};

/** The parts of the video in their order: recorded scenes and still cards; the chapters start at the parts named in texts.chapters. */
const parts = [
    { name: 'title', card: 'title', duration: 3.5 },
    { name: 'buttons', scene: 'buttons' },
    { name: 'transcript', scene: 'transcript' },
    { name: 'newTab', scene: 'newTab' },
    { name: 'markdown', scene: 'markdown' },
    { name: 'markdownResult', card: 'markdown', duration: 5.5 },
    { name: 'copyUrl', scene: 'copyUrl' },
    { name: 'copyUrlResult', card: 'copyUrl', duration: 5 },
    { name: 'speed', scene: 'speed' },
    { name: 'shorts', scene: 'shorts' },
    { name: 'home', scene: 'home' },
    { name: 'options', scene: 'options' },
    { name: 'end', card: 'end', duration: 6 },
];

const renderImages = async (languageName, directory) => {
    const language = texts[languageName];
    const browser = await startBrowser();

    try {
        const page = await browser.openPage();
        await page.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });

        const render = async (fileName, body) => {
            await page.evaluate(async (html) => {
                document.documentElement.innerHTML = html;
                await Promise.all([...document.images].map((image) => image.decode()));
            }, `<head><style>${style}</style></head><body>${body}</body>`);

            fs.writeFileSync(path.join(directory, `${fileName}.png`), await page.screenshot());
        };

        for (const { name, card, scene } of parts) {
            if (card) {
                await render(name, cards[card](language));
                continue;
            }

            for (const { name: stepName } of readScene(scene).steps) {
                await render(`${name}-${stepName}`, makeCaption(language.scenes[scene], stepName));
            }
        }
    } finally {
        await browser.close();
    }
};

/** A list for the concat demuxer of ffmpeg; the last file is repeated, otherwise its duration is ignored. */
const writeConcatList = (filePath, images) => {
    const lines = images.map(({ file, duration }) => `file '${file.replaceAll('\\', '/')}'\nduration ${duration.toFixed(4)}`);
    fs.writeFileSync(filePath, `${lines.join('\n')}\nfile '${images.at(-1).file.replaceAll('\\', '/')}'\n`);
};

/** An expression of ffmpeg that goes smoothly from value to value at the times of the steps. */
const makeExpression = (steps, getValue) => {
    let expression = String(getValue(steps[0]));

    for (let i = 1; i < steps.length; i++) {
        const difference = getValue(steps[i]) - getValue(steps[i - 1]);

        if (difference) {
            const progress = `clip((on/${framesPerSecond}-${steps[i].time.toFixed(3)})/${zoomSeconds},0,1)`;
            expression += `+(${difference.toFixed(5)})*(3-2*${progress})*pow(${progress},2)`;
        }
    }

    return expression;
};

const makeZoomFilter = (steps) => {
    const keyframes = steps.map(({ time, zoom }) => ({
        time,
        scale: zoom?.scale ?? 1,
        x: (zoom?.x ?? viewport.width / 2) / viewport.width,
        y: (zoom?.y ?? viewport.height / 2) / viewport.height,
    }));

    const x = `clip((${makeExpression(keyframes, (keyframe) => keyframe.x)})*iw-iw/zoom/2,0,iw-iw/zoom)`;
    const y = `clip((${makeExpression(keyframes, (keyframe) => keyframe.y)})*ih-ih/zoom/2,0,ih-ih/zoom)`;
    const zoom = makeExpression(keyframes, (keyframe) => keyframe.scale);

    return `zoompan=z='${zoom}':x='${x}':y='${y}':d=1:s=${footage.width}x${footage.height}:fps=${framesPerSecond}`;
};

const runFfmpeg = (ffmpegArguments) => execFilePromise('ffmpeg', ['-v', 'error', '-y', ...ffmpegArguments]);

/** ffmpeg silently drops a part of the scene when the size of the frames changes, for example, in fullscreen. */
const checkDuration = async (videoPath, expectedDuration) => {
    const { stdout } = await execFilePromise('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', videoPath]);

    if (Math.abs(Number(stdout) - expectedDuration) > 0.1) {
        throw new Error(`${videoPath}: ${stdout.trim()}s instead of ${expectedDuration.toFixed(2)}s`);
    }
};

/** In fullscreen the recorded frames are a little smaller; ffmpeg would restart its filters on them and lose a part of the scene. */
const normalizeFrames = async (scenePath, directory) => {
    fs.mkdirSync(directory);

    await runFfmpeg(['-start_number', '0', '-i', path.join(scenePath, 'frames/%05d.jpg'),
        '-vf', `scale=${viewport.width * viewport.scale}:${viewport.height * viewport.scale}`, '-fps_mode', 'passthrough',
        '-q:v', '2', '-start_number', '0', path.join(directory, '%05d.jpg')]);
};

const encodePart = async ({ name, scene: sceneName, duration }, directory) => {
    const videoPath = path.join(directory, `${name}.mp4`);
    const scene = sceneName && readScene(sceneName);
    const partDuration = scene?.duration ?? duration;

    const fade = `fade=t=in:d=${fadeSeconds},fade=t=out:st=${(partDuration - fadeSeconds).toFixed(3)}:d=${fadeSeconds}`;
    const encoding = ['-t', partDuration.toFixed(3), '-r', String(framesPerSecond), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
        '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-video_track_timescale', '15360', videoPath];

    if (!scene) {
        await runFfmpeg(['-loop', '1', '-framerate', String(framesPerSecond), '-i', path.join(directory, `${name}.png`),
            '-vf', `${fade},${colorFilter}`, ...encoding]);

        return { name, videoPath, duration: partDuration };
    }

    const scenePath = path.join(outputPath, 'scenes', sceneName);
    const framesListPath = path.join(directory, `${name}-frames.txt`);
    const captionsListPath = path.join(directory, `${name}-captions.txt`);

    const framesPath = path.join(directory, `${name}-frames`);
    await normalizeFrames(scenePath, framesPath);

    writeConcatList(framesListPath, scene.frames.map(({ file, time }, i) => ({
        file: path.join(framesPath, path.basename(file)),
        // the first frame comes a moment after the start
        duration: (scene.frames[i + 1]?.time ?? scene.duration) - (i ? time : 0),
    })));

    writeConcatList(captionsListPath, scene.steps.map(({ name: stepName, time }, i) => ({
        file: path.join(directory, `${name}-${stepName}.png`),
        duration: (scene.steps[i + 1]?.time ?? scene.duration) - (i ? time : 0),
    })));

    const filter = [
        `[0:v]fps=${framesPerSecond},${makeZoomFilter(scene.steps)},scale=in_range=pc:in_color_matrix=bt601,format=gbrp,setsar=1[footage]`,
        `[1:v]fps=${framesPerSecond},format=gbrp,setsar=1[captions]`,
        `[captions][footage]overlay=${footage.x}:${footage.y}:format=gbrp,${fade},${colorFilter}`,
    ].join(';');

    await runFfmpeg(['-f', 'concat', '-safe', '0', '-i', framesListPath, '-f', 'concat', '-safe', '0', '-i', captionsListPath,
        '-filter_complex', filter, ...encoding]);

    await checkDuration(videoPath, partDuration);
    fs.rmSync(framesPath, { recursive: true });

    return { name, videoPath, duration: partDuration };
};

const writeDescription = (languageName, encodedParts) => {
    const language = texts[languageName];
    const lines = [language.title, language.subtitle, '', `Chrome: ${chromeStoreUrl}`, `Firefox: ${firefoxUrl}`, ''];
    let time = 0;

    for (const { name, duration } of encodedParts) {
        if (language.chapters[name]) {
            // YouTube needs the first chapter to start at 0:00
            const seconds = name === 'buttons' ? 0 : Math.ceil(time);
            lines.push(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} ${language.chapters[name]}`);
        }

        time += duration;
    }

    lines.push('', language.trademark, '');
    fs.writeFileSync(path.join(outputPath, `description.${languageName}.txt`), lines.join('\n'));
};

const buildVideo = async (languageName) => {
    const directory = path.join(outputPath, 'parts', languageName);
    fs.rmSync(directory, { recursive: true, force: true });
    fs.mkdirSync(directory, { recursive: true });
    await renderImages(languageName, directory);

    const encodedParts = [];
    const queue = parts.map((part, index) => ({ part, index }));

    await Promise.all(Array.from({ length: parallelEncodingsCount }, async () => {
        while (queue.length) {
            const { part, index } = queue.shift();
            encodedParts[index] = await encodePart(part, directory);
        }
    }));

    const listPath = path.join(directory, 'parts.txt');
    fs.writeFileSync(listPath, encodedParts.map(({ videoPath }) => `file '${videoPath.replaceAll('\\', '/')}'`).join('\n'));
    const videoPath = path.join(outputPath, `guide.${languageName}.mp4`);
    await runFfmpeg(['-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', '-movflags', '+faststart', videoPath]);
    writeDescription(languageName, encodedParts);
    console.log(videoPath);
};

const requestedLanguages = process.argv.slice(2);

for (const languageName of requestedLanguages.length ? requestedLanguages : Object.keys(texts)) {
    await buildVideo(languageName);
}
