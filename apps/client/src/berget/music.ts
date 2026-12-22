// The mountain's music. Small and without the game, so the portal has it ready: it starts on the very
// press that opens the mountain (a browser lets a page sound only from a press), while the rest loads.
import { GESTURE_EVENTS } from '../voice/unlock.ts';
import { load, save } from '../storage.ts';
import { SONGS, type Song } from './songs.ts';

const KEY = 'elmhood:fjallet-volym';
export type Music = { song(): Song | null; next(): void; volume: number; setVolume(v: number): void; duck(on: boolean): void; playing(): boolean; stop(): void };

export function startMusic(songs: readonly Song[] = SONGS): Music {
    const el = new Audio(); let i = 0, volume = Math.min(1, Math.max(0, Number(load(KEY) ?? 0.7) || 0)), low = false, level = volume, over = false, bad = 0, raf = 0;
    el.preload = 'auto'; el.volume = volume;
    const put = () => { const s = songs[i]; if (!s) return; el.src = `/radio/songs/${s.file}`; void el.play().catch(() => {}); };
    const next = () => { if (songs.length) { i = (i + 1) % songs.length; put(); } };
    el.addEventListener('ended', next);
    el.addEventListener('playing', () => { bad = 0; });
    // a file that isn't there: the next one, but not round and round for ever
    el.addEventListener('error', () => { if (!over && ++bad <= songs.length && songs.length > 1) next(); });
    // refused (no press yet): on the next press
    const press = () => { if (!over && el.paused && el.src) void el.play().catch(() => {}); };
    for (const t of GESTURE_EVENTS) addEventListener(t, press, { capture: true, passive: true });
    const ease = () => { if (over) return; raf = requestAnimationFrame(ease); level += (volume * (low ? 0.35 : 1) - level) * 0.08; el.volume = Math.min(1, Math.max(0, level)); };
    put(); ease();
    return {
        song: () => songs[i] ?? null, next, get volume() { return volume; }, setVolume(v) { volume = v; save(KEY, String(v)); }, duck(on) { low = on; }, playing: () => !el.paused,
        stop() { over = true; cancelAnimationFrame(raf); for (const t of GESTURE_EVENTS) removeEventListener(t, press, { capture: true }); el.pause(); el.removeAttribute('src'); el.load(); },
    };
}
