// Bangolf's sounds, made on the spot (no files): the putter's tock, the ball off a wall or a
// post, the cup's plop, a splash, the crossing's bell, the crowd's cheer, a moose, notes, a fanfare.
// Through the soundscape's bus (section 26): the menu's volume and the ducking hold for them.
import { ambienceBus } from '../ambience/bus.ts';
import { synth, whiteNoise } from '../ambience/synth.ts';
import type { Hole } from './course.ts';
import type { ShotEvent } from './sim.ts';

/** For a hole's own sounds: a `tone` and a `hiss`. */
const { tone, hiss } = synth({ tone: 0.005, hiss: 0.01 });

const safe = (f: () => void) => { try { f(); } catch { /* no sound is no matter */ } };
/** The two everything is made of, for a look's own sounds. */
export const voice = {
    tone: (...a: Parameters<typeof tone>) => safe(() => tone(...a)),
    hiss: (...a: Parameters<typeof hiss>) => safe(() => hiss(...a)),
};

export const sounds = {
    /** Makes the noise the others are cut from (some ms, once), before the first putt needs it. */
    warm: () => safe(() => { whiteNoise(ambienceBus().ac); }),
    putt: (p: number) => safe(() => { hiss(0.05, 0.25 + p * 0.3, 2400, 2); tone(900, 0.06, 0.15, 'triangle'); }),
    wall: (v: number) => safe(() => { hiss(0.04, Math.min(0.35, 0.05 + v * 0.08), 3200, 4); tone(1600, 0.03, Math.min(0.12, v * 0.03), 'square'); }),
    post: (v: number) => safe(() => tone(700, 0.08, Math.min(0.2, 0.04 + v * 0.05), 'triangle')),
    mover: () => safe(() => { tone(220, 0.12, 0.2, 'triangle', 0, 0.7); hiss(0.08, 0.15, 900, 2); }),
    near: () => safe(() => { tone(620, 0.14, 0.09, 'sine', 0, 0.9); tone(460, 0.22, 0.07, 'sine', 0.13); }),
    lip: () => safe(() => { tone(1200, 0.05, 0.12, 'triangle'); tone(900, 0.06, 0.1, 'triangle', 0.06); }),
    cup: () => safe(() => { tone(320, 0.12, 0.35, 'sine', 0, 0.55); tone(180, 0.1, 0.3, 'sine', 0.09, 0.6); }),
    splash: () => safe(() => { hiss(0.45, 0.4, 900, 0.7); hiss(0.25, 0.25, 2600, 1.5, 0.05); tone(500, 0.15, 0.08, 'sine', 0, 0.5); }),
    tunnel: () => safe(() => { tone(160, 0.35, 0.15, 'sawtooth', 0, 1.6); hiss(0.4, 0.12, 400, 1); }),
    fly: (v: number) => safe(() => { hiss(0.5, Math.min(0.2, v * 0.05), 1300, 0.8, 0, 0.15); tone(420, 0.45, 0.06, 'sine', 0, 1.7); }),
    land: (v: number) => safe(() => { tone(190, 0.12, Math.min(0.35, 0.08 + v * 0.08), 'triangle', 0, 0.6); hiss(0.07, Math.min(0.25, v * 0.06), 700, 1); }),
    pad: () => safe(() => { tone(240, 0.3, 0.25, 'triangle', 0, 3); hiss(0.12, 0.15, 1800, 1); }),
    ride: () => safe(() => { hiss(0.5, 0.14, 1000, 1.2, 0, 0.08); tone(300, 0.35, 0.1, 'triangle', 0, 1.4); }),
    kick: (v: number) => safe(() => { tone(880, 0.09, Math.min(0.28, 0.1 + v * 0.04), 'square', 0, 1.5); tone(220, 0.12, 0.2, 'triangle', 0, 0.6); }),
    back: () => safe(() => tone(260, 0.3, 0.15, 'triangle', 0, 0.5)),
    note: (i: number) => safe(() => tone([523, 587, 659, 784, 880, 1047][i % 6]!, 0.35, 0.18, 'triangle')),
    bell: () => safe(() => { for (let k = 0; k < 3; k++) { tone(392, 1.6, 0.18, 'sine', k * 0.7); tone(784, 1.0, 0.06, 'sine', k * 0.7); } }),
    crossing: () => safe(() => { for (let k = 0; k < 6; k++) tone(1250, 0.12, 0.08, 'square', k * 0.25); }),
    moose: () => safe(() => tone(140, 0.9, 0.22, 'sawtooth', 0, 0.6)),
    quack: () => safe(() => { tone(600, 0.12, 0.12, 'sawtooth', 0, 0.6); tone(560, 0.12, 0.1, 'sawtooth', 0.16, 0.6); }),
    horn: () => safe(() => { tone(330, 0.3, 0.12, 'square'); tone(415, 0.3, 0.1, 'square'); }),
    goal: () => safe(() => { hiss(1.6, 0.35, 700, 0.4); hiss(1.2, 0.2, 1800, 0.6, 0.1); tone(1800, 0.25, 0.1, 'sine', 0, 1.2); tone(1800, 0.5, 0.1, 'sine', 0.3, 1.2); }),
    whistle: () => safe(() => tone(1800, 0.5, 0.1, 'sine', 0, 1.3)),
    fanfare: (big: boolean) => safe(() => {
        const ns = big ? [523, 659, 784, 1047, 784, 1047] : [523, 659, 784];
        ns.forEach((f, i) => { tone(f, 0.28, 0.16, 'triangle', i * 0.13); tone(f / 2, 0.28, 0.08, 'square', i * 0.13); });
    }),
};

/** A theme's own sound when the ball meets its thing (a mover or the theme's tunnel). */
export function themeSound(theme: string, look: string) {
    if (look === 'boom') sounds.crossing();
    else if (look === 'duck') sounds.quack();
    else if (look === 'leg') sounds.moose();
    else if (look === 'bus') sounds.horn();
    else if (look === 'keeper') sounds.whistle();
    else if (theme === 'loop') sounds.whistle();
    else sounds.mover();
}

/** What event `e` of a putt on hole `h` sounds like, whatever its look adds. */
export function soundOf(h: Hole, e: ShotEvent) {
    if (e.k === 'wall') sounds.wall(e.v);
    else if (e.k === 'post') { const p = h.posts?.[e.i]; if (p && !Array.isArray(p) && p.kick) sounds.kick(e.v); else sounds.post(e.v); }
    else if (e.k === 'note') sounds.note(e.i);
    else if (e.k === 'mover') themeSound(h.theme, h.movers?.[e.i]?.look ?? '');
    else if (e.k === 'splash') sounds.splash();
    else if (e.k === 'tunnel') { if (h.theme === 'football') sounds.goal(); else sounds.tunnel(); }
    else if (e.k === 'back' || e.k === 'out') sounds.back();
    else if (e.k === 'fly' || e.k === 'land') sounds[e.k](e.v);
    else if (e.k === 'pad' || e.k === 'ride' || e.k === 'lip' || e.k === 'cup') sounds[e.k]();
}
