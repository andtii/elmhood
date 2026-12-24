import { readFileSync } from 'node:fs';
import { stationAt, type RadioManifest } from '@elmhood/protocol';
import { describe, expect, it } from 'vitest';
import { mixed } from './music.ts';

const songs = ['a', 'b', 'c', 'd', 'e'].map((f) => ({ id: f, dur: 100, file: f, title: f, artist: 'x' }));

describe('a game\'s songs', () => {
    it('are its station\'s: the mountain has Sport, with songs that are made', () => {
        const m = JSON.parse(readFileSync('../../town/radio/manifest.json', 'utf8')) as RadioManifest, st = stationAt(m.stations, 'paradisfjallet');
        expect(st?.id).toBe('sport');
        expect(st!.songs.length).toBeGreaterThan(1);
        expect(st!.songs.every((s) => s.file && s.dur > 0)).toBe(true);
    });
    it('come in an order of chance, every one once a round', () => {
        const orders = new Set<string>(), first = new Set<string>();
        for (let seed = 0; seed < 200; seed++) {
            const m = mixed(songs, null, seed).map((s) => s.file);
            if ([...m].sort().join('') !== 'abcde') throw new Error(m.join(''));
            orders.add(m.join('')); first.add(m[0]!);
        }
        expect(orders.size).toBeGreaterThan(60);
        expect(first.size).toBe(5);
    });
    it('never the same one twice running from one round to the next', () => {
        let twice = 0;
        for (let seed = 0; seed < 200; seed++) if (mixed(songs, songs[2]!, seed)[0] === songs[2]) twice++;
        expect(twice).toBe(0);
    });
    it('one song alone goes on by itself, and none is none', () => {
        expect(mixed(songs.slice(0, 1), songs[0]!, 7)).toEqual([songs[0]]);
        expect(mixed([], null, 7)).toEqual([]);
    });
});
