import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { extensionDirectory } from './helpers/extension.js';

const manifest = JSON.parse(readFileSync(path.join(extensionDirectory, 'manifest.json'), 'utf8'));

describe('manifest', () => {
    it('runs the content script only on www.youtube.com, not on YouTube Music, Studio or the mobile site', () => {
        expect(manifest.content_scripts.map(contentScript => contentScript.matches)).toEqual([['*://www.youtube.com/*']]);
    });

    it('runs separate content scripts for regular videos, for Shorts and for the home page', () => {
        expect(manifest.content_scripts.map(contentScript => contentScript.js)).toEqual([['main.js', 'shorts.js', 'home.js']]);
    });

    it('keeps the Firefox id from before the rename, so that installed copies get updates', () => {
        expect(manifest.browser_specific_settings.gecko.id).toBe('youtube-transcript-to-text@andrew2020wit');
    });

    it('tells Firefox that the extension collects no data', () => {
        expect(manifest.browser_specific_settings.gecko.data_collection_permissions).toEqual({ required: ['none'] });
    });
});
