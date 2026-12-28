import { describe, expect, it, vi } from 'vitest';
import { buttonIds, clickButton, downloadUrlLifetimeMilliseconds, startExtension, transcriptVideoCheckMilliseconds } from './helpers/extension.js';
import { createElement, createModernSegment, createSegments, modernTranscriptPanelTargetId, renderWatchPage } from './helpers/youtube-page.js';

const videoUrl = 'https://www.youtube.com/watch?v=video-id';
const previousVideoAlert = 'The loaded transcript is of the previous video. Load the transcript of this video first.';

/**
 * @param {ReturnType<typeof startExtension>} extension
 * @returns {Promise<{fileName: string, text: string}>}
 */
async function downloadMarkdown(extension) {
    clickButton(buttonIds.download);

    expect(extension.downloads).toHaveLength(1);

    const [download] = extension.downloads;

    return { fileName: download.fileName, text: await download.blob.text() };
}

/**
 * @param {ReturnType<typeof startExtension>} extension
 * @returns {Promise<Document>} the page opened in the new tab
 */
async function openInNewTab(extension) {
    clickButton(buttonIds.openInNewTab);

    expect(extension.openedTabs).toHaveLength(1);

    const html = await extension.openedTabs[0].blob.text();

    return new DOMParser().parseFromString(html, 'text/html');
}

