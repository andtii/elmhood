// The mountain's music. Small and without the game, so the portal has it ready: it starts on the very
// press that opens the mountain (a browser lets a page sound only from a press), while the rest loads.
import { songSrc } from '@elmhood/protocol';
import { ambienceBus } from '../ambience/bus.ts';
import { shuffled } from '../music/queue.ts';
import { Deck, unlockDecks } from '../radio/deck.ts';
import { load, save } from '../storage.ts';
import { SONGS, type Song } from './songs.ts';

const KEY = 'elmhood:fjallet-volym';
export type Music = { song(): Song | null; next(): void; volume: number; setVolume(v: number): void; duck(on: boolean): void; playing(): boolean; stop(): void };

/** The songs in an order of chance, each player's own; the one just heard (`last`) isn't first, so none plays twice running. */
export function mixed(songs: readonly Song[], last: Song | null, seed: number): Song[] {
    const out = shuffled(songs, seed); if (out.length > 1 && out[0] === last) out.push(out.shift()!); return out;
}

export function startMusic(songs: readonly Song[] = SONGS): Music {
    // the radio's own song player: it asks again for a file that didn't come, and plays at the next press when refused
    const { ac, direct } = ambienceBus(), out = ac.createGain(), deck = new Deck(ac, out), el = deck.el, mix = (last: Song | null) => mixed(songs, last, Math.floor(Math.random() * 2 ** 32)); let list = mix(null), i = 0, volume = Math.min(1, Math.max(0, Number(load(KEY) ?? 0.7) || 0)), low = false, level = volume, over = false, bad = 0, raf = 0;
    // out by the town's sound switch, which the bar's button turns (games/GameBar.tsx)
    out.gain.value = volume; out.connect(direct); if (ac.state !== 'running') void ac.resume();
    const put = () => { const s = list[i]; if (s) { deck.load(songSrc(s.file)); deck.play(); } };
    const next = () => { if (!list.length) return; if (++i >= list.length) { list = mix(list[i - 1]!); i = 0; } put(); };
    el.addEventListener('ended', next);
    el.addEventListener('playing', () => { bad = 0; });
    // a file that isn't there: the next one, but not round and round for ever
    el.addEventListener('error', () => { if (!over && deck.src && songs.length > 1 && ++bad <= songs.length) next(); });
    // paused by the device (a call): on at the next press
    el.addEventListener('pause', () => { if (!over && !el.ended) deck.refused = true; });
    const ease = () => { if (over) return; raf = requestAnimationFrame(ease); level += (volume * (low ? 0.35 : 1) - level) * 0.08; out.gain.value = Math.min(1, Math.max(0, level)); };
    put(); ease(); const settle = unlockDecks([deck]);
    return {
        song: () => list[i] ?? null, next, get volume() { return volume; }, setVolume(v) { volume = v; save(KEY, String(v)); }, duck(on) { low = on; }, playing: () => !el.paused,
        stop() { over = true; cancelAnimationFrame(raf); settle(); deck.dispose(); out.disconnect(); },
    };
}
