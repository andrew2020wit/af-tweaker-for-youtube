/** The YouTube pages shown in the guide and in the store screenshots. */

// videos of NASA and of the Blender Foundation; both have chapters and a transcript
export const mainVideoUrl = 'https://www.youtube.com/watch?v=Zezt6EsG9WE';
export const otherChannelVideoUrl = 'https://www.youtube.com/watch?v=RTRF_VseX1k';
export const shortsChannelUrl = 'https://www.youtube.com/@NASA/shorts';

export const button = (name) => `#af-tweaker-for-youtube-${name}`;
export const shortsButton = (name) => `#af-tweaker-for-youtube-shorts-${name}`;
export const transcriptSelector = 'transcript-segment-view-model, ytd-transcript-segment-renderer';

/** Opens a video and waits until the extension's buttons are there and the video itself, not an ad, plays. */
export const openVideo = async (page, url) => {
    await page.navigate(url);
    await page.waitForSelector(button('buttons'));
    await page.waitForSelector('#button-container.ytd-video-description-transcript-section-renderer button');

    await page.waitFor(() => {
        const video = document.querySelector('#movie_player video');

        if (video.paused) {
            video.play();
        }

        return !document.querySelector('#movie_player.ad-showing') && video.currentTime > 1 && video.readyState > 2;
    }, [], 40000);
};