describe('Markdown download', () => {
    it('saves chunks of about 15 seconds under the title and the video link', async () => {
        renderWatchPage({ segments: createSegments([0, 4, 8, 12, 16, 20, 24, 28, 32, 36]), isTranscriptShown: true });
        const extension = startExtension();

        const { fileName, text } = await downloadMarkdown(extension);

        expect(fileName).toBe('Test video - YouTube.md');
        expect(text).toBe([
            '# Test video',
            '',
            `[${videoUrl}](${videoUrl})`,
            '',
            `[0:00](${videoUrl}&t=0s)`,
            '',
            's0 s4 s8 s12 s16 ',
            '',
            // a chunk closes on the first segment more than 15 seconds after the last segment of the previous chunk
            `[0:20](${videoUrl}&t=20s)`,
            '',
            's20 s24 s28 s32 ',
            '',
            `[0:36](${videoUrl}&t=36s)`,
            '',
            's36 ',
            '',
            '',
        ].join('\n'));
    });

    it('puts every chapter right before its first segment', async () => {
        renderWatchPage({
            segments: createSegments([0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40]),
            chapters: [
                { time: '0:04', title: 'First' },
                // two chapters inside one 15-second window
                { time: '0:10', title: 'Second' },
                { time: '0:12', title: 'Third' },
                // starts after the last segment
                { time: '1:00', title: 'Last' },
            ],
            isTranscriptShown: true,
        });
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toBe([
            '# Test video',
            '',
            `[${videoUrl}](${videoUrl})`,
            '',
            `[0:00](${videoUrl}&t=0s)`,
            '',
            's0 ',
            '',
            '## First',
            '',
            `[0:04](${videoUrl}&t=4s)`,
            '',
            's4 s8 ',
            '',
            '## Second',
            '',
            '## Third',
            '',
            `[0:12](${videoUrl}&t=12s)`,
            '',
            's12 s16 s20 s24 s28 ',
            '',
            `[0:32](${videoUrl}&t=32s)`,
            '',
            's32 s36 s40 ',
            '',
            '## Last',
            '',
            '',
        ].join('\n'));
    });

    it('reads the modern transcript markup', async () => {
        renderWatchPage({ segments: createSegments([0, 4]), transcriptMarkup: 'modern', isTranscriptShown: true });
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain('s0 s4 ');
    });

    it('reads hours in segment times', async () => {
        renderWatchPage({ segments: createSegments([3600, 3725]), isTranscriptShown: true });
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain(`[1:00:00](${videoUrl}&t=3600s)`);
    });

    it('links to the video by its id only, without the time and other parameters', async () => {
        renderWatchPage({ query: '&list=playlist-id&index=3&t=42s&pp=tracking', isTranscriptShown: true });
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain(`[${videoUrl}](${videoUrl})`);
        expect(text).toContain(`[0:00](${videoUrl}&t=0s)`);
        expect(text).not.toMatch(/list=|index=|pp=|t=42s/);
    });

    it.each([
        { description: 'the time comes first', pageUrl: '/watch?t=42&v=video-id&list=playlist-id' },
        { description: 'the time is in the hash', pageUrl: '/watch?v=video-id#t=42' },
    ])('drops the page time from the links when $description', async ({ pageUrl }) => {
        renderWatchPage({ isTranscriptShown: true });
        history.replaceState(null, '', pageUrl);
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain(`[${videoUrl}](${videoUrl})`);
        expect(text).toContain(`[0:00](${videoUrl}&t=0s)`);
        expect(text).not.toContain('t=42');
    });

    it('starts the time links with "?" when the video id is in the path', async () => {
        const liveUrl = 'https://www.youtube.com/live/video-id';

        renderWatchPage({ isTranscriptShown: true });
        history.replaceState(null, '', '/live/video-id?si=share-id');
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain(`[${liveUrl}](${liveUrl})`);
        expect(text).toContain(`[0:00](${liveUrl}?t=0s)`);
    });

    it('is saved on a page whose URL has no video id, like a clip', async () => {
        const clipUrl = 'https://www.youtube.com/clip/clip-id';

        renderWatchPage({ videoId: 'source-video-id', isTranscriptShown: true });
        history.replaceState(null, '', '/clip/clip-id');
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain(`[${clipUrl}](${clipUrl})`);
        // a clip plays only its own part, so the time links lead to the whole video
        expect(text).toContain('[0:00](https://www.youtube.com/watch?v=source-video-id&t=0s)');
        expect(text).toContain('s0 s4 s8 ');
    });

    it('links to the shown video on the page of the current stream of a channel', async () => {
        const streamUrl = 'https://www.youtube.com/watch?v=stream-id';

        renderWatchPage({ videoId: 'stream-id', isTranscriptShown: true });
        history.replaceState(null, '', '/@channel/live');
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain(`[${streamUrl}](${streamUrl})`);
        expect(text).toContain(`[0:00](${streamUrl}&t=0s)`);
    });

    it.each(['legacy', 'modern'])('reads times with dots, as in Danish, Finnish and Indonesian, in the %s markup', async (transcriptMarkup) => {
        renderWatchPage({
            segments: [{ time: '0.00', text: 'start' }, { time: '1.05', text: 'middle' }, { time: '1.02.03', text: 'end' }],
            chapters: [{ time: '0.00', title: 'Intro' }, { time: '1.05', title: 'Main part' }],
            transcriptMarkup,
            isTranscriptShown: true,
        });
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain(`## Intro\n\n[0.00](${videoUrl}&t=0s)\n\nstart `);
        expect(text).toContain(`## Main part\n\n[1.05](${videoUrl}&t=65s)\n\nmiddle end `);
    });

    it('takes the title from the video, not from the page title with the notification count', async () => {
        renderWatchPage({ title: 'Test video', isTranscriptShown: true });
        document.title = '(3) Test video - YouTube';
        const extension = startExtension();

        const { fileName, text } = await downloadMarkdown(extension);

        expect(fileName).toBe('Test video - YouTube.md');
        expect(text.split('\n')[0]).toBe('# Test video');
    });

    it.each(['legacy', 'modern'])('skips a %s segment without a time instead of failing', async (transcriptMarkup) => {
        renderWatchPage({ segments: createSegments([0, 4, 8]), transcriptMarkup, isTranscriptShown: true });
        document.querySelector('.segment-timestamp, .ytwTranscriptSegmentViewModelTimestamp').remove();
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain(`[0:04](${videoUrl}&t=4s)`);
        expect(text).toContain('s4 s8 ');
        expect(text).not.toContain('s0');
    });

    it.each(['legacy', 'modern'])('skips a %s segment with a time in another format and keeps the segments after it', async (transcriptMarkup) => {
        renderWatchPage({
            segments: [{ time: '0:00', text: 's0' }, { time: 'LIVE', text: 'not a time' }, { time: '0:20', text: 's20' }],
            transcriptMarkup,
            isTranscriptShown: true,
        });
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain('s0 s20 ');
        expect(text).not.toContain('not a time');
    });

    it('skips a chapter without a time', async () => {
        renderWatchPage({
            segments: createSegments([0, 20]),
            chapters: [{ time: '0:00', title: 'Intro' }, { time: '0:10', title: 'No time' }, { time: '0:20', title: 'Main part' }],
            isTranscriptShown: true,
        });
        document.querySelectorAll('ytd-macro-markers-list-renderer div[id=time]')[1].remove();
        const extension = startExtension();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain('## Intro');
        expect(text).toContain('## Main part');
        expect(text).not.toContain('No time');
    });

    it.each(['legacy', 'modern'])('reads the %s transcript markup while the chapters tab is open', async (transcriptMarkup) => {
        renderWatchPage({ segments: createSegments([0, 4]), chapters: [{ time: '0:00', title: 'Intro' }], transcriptMarkup, isTranscriptShown: true });
        const extension = startExtension();
        document.querySelector('button[role=tab][aria-label=Chapters]').click();

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain('## Intro');
        expect(text).toContain('s0 s4 ');
    });

    it('is not saved from the transcript left from the previous video', async () => {
        const page = renderWatchPage({ isTranscriptShown: true });
        const extension = startExtension();
        vi.advanceTimersByTime(transcriptVideoCheckMilliseconds);

        page.navigate({ videoId: 'another-video-id' });
        clickButton(buttonIds.download);

        expect(extension.alert).toHaveBeenCalledWith(previousVideoAlert);
        expect(extension.downloads).toEqual([]);

        page.replaceTranscript([{ time: '0:00', text: 'another video' }]);
        vi.advanceTimersByTime(transcriptVideoCheckMilliseconds);

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain('another video');
    });

    it('is not saved from the transcript loaded while the page still showed the previous video', () => {
        const page = renderWatchPage({ transcriptLoadMilliseconds: 1000 });
        const extension = startExtension();

        // during an ad the page shows the previous video's description, so "Show transcript" loads the previous video's transcript
        page.changeUrl('another-video-id');
        clickButton(buttonIds.loadTranscript);
        vi.advanceTimersByTime(1000 + transcriptVideoCheckMilliseconds);
        page.showVideo({ videoId: 'another-video-id', title: 'Another video' });
        clickButton(buttonIds.download);

        expect(extension.alert).toHaveBeenCalledWith(previousVideoAlert);
        expect(extension.downloads).toEqual([]);
    });

    it('is not saved from the transcript that appeared right before the page switched to another video', () => {
        const page = renderWatchPage({ transcriptLoadMilliseconds: 100 });
        const extension = startExtension();

        // the transcript appears and the page switches between two checks of the rendered transcript
        clickButton(buttonIds.loadTranscript);
        vi.advanceTimersByTime(200);
        page.navigate({ videoId: 'another-video-id' });
        vi.advanceTimersByTime(transcriptVideoCheckMilliseconds);
        clickButton(buttonIds.download);

        expect(extension.alert).toHaveBeenCalledWith(previousVideoAlert);
        expect(extension.downloads).toEqual([]);
    });

    it('is not saved from the previous video\'s transcript left in another markup', async () => {
        const page = renderWatchPage({ transcriptMarkup: 'legacy', chapters: [{ time: '0:00', title: 'Intro' }], isTranscriptShown: true });
        const extension = startExtension();

        // the previous video has the older markup, this one has the newer markup, in a panel of its own
        page.navigate({ videoId: 'another-video-id' });
        document.getElementById('panels').append(createElement('ytd-engagement-panel-section-list-renderer', {
            'target-id': modernTranscriptPanelTargetId,
            visibility: 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED',
        }, [createModernSegment({ time: '0:00', text: 'another video' })]));
        vi.advanceTimersByTime(transcriptVideoCheckMilliseconds);
        clickButton(buttonIds.download);

        expect(extension.alert).toHaveBeenCalledWith(previousVideoAlert);
        expect(extension.downloads).toEqual([]);

        // YouTube removes the previous video's transcript
        page.transcriptPanel.querySelector('div[id=segments-container]').remove();
        vi.advanceTimersByTime(transcriptVideoCheckMilliseconds);

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain('another video');
    });

    it('is saved when the transcripts of two videos start and end with the same lines', async () => {
        const createSimilarSegments = text => [{ time: '0:00', text: '[Music]' }, { time: '0:05', text }, { time: '0:09', text: '[Applause]' }];
        const page = renderWatchPage({ segments: createSimilarSegments('first video'), isTranscriptShown: true });
        const extension = startExtension();

        page.navigate({ videoId: 'another-video-id', segments: createSimilarSegments('another video') });
        clickButton(buttonIds.loadTranscript);
        vi.advanceTimersByTime(transcriptVideoCheckMilliseconds);

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain('another video');
    });

    it('is not saved from the previous video\'s transcript that YouTube renders anew or twice', () => {
        const segments = createSegments([0, 4, 8]);
        const page = renderWatchPage({ segments, isTranscriptShown: true });
        const extension = startExtension();

        page.navigate({ videoId: 'another-video-id' });
        page.replaceTranscript(segments);
        vi.advanceTimersByTime(transcriptVideoCheckMilliseconds);
        clickButton(buttonIds.download);
        page.replaceTranscript([...segments, ...segments]);
        vi.advanceTimersByTime(transcriptVideoCheckMilliseconds);
        clickButton(buttonIds.download);

        expect(extension.alert.mock.calls).toEqual([[previousVideoAlert], [previousVideoAlert]]);
        expect(extension.downloads).toEqual([]);
    });

    it('is not saved from the transcript kept for the chapters tab of the previous video', () => {
        const page = renderWatchPage({ chapters: [{ time: '0:00', title: 'Intro' }], isTranscriptShown: true });
        const extension = startExtension();

        page.clickTab('Chapters');
        page.changeUrl('another-video-id');
        clickButton(buttonIds.download);
        page.showVideo({ videoId: 'another-video-id' });
        clickButton(buttonIds.download);

        expect(extension.alert).toHaveBeenCalledTimes(2);
        expect(extension.downloads).toEqual([]);
    });

    it('uses the chapters that start and end like the chapters of the previous video', async () => {
        const createSimilarChapters = title => [{ time: '0:00', title: 'Intro' }, { time: '0:04', title }, { time: '0:08', title: 'Outro' }];
        const page = renderWatchPage({ chapters: createSimilarChapters('First topic'), isTranscriptShown: true });
        const extension = startExtension();

        page.navigate({ videoId: 'another-video-id', chapters: createSimilarChapters('Another topic') });
        page.replaceTranscript(createSegments([0, 5, 9]));
        vi.advanceTimersByTime(transcriptVideoCheckMilliseconds);

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain('## Another topic');
    });

    it.each([true, false])('uses the chapters generated by YouTube (panel with tabs: %s)', async (hasTabs) => {
        const page = renderWatchPage({ chapters: [{ time: '0:00', title: 'Generated intro' }], hasAutoChapters: true, hasTabs, isTranscriptShown: true });
        const extension = startExtension();

        clickButton(buttonIds.download);
        page.navigate({ videoId: 'another-video-id', chapters: [{ time: '0:00', title: 'Another generated intro' }] });
        page.replaceTranscript(createSegments([0, 5]));
        vi.advanceTimersByTime(1000);
        clickButton(buttonIds.download);

        expect(await extension.downloads[0].blob.text()).toContain('## Generated intro\n\n[0:00]');
        expect(await extension.downloads[1].blob.text()).toContain('## Another generated intro\n\n[0:00]');
    });

    it('does not use the chapters left from the previous video', async () => {
        const page = renderWatchPage({ chapters: [{ time: '0:00', title: 'Previous intro' }], isTranscriptShown: true });
        const extension = startExtension();

        page.navigate({ videoId: 'another-video-id' });
        page.replaceTranscript([{ time: '0:00', text: 'another video' }]);
        vi.advanceTimersByTime(transcriptVideoCheckMilliseconds);

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain('another video');
        expect(text).not.toContain('Previous intro');
    });

    it('uses the chapters of the video opened by navigation', async () => {
        const page = renderWatchPage({ chapters: [{ time: '0:00', title: 'Previous intro' }], isTranscriptShown: true });
        const extension = startExtension();

        page.navigate({ videoId: 'another-video-id', chapters: [{ time: '0:00', title: 'Another intro' }] });
        page.replaceTranscript([{ time: '0:00', text: 'another video' }]);
        vi.advanceTimersByTime(transcriptVideoCheckMilliseconds);

        const { text } = await downloadMarkdown(extension);

        expect(text).toContain('## Another intro');
        expect(text).not.toContain('Previous intro');
    });

    it('releases the file after the download', () => {
        renderWatchPage({ isTranscriptShown: true });
        startExtension();

        clickButton(buttonIds.download);

        const fileUrl = URL.createObjectURL.mock.results[0].value;

        expect(URL.revokeObjectURL).not.toHaveBeenCalled();

        vi.advanceTimersByTime(downloadUrlLifetimeMilliseconds);

        expect(URL.revokeObjectURL).toHaveBeenCalledWith(fileUrl);
    });

    it('is not saved when the transcript is not loaded', () => {
        renderWatchPage();
        const extension = startExtension();

        clickButton(buttonIds.download);

        expect(extension.alert).toHaveBeenCalledWith('Transcript not found. Maybe you should load the transcript first.');
        expect(extension.downloads).toEqual([]);
    });
});

