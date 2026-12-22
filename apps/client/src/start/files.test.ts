import { describe, expect, it } from 'vitest';
import { aheadLink, gameFiles, inTurn, shouldPrefetch } from './files.ts';

describe('gameFiles', () => {
    it('reads the list the build writes', () => {
        expect(gameFiles('/assets/Game-a1.js /assets/Game-b2.css\n/assets/three.core-x_Y.js'))
            .toEqual(['/assets/Game-a1.js', '/assets/Game-b2.css', '/assets/three.core-x_Y.js']);
    });

    it('nothing without the tag (pnpm dev) or with an empty one', () => {
        expect(gameFiles(null)).toEqual([]);
        expect(gameFiles(undefined)).toEqual([]);
        expect(gameFiles('')).toEqual([]);
        expect(gameFiles('   ')).toEqual([]);
    });

    it('only this site\'s scripts and styles', () => {
        expect(gameFiles('https://x.example/a.js //x.example/b.js /assets/../a.js /assets/a.mp3 /assets/a.js?x assets/a.js /assets/ok.js'))
            .toEqual(['/assets/ok.js']);
    });

    it('at most max', () => {
        expect(gameFiles(Array.from({ length: 10 }, (_, i) => `/assets/f${i}.js`).join(' '), 3)).toHaveLength(3);
    });
});

describe('aheadLink', () => {
    it('prefetch where there is one, else a preload of the right kind (Safari)', () => {
        expect(aheadLink('/assets/Game-a1.js', true)).toEqual({ rel: 'prefetch' });
        expect(aheadLink('/assets/Game-a1.js', false)).toEqual({ rel: 'preload', as: 'script' });
        expect(aheadLink('/assets/rapier-a1.wasm', false)).toEqual({ rel: 'preload', as: 'fetch' });
        expect(aheadLink('/assets/Game-b2.css', false)).toEqual({ rel: 'preload', as: 'style' });
    });
});

describe('shouldPrefetch', () => {
    it('not when saving data', () => {
        expect(shouldPrefetch(true)).toBe(false);
        expect(shouldPrefetch(false)).toBe(true);
        expect(shouldPrefetch(undefined)).toBe(true);
    });
});

describe('inTurn', () => {
    it('has the scripts and styles first, the WebAssembly after', () => {
        expect(inTurn(['/assets/a.js', '/assets/b.wasm', '/assets/c.css'])).toEqual([['/assets/a.js', '/assets/c.css'], ['/assets/b.wasm']]);
    });
});
