import { describe, expect, it, vi } from 'vitest';
import { buttonIds, clickButton, startExtension } from './helpers/extension.js';
import { createSegments, renderWatchPage } from './helpers/youtube-page.js';

const chapters = [{ time: '0:00', title: 'Intro' }, { time: '0:20', title: 'Main part' }];
const waitMilliseconds = 60000;
const isPanelShown = panel => panel.getAttribute('visibility') === 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED';

describe('load transcript button', () => {
    it('opens the transcript and stays on the transcript tab', () => {
        const page = renderWatchPage({ chapters, transcriptLoadMilliseconds: 3000 });
        startExtension();

        clickButton(buttonIds.loadTranscript);
        vi.advanceTimersByTime(waitMilliseconds);

        expect(page.events).toEqual(['show-transcript', 'transcript-loaded']);
        expect(page.getOpenTabLabel()).toBe('Transcript');
    });

    it('logs an error when YouTube has no "Show transcript" button', () => {
        renderWatchPage({ hasShowTranscriptButton: false });
        startExtension();
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});

        clickButton(buttonIds.loadTranscript);

        expect(error).toHaveBeenCalledWith('AF Tweaker for YouTube: clickToLoadTranscript: button not found.');
    });
});

describe('open chapters button', () => {
    it.each([
        { transcriptMarkup: 'modern', hasAutoChapters: false },
        { transcriptMarkup: 'modern', hasAutoChapters: true },
        { transcriptMarkup: 'legacy', hasAutoChapters: false },
    ])('opens the chapters tab and leaves the transcript tab in the background: %o', (options) => {
        const page = renderWatchPage({ chapters, ...options });
        const extension = startExtension();

        clickButton(buttonIds.openChapters);
        vi.advanceTimersByTime(waitMilliseconds);

        expect(page.events).toEqual(['view-all-chapters']);
        expect(page.getOpenTabLabel()).toBe('Chapters');
        expect(extension.alert).not.toHaveBeenCalled();
    });

    it.each([false, true])('opens only the chapters when YouTube has a panel without tabs for them (generated chapters: %s)', (hasAutoChapters) => {
        const page = renderWatchPage({ chapters, hasAutoChapters, hasTabs: false });
        startExtension();

        clickButton(buttonIds.openChapters);
        vi.advanceTimersByTime(waitMilliseconds);

        expect(page.events).toEqual(['view-all-chapters']);
        expect(isPanelShown(page.chaptersPanel)).toBe(true);
        expect(isPanelShown(page.transcriptPanel)).toBe(false);
    });

    it('does not close the transcript opened in a panel of its own with the load transcript button', () => {
        const page = renderWatchPage({ chapters, hasTabs: false });
        startExtension();

        clickButton(buttonIds.loadTranscript);
        vi.advanceTimersByTime(1000);
        clickButton(buttonIds.openChapters);
        vi.advanceTimersByTime(waitMilliseconds);

        expect(page.events).toEqual(['show-transcript', 'transcript-loaded', 'view-all-chapters']);
        expect(isPanelShown(page.chaptersPanel)).toBe(true);
        expect(isPanelShown(page.transcriptPanel)).toBe(true);
    });

    it.each(['legacy', 'modern'])('switches from the transcript tab to the chapters, in the %s markup', (transcriptMarkup) => {
        const page = renderWatchPage({ chapters, transcriptMarkup });
        startExtension();

        clickButton(buttonIds.openChapters);
        page.clickTab('Transcript');
        vi.advanceTimersByTime(1000);

        expect(page.getOpenTabLabel()).toBe('Transcript');

        clickButton(buttonIds.openChapters);

        expect(page.getOpenTabLabel()).toBe('Chapters');
    });

    it('keeps the loaded transcript available for export, even right after it appears', async () => {
        const page = renderWatchPage({ chapters, segments: createSegments([0, 4, 20]) });
        const extension = startExtension();

        page.replaceTranscript(createSegments([0, 4, 20]));
        clickButton(buttonIds.openChapters);
        clickButton(buttonIds.download);

        expect(document.querySelector('transcript-segment-view-model')).toBeNull();
        expect(extension.alert).not.toHaveBeenCalled();
        expect(await extension.downloads[0].blob.text()).toContain('## Main part\n\n[0:20]');
    });

    it('opens the chapters again after the user closes them', () => {
        const page = renderWatchPage({ chapters, hasTabs: false });
        startExtension();

        clickButton(buttonIds.openChapters);
        page.chaptersPanel.setAttribute('visibility', 'ENGAGEMENT_PANEL_VISIBILITY_HIDDEN');
        clickButton(buttonIds.openChapters);

        expect(isPanelShown(page.chaptersPanel)).toBe(true);
    });

    it.each([
        ['the video has no chapters', {}],
        ['YouTube has no button for the chapters', { chapters, hasAutoChapters: true, hasShowChaptersButton: false }],
    ])('reports that there are no chapters and does not load the transcript when %s', (_description, options) => {
        const page = renderWatchPage(options);
        const extension = startExtension();

        clickButton(buttonIds.openChapters);
        vi.advanceTimersByTime(waitMilliseconds);

        expect(extension.alert).toHaveBeenCalledWith('Chapters not found. Maybe this video has no chapters.');
        expect(page.events).toEqual([]);
        expect(page.getOpenTabLabel()).toBeNull();
    });

    it('does not open the chapters of the previous video', () => {
        const page = renderWatchPage({ chapters });
        const extension = startExtension();

        page.changeUrl('another-video-id');
        clickButton(buttonIds.openChapters);

        expect(extension.alert).toHaveBeenLastCalledWith('The page still shows the previous video. Open the chapters when it shows this one.');

        // the list of the previous video is still rendered
        page.showVideo({ videoId: 'another-video-id' });
        clickButton(buttonIds.openChapters);

        expect(extension.alert).toHaveBeenLastCalledWith('Chapters not found. Maybe this video has no chapters.');
        expect(page.events).toEqual([]);
    });

    it('opens the chapters of the next video', () => {
        const page = renderWatchPage({ chapters });
        startExtension();

        page.navigate({ videoId: 'another-video-id', chapters: [{ time: '0:00', title: 'Another intro' }, { time: '0:10', title: 'Another part' }] });
        clickButton(buttonIds.openChapters);

        expect(page.events).toEqual(['view-all-chapters']);
        expect(page.getOpenTabLabel()).toBe('Chapters');
    });
});