describe('new tab view', () => {
    it('shows the title, chapter navigation, chapters and time links', async () => {
        renderWatchPage({
            segments: createSegments([0, 4, 20]),
            chapters: [{ time: '0:00', title: 'Intro' }, { time: '0:20', title: 'Main part' }],
            isTranscriptShown: true,
        });
        const extension = startExtension();

        const tab = await openInNewTab(extension);

        expect(tab.title.trim()).toBe('Test video - YouTube');
        expect(tab.querySelector('h1 a').getAttribute('href')).toBe(videoUrl);
        expect([...tab.querySelectorAll('.page-navigation a')].map(link => [link.textContent.trim(), link.getAttribute('href')])).toEqual([
            ['0:00: Intro', '#chapter-1'],
            ['0:20: Main part', '#chapter-2'],
        ]);
        expect([...tab.querySelectorAll('h2')].map(heading => [heading.id, heading.textContent.trim(), heading.querySelector('a').getAttribute('href')])).toEqual([
            ['chapter-1', 'Intro', `https://www.youtube.com/watch?v=video-id&t=0s`],
            ['chapter-2', 'Main part', `https://www.youtube.com/watch?v=video-id&t=20s`],
        ]);
        expect([...tab.querySelectorAll('.time a')].map(link => [link.textContent.trim(), link.getAttribute('href')])).toEqual([
            ['[0:00]', `${videoUrl}&t=0s`],
            ['[0:20]', `${videoUrl}&t=20s`],
        ]);
        expect([...tab.querySelectorAll('.text')].map(paragraph => paragraph.textContent)).toEqual(['s0 s4 ', 's20 ']);
    });

    it('links the chapters to their time in the video, without the playlist and other parameters', async () => {
        renderWatchPage({
            query: '&list=playlist-id',
            segments: createSegments([0, 20]),
            chapters: [{ time: '0:00', title: 'Intro' }, { time: '0:20', title: 'Main part' }],
            isTranscriptShown: true,
        });
        const [firstChapterLink, secondChapterLink] = document.querySelectorAll('ytd-macro-markers-list-renderer a[id=endpoint]');
        firstChapterLink.setAttribute('href', '/watch?v=video-id&list=playlist-id&index=3&pp=tracking&t=0s');
        secondChapterLink.removeAttribute('href');
        const extension = startExtension();

        const tab = await openInNewTab(extension);

        expect([...tab.querySelectorAll('h2 a')].map(link => link.getAttribute('href'))).toEqual([`${videoUrl}&t=0s`, `${videoUrl}&t=20s`]);
    });

    it('links to the video by its id only, without the time and other parameters', async () => {
        renderWatchPage({ query: '&list=playlist-id&t=42s', isTranscriptShown: true });
        const extension = startExtension();

        const tab = await openInNewTab(extension);

        expect(tab.querySelector('h1 a').getAttribute('href')).toBe(videoUrl);
        expect([...tab.querySelectorAll('.time a')].map(link => link.getAttribute('href'))).toEqual([`${videoUrl}&t=0s`]);
    });

    it('takes the title from the video, not from the page title with the notification count', async () => {
        renderWatchPage({ title: 'Test video', isTranscriptShown: true });
        document.title = '(3) Test video - YouTube';
        const extension = startExtension();

        const tab = await openInNewTab(extension);

        expect(tab.title.trim()).toBe('Test video - YouTube');
        expect(tab.querySelector('h1').textContent.trim()).toBe('Test video - YouTube');
    });

    it('has no chapter navigation for a video without chapters', async () => {
        renderWatchPage({ isTranscriptShown: true });
        const extension = startExtension();

        const tab = await openInNewTab(extension);

        expect(tab.querySelector('.page-navigation')).toBeNull();
        expect(tab.querySelectorAll('h2')).toHaveLength(0);
    });

    it('escapes HTML in the title, chapters and transcript', async () => {
        renderWatchPage({
            title: '<img src=x onerror="alert(1)">',
            segments: [{ time: '0:00', text: '<script>alert(2)</script>' }],
            chapters: [{ time: '0:00', title: '<b>bold</b>' }],
            isTranscriptShown: true,
        });
        const extension = startExtension();

        const tab = await openInNewTab(extension);

        expect(tab.querySelectorAll('img, script, b')).toHaveLength(0);
        expect(tab.querySelector('h1').textContent.trim()).toBe('<img src=x onerror="alert(1)"> - YouTube');
        expect(tab.querySelector('h2').textContent.trim()).toBe('<b>bold</b>');
        expect(tab.querySelector('.text').textContent.trim()).toBe('<script>alert(2)</script>');
    });

    it('releases the page URL when the popup is blocked', () => {
        renderWatchPage({ isTranscriptShown: true });
        const extension = startExtension();
        extension.openWindow.mockReturnValue(null);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

        clickButton(buttonIds.openInNewTab);

        expect(warn).toHaveBeenCalledWith('Popup blocked');
        expect(URL.revokeObjectURL).toHaveBeenCalled();
    });

    it('keeps the page URL after the page loads, so the opened tab can be reloaded', async () => {
        renderWatchPage({ isTranscriptShown: true });
        const extension = startExtension();

        await openInNewTab(extension);
        extension.openedTabs[0].window.dispatchEvent(new Event('load'));

        expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    });

    it('is not opened when the transcript is not loaded', () => {
        renderWatchPage();
        const extension = startExtension();

        clickButton(buttonIds.openInNewTab);

        expect(extension.alert).toHaveBeenCalled();
        expect(extension.openWindow).not.toHaveBeenCalled();
    });
});
