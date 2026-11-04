import { describe, expect, it, vi } from 'vitest';
import { buttonIds, clickButton, startExtension } from './helpers/extension.js';
import { chaptersPanelTargetId, createSegments, modernTranscriptPanelTargetId, renderWatchPage, transcriptPanelTargetId } from './helpers/youtube-page.js';

const chapters = [{ time: '0:00', title: 'Intro' }, { time: '0:20', title: 'Main part' }];
const switchTimeoutMilliseconds = 30000;

describe('load transcript button', () => {
    it('opens the transcript and stays on the transcript tab', () => {
        const page = renderWatchPage({ chapters, transcriptLoadMilliseconds: 3000 });
        startExtension();

        clickButton(buttonIds.loadTranscript);
        vi.advanceTimersByTime(switchTimeoutMilliseconds);

        expect(page.events).toEqual(['show-transcript', 'transcript-loaded']);
        expect(page.getExpandedPanelTargetId()).toBe(transcriptPanelTargetId);
    });

    it('logs an error when YouTube has no "Show transcript" button', () => {
        renderWatchPage({ hasShowTranscriptButton: false });
        startExtension();
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});

        clickButton(buttonIds.loadTranscript);

        expect(error).toHaveBeenCalledWith('TranscriptToText Extension: clickToLoadTranscript: button not found.');
    });
});

describe('load transcript and open chapters button', () => {
    it.each([0, 1000, 8000])('switches to chapters only after the transcript is loaded in %i ms', (loadMilliseconds) => {
        const page = renderWatchPage({ chapters, transcriptLoadMilliseconds: loadMilliseconds });
        startExtension();

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(loadMilliseconds + 1000);

        expect(page.events).toEqual(['show-transcript', 'transcript-loaded', 'tab:Chapters']);
        expect(page.getExpandedPanelTargetId()).toBe(chaptersPanelTargetId);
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

        expect(page.getExpandedPanelTargetId()).toBe(chaptersPanelTargetId);
    });

    it('stays on the transcript of a video without chapters', () => {
        const page = renderWatchPage({ transcriptLoadMilliseconds: 1000 });
        startExtension();
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(switchTimeoutMilliseconds * 2);

        expect(page.events).toEqual(['show-transcript', 'transcript-loaded']);
        expect(page.getExpandedPanelTargetId()).toBe(modernTranscriptPanelTargetId);
        expect(error).not.toHaveBeenCalled();
    });

    it('is cancelled by a click on the load transcript button', () => {
        const page = renderWatchPage({ chapters, transcriptLoadMilliseconds: 3000 });
        startExtension();

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(1000);
        clickButton(buttonIds.loadTranscript);
        vi.advanceTimersByTime(switchTimeoutMilliseconds);

        expect(page.events).not.toContain('tab:Chapters');
        expect(page.getExpandedPanelTargetId()).toBe(transcriptPanelTargetId);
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
        expect(page.getExpandedPanelTargetId()).toBe(chaptersPanelTargetId);
    });

    it('gives up after 30 seconds when the transcript does not load', () => {
        const page = renderWatchPage({ chapters, transcriptLoadMilliseconds: Infinity });
        startExtension();
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});

        clickButton(buttonIds.loadTranscriptAndOpenChapters);
        vi.advanceTimersByTime(switchTimeoutMilliseconds - 1000);

        expect(error).not.toHaveBeenCalled();

        vi.advanceTimersByTime(2000);

        expect(error).toHaveBeenCalledWith('TranscriptToText Extension: switchToChaptersTab: timeout.');
        expect(page.events).toEqual(['show-transcript']);
    });
});
