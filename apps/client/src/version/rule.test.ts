import { describe, it, expect } from 'vitest';
import { entryOf, shouldCheck, isNewBuild, isChunkError, CHECK_EVERY_MS } from './rule.ts';

const page = (h: string) => `<!doctype html><head><script type="module" crossorigin src="/assets/index-${h}.js"></script></head>`;

describe('new version rule', () => {
    it('reads the entry script', () => {
        expect(entryOf(page('abc'))).toBe('/assets/index-abc.js');
        expect(entryOf('<script src="/assets/x-1.js" type="module"></script>')).toBe('/assets/x-1.js');
        expect(entryOf('<html></html>')).toBe(null);
    });
    it('checks at most once a minute, never in dev or once shown', () => {
        const ours = '/assets/index-abc.js';
        expect(shouldCheck(ours, 1000, null, false)).toBe(true);
        expect(shouldCheck(ours, 1000 + CHECK_EVERY_MS - 1, 1000, false)).toBe(false);
        expect(shouldCheck(ours, 1000 + CHECK_EVERY_MS, 1000, false)).toBe(true);
        expect(shouldCheck(null, 1000, null, false)).toBe(false);
        expect(shouldCheck(ours, 1000, null, true)).toBe(false);
    });
    it('a banner only for another build', () => {
        const ours = '/assets/index-abc.js';
        expect(isNewBuild(ours, page('def'))).toBe(true);
        expect(isNewBuild(ours, page('abc'))).toBe(false);   // same build: the network failed
        expect(isNewBuild(ours, 'Bad gateway')).toBe(false);
        expect(isNewBuild(null, page('def'))).toBe(false);
    });
    it('knows the browsers\' words for a failed chunk', () => {
        expect(isChunkError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/a.js'))).toBe(true);
        expect(isChunkError(new TypeError('Importing a module script failed.'))).toBe(true);
        expect(isChunkError(new Error('error loading dynamically imported module'))).toBe(true);
        expect(isChunkError(new TypeError("'text/html' is not a valid JavaScript MIME type."))).toBe(true); // Safari, the site answering index.html
        expect(isChunkError(new Error('x is undefined'))).toBe(false);
    });
});
