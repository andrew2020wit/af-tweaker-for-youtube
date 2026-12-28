import { describe, expect, it, vi } from 'vitest';
import { buttonIds, clickButton, startExtension } from './helpers/extension.js';
import { renderWatchPage } from './helpers/youtube-page.js';

describe('copy URL button', () => {
    it('copies the video URL without the time', () => {
        renderWatchPage({ videoId: 'gL0JrhG2wug', query: '&t=20s' });
        const extension = startExtension();

        clickButton(buttonIds.copyUrl);

        expect(extension.writeText).toHaveBeenCalledWith('https://www.youtube.com/watch?v=gL0JrhG2wug');
    });

    it('copies the video URL without the time, playlist and other parameters', () => {
        renderWatchPage({ videoId: 'video-id', query: '&list=playlist-id&index=3&t=42s&pp=tracking' });
        const extension = startExtension();

        clickButton(buttonIds.copyUrl);

        expect(extension.writeText).toHaveBeenCalledWith('https://www.youtube.com/watch?v=video-id');
    });

    it('keeps the video id when it is not the first parameter', () => {
        renderWatchPage({ videoId: 'video-id' });
        const extension = startExtension();
        history.replaceState(null, '', '/watch?list=playlist-id&v=video-id&t=20s');

        clickButton(buttonIds.copyUrl);

        expect(extension.writeText).toHaveBeenCalledWith('https://www.youtube.com/watch?v=video-id');
    });

    it('drops the hash, which can also hold a time', () => {
        renderWatchPage({ videoId: 'video-id', query: '#t=20' });
        const extension = startExtension();

        clickButton(buttonIds.copyUrl);

        expect(extension.writeText).toHaveBeenCalledWith('https://www.youtube.com/watch?v=video-id');
    });

    it('drops all parameters when the video id is in the path', () => {
        renderWatchPage({ videoId: 'video-id' });
        const extension = startExtension();
        history.replaceState(null, '', '/live/video-id?si=share-id');

        clickButton(buttonIds.copyUrl);

        expect(extension.writeText).toHaveBeenCalledWith('https://www.youtube.com/live/video-id');
    });

    it('copies the link to the shown video on the page of the current stream of a channel', () => {
        renderWatchPage({ videoId: 'stream-id' });
        const extension = startExtension();
        history.replaceState(null, '', '/@channel/live?si=share-id');

        clickButton(buttonIds.copyUrl);

        expect(extension.writeText).toHaveBeenCalledWith('https://www.youtube.com/watch?v=stream-id');
    });

    it('copies the link to the clip on a clip page', () => {
        renderWatchPage({ videoId: 'source-video-id' });
        const extension = startExtension();
        history.replaceState(null, '', '/clip/clip-id?si=share-id');

        clickButton(buttonIds.copyUrl);

        expect(extension.writeText).toHaveBeenCalledWith('https://www.youtube.com/clip/clip-id');
    });

    it('tells the user when the link is not copied', async () => {
        renderWatchPage();
        const extension = startExtension();
        extension.writeText.mockRejectedValue(new DOMException('Document is not focused.', 'NotAllowedError'));
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});

        clickButton(buttonIds.copyUrl);
        // the clipboard answers asynchronously
        await Promise.resolve();

        expect(extension.alert).toHaveBeenCalledWith('The link was not copied to the clipboard.');
        expect(error).toHaveBeenCalled();
    });
});
