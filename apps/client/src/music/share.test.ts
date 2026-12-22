import { afterEach, expect, it, vi } from 'vitest';
import type { Track } from './library.ts';
import { shareSong, songIn, songLink } from './share.ts';

const t = { id: 'm-3', title: 'Tvåsteg', artist: 'Kvällsbandet' } as Track;
afterEach(() => vi.unstubAllGlobals());
const browser = (o: object) => vi.stubGlobal('navigator', o);

it('a link holds the song alone, and is read back', () => {
    expect(songLink('https://elmhood.com', 'm-3')).toBe('https://elmhood.com/?song=m-3');
    expect(songIn(songLink('https://elmhood.com', 'å&b=1')).id).toBe('å&b=1');
    expect(songIn('https://elmhood.com/?pos=1,2&song=m-3#x')).toEqual({ id: 'm-3', rest: 'https://elmhood.com/?pos=1%2C2#x' });
    expect(songIn('https://elmhood.com/').id).toBe('');
});

it('the share sheet gets the link; closing it says nothing', async () => {
    const share = vi.fn(async (_: ShareData) => {});
    browser({ share });
    expect(await shareSong(t, true)).toBe('');
    expect(share.mock.calls[0]![0]).toEqual({ title: 'Tvåsteg', text: 'Lyssna på Tvåsteg med Kvällsbandet i Elmhood', url: songLink(location.origin, 'm-3') });
    browser({ share: async () => { throw new DOMException('closed', 'AbortError'); } });
    expect(await shareSong(t, true)).toBe('');
});

it('without a sheet, or when it is refused, the link is copied', async () => {
    const writeText = vi.fn(async (_: string) => {});
    browser({ clipboard: { writeText } });
    expect(await shareSong(t, false)).toBe('Länken till låten är kopierad');
    browser({ clipboard: { writeText }, share: async () => { throw new DOMException('no', 'NotAllowedError'); } });
    expect(await shareSong(t, true)).toBe('Länken till låten är kopierad');
    expect(writeText.mock.calls.map((c) => c[0])).toEqual([songLink(location.origin, 'm-3'), songLink(location.origin, 'm-3')]);
});
