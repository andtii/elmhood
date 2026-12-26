import { describe, expect, it } from 'vitest';
import type { RadioManifest } from '@elmhood/protocol';
import { playRows } from './playRows.ts';

const song = (id: string, title: string) => ({ id, title, artist: 'Vintervallen', dur: 200, file: `${id}.mp3` });
const manifest = { v: 1, ads: [], adSeconds: 0, adGap: 0, stations: [{ id: 'rallarradion', name: 'Rallarradion', freq: '', color: '', songs: [song('r-08', 'Ostkaka hos mormor'), song('r-01', 'Spåret')] }] } as unknown as RadioManifest;

describe('Lyssningar', () => {
    it('names each song from the manifest, the most played first', () => {
        const rows = playRows([{ song: 'r-01', player: 1, radio: 1, first: 1, last: 1 }, { song: 'r-08', player: 4, radio: 2, first: 1, last: 1 }], manifest);
        expect(rows.map((r) => [r.title, r.station, r.player + r.radio])).toEqual([['Ostkaka hos mormor', 'Rallarradion', 6], ['Spåret', 'Rallarradion', 2]]);
    });
    it('a song the manifest no longer has goes by its id; without a manifest too', () => {
        expect(playRows([{ song: 'gone-1', player: 1, radio: 0, first: 1, last: 1 }], manifest)[0]!.title).toBe('gone-1');
        expect(playRows([{ song: 'r-08', player: 1, radio: 0, first: 1, last: 1 }], null)[0]!.title).toBe('r-08');
    });
});
