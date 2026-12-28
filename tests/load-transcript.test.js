import { describe, expect, it, vi } from 'vitest';
import { buttonIds, clickButton, startExtension } from './helpers/extension.js';
import { createSegments, renderWatchPage } from './helpers/youtube-page.js';

const chapters = [{ time: '0:00', title: 'Intro' }, { time: '0:20', title: 'Main part' }];
const switchTimeoutMilliseconds = 30000;

describe('load transcript button', () => {
    it('opens the transcript and stays on the transcript tab', () => {
        const page = renderWatchPage({ chapters, transcriptLoadMilliseconds: 3000 });
        startExtension();

        clickButton(buttonIds.loadTranscript);
        vi.advanceTimersByTime(switchTimeoutMilliseconds);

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

describe('load transcript and open chapters button', () => {
    it.each([0, 1000, 8000])('switches to chapters only after the transcript is loaded in %i ms', (loadMilliseconds) => {
        const page = renderWatchPage({ chapters, transcriptLoadMilliseconds: loadMilliseconds });
        startExtension();

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(loadMilliseconds + 1000);

        expect(page.events).toEqual(['show-transcript', 'transcript-loaded', 'tab:Chapters']);
        expect(page.getOpenTabLabel()).toBe('Chapters');
    });

    it('opens the chapters, not the timeline, when the panel has three tabs', () => {
        const page = renderWatchPage({ chapters, hasTimelineTab: true, transcriptLoadMilliseconds: 1000 });
        startExtension();

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(switchTimeoutMilliseconds * 2);

        expect(page.events).toEqual(['show-transcript', 'transcript-loaded', 'tab:Chapters']);
        expect(page.getOpenTabLabel()).toBe('Chapters');
    });

    it('clicks the chapters tab once', () => {
        const page = renderWatchPage({ chapters, transcriptLoadMilliseconds: 1000 });
        startExtension();

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(switchTimeoutMilliseconds * 2);

        expect(page.events.filter(event => event === 'tab:Chapters')).toHaveLength(1);
    });

    it('keeps the transcript available for export after the switch', async () => {
        renderWatchPage({ chapters, segments: createSegments([0, 4, 20]), transcriptLoadMilliseconds: 1000 });
        const extension = startExtension();

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(2000);
        clickButton(buttonIds.download);

        expect(extension.alert).not.toHaveBeenCalled();
        expect(await extension.downloads[0].blob.text()).toContain('## Main part\n\n[0:20]');
    });

    it('switches when the transcript was already loaded', () => {
        const page = renderWatchPage({ chapters, isTranscriptShown: true });
        startExtension();

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(1000);

        expect(page.getOpenTabLabel()).toBe('Chapters');
        // YouTube would render the transcript again, over the opened chapters
        expect(page.events).toEqual(['tab:Chapters']);
    });

    it.each(['legacy', 'modern'])('switches again after the user returns to the transcript, in the %s markup', (transcriptMarkup) => {
        const page = renderWatchPage({ chapters, transcriptMarkup, transcriptLoadMilliseconds: 1000 });
        startExtension();

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(2000);
        page.clickTab('Transcript');
        vi.advanceTimersByTime(2000);

        expect(page.getOpenTabLabel()).toBe('Transcript');

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(2000);

        expect(page.getOpenTabLabel()).toBe('Chapters');
    });

    it('stays on the transcript of a video without chapters', () => {
        const page = renderWatchPage({ transcriptLoadMilliseconds: 1000 });
        startExtension();
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(switchTimeoutMilliseconds * 2);

        expect(page.events).toEqual(['show-transcript', 'transcript-loaded']);
        expect(page.getOpenTabLabel()).toBe('Transcript');
        expect(error).not.toHaveBeenCalled();
    });

    describe('when YouTube shows the transcript in a panel without tabs', () => {
        const isPanelShown = panel => panel.getAttribute('visibility') === 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED';

        it.each([false, true])('opens the chapters next to the transcript after it is loaded (generated chapters: %s)', (hasAutoChapters) => {
            const page = renderWatchPage({ chapters, hasAutoChapters, hasTabs: false, transcriptLoadMilliseconds: 3000 });
            startExtension();

            clickButton(buttonIds.loadTranscriptAndOpenChapters);
            vi.advanceTimersByTime(switchTimeoutMilliseconds * 2);

            expect(page.events).toEqual(['show-transcript', 'transcript-loaded', 'view-all-chapters']);
            expect(isPanelShown(page.chaptersPanel)).toBe(true);
            expect(isPanelShown(page.transcriptPanel)).toBe(true);
        });

        it('opens the chapters again after the user closes them', () => {
            const page = renderWatchPage({ chapters, hasTabs: false });
            startExtension();

            clickButton(buttonIds.loadTranscriptAndOpenChapters);
            vi.advanceTimersByTime(2000);
            page.chaptersPanel.setAttribute('visibility', 'ENGAGEMENT_PANEL_VISIBILITY_HIDDEN');
            clickButton(buttonIds.loadTranscriptAndOpenChapters);
            vi.advanceTimersByTime(2000);

            expect(isPanelShown(page.chaptersPanel)).toBe(true);
        });

        it('stays on the transcript without an error when YouTube has no button for the chapters', () => {
            const page = renderWatchPage({ chapters, hasAutoChapters: true, hasTabs: false, hasShowChaptersButton: false });
            startExtension();
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});

            clickButton(buttonIds.loadTranscriptAndOpenChapters);
            vi.advanceTimersByTime(switchTimeoutMilliseconds * 2);

            expect(page.events).toEqual(['show-transcript', 'transcript-loaded']);
            expect(isPanelShown(page.chaptersPanel)).toBe(false);
            expect(error).not.toHaveBeenCalled();
        });

        it('does not open the chapters after a click on the load transcript button', () => {
            const page = renderWatchPage({ chapters, hasTabs: false, transcriptLoadMilliseconds: 3000 });
            startExtension();

            clickButton(buttonIds.loadTranscriptAndOpenChapters);
            vi.advanceTimersByTime(1000);
            clickButton(buttonIds.loadTranscript);
            vi.advanceTimersByTime(switchTimeoutMilliseconds);

            expect(page.events).not.toContain('view-all-chapters');
        });
    });

    it('is cancelled by a click on the load transcript button', () => {
        const page = renderWatchPage({ chapters, transcriptLoadMilliseconds: 3000 });
        startExtension();

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(1000);
        clickButton(buttonIds.loadTranscript);
        vi.advanceTimersByTime(switchTimeoutMilliseconds);

        expect(page.events).not.toContain('tab:Chapters');
        expect(page.getOpenTabLabel()).toBe('Transcript');
    });

    it('is cancelled when the user opens another video', () => {
        const page = renderWatchPage({ chapters, transcriptLoadMilliseconds: 3000 });
        startExtension();

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(1000);
        page.navigate({ videoId: 'another-video-id' });
        vi.advanceTimersByTime(switchTimeoutMilliseconds);

        expect(page.events).not.toContain('tab:Chapters');
    });

    it('is cancelled when the user opens another video with the id in the path', () => {
        const page = renderWatchPage({ videoId: 'live-id', chapters, transcriptLoadMilliseconds: 3000 });
        history.replaceState(null, '', '/live/live-id');
        startExtension();

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(1000);
        history.replaceState(null, '', '/live/another-live-id');
        page.showVideo({ videoId: 'another-live-id' });
        vi.advanceTimersByTime(switchTimeoutMilliseconds);

        expect(page.events).not.toContain('tab:Chapters');
    });

    it('waits for the transcript of this video while the previous video\'s transcript is still shown', () => {
        const page = renderWatchPage({ chapters, isTranscriptShown: true, transcriptLoadMilliseconds: 1000 });
        startExtension();

        page.navigate({
            videoId: 'another-video-id',
            segments: createSegments([0, 10]),
            chapters: [{ time: '0:00', title: 'Another intro' }, { time: '0:10', title: 'Another part' }],
        });
        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(2000);

        expect(page.events).toEqual(['show-transcript', 'transcript-loaded', 'tab:Chapters']);
        expect(page.getOpenTabLabel()).toBe('Chapters');
    });

    it('gives up after 30 seconds when the transcript does not load', () => {
        const page = renderWatchPage({ chapters, transcriptLoadMilliseconds: Infinity });
        startExtension();
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(switchTimeoutMilliseconds - 1000);

        expect(error).not.toHaveBeenCalled();

        vi.advanceTimersByTime(2000);

        expect(error).toHaveBeenCalledWith('AF Tweaker for YouTube: switchToChaptersTab: timeout.');
        expect(page.events).toEqual(['show-transcript']);
    });
});
