// The mountain's music. Small and without the game, so the portal has it ready: it starts on the very
// press that opens the mountain (a browser lets a page sound only from a press), while the rest loads.
import { songSrc } from '@elmhood/protocol';
import { Deck, unlockDecks } from '../radio/deck.ts';
import { load, save } from '../storage.ts';
import { SONGS, type Song } from './songs.ts';

const KEY = 'elmhood:fjallet-volym';
export type Music = { song(): Song | null; next(): void; volume: number; setVolume(v: number): void; duck(on: boolean): void; playing(): boolean; stop(): void };

export function startMusic(songs: readonly Song[] = SONGS): Music {
    // the radio's own song player: it asks again for a file that didn't come, and plays at the next press when refused
    const deck = new Deck(), el = deck.el; let i = 0, volume = Math.min(1, Math.max(0, Number(load(KEY) ?? 0.7) || 0)), low = false, level = volume, over = false, bad = 0, raf = 0;
    el.volume = volume;
    const put = () => { const s = songs[i]; if (s) { deck.load(songSrc(s.file)); deck.play(); } };
    const next = () => { if (songs.length) { i = (i + 1) % songs.length; put(); } };
    el.addEventListener('ended', next);
    el.addEventListener('playing', () => { bad = 0; });
    // a file that isn't there: the next one, but not round and round for ever
    el.addEventListener('error', () => { if (!over && deck.src && songs.length > 1 && ++bad <= songs.length) next(); });
    // paused by the device (a call): on at the next press
    el.addEventListener('pause', () => { if (!over && !el.ended) deck.refused = true; });
    const ease = () => { if (over) return; raf = requestAnimationFrame(ease); level += (volume * (low ? 0.35 : 1) - level) * 0.08; el.volume = Math.min(1, Math.max(0, level)); };
    put(); ease(); const settle = unlockDecks([deck]);
    return {
        song: () => songs[i] ?? null, next, get volume() { return volume; }, setVolume(v) { volume = v; save(KEY, String(v)); }, duck(on) { low = on; }, playing: () => !el.paused,
        stop() { over = true; cancelAnimationFrame(raf); settle(); deck.dispose(); },
    };
}
