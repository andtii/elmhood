// The player's board: the wheels' roll (a low rumble, rougher on paving, silent in the air), the
// clack of an ollie's pop and of a landing, the scrape of a grind and a slide. Synthesized from
// noise, on the soundscape's bus (ambience/bus.ts), so the "Omgivning" volume and the ducking hold.
// Only the player's own; others' boards are heard through nothing yet.
import { ambienceBus } from '../ambience/bus.ts';

import { softNoise, synth } from '../ambience/synth.ts';
import type { Surface } from '../ambience/town.ts';

const deck = synth({ tone: .002, hiss: .002 }, true);
const texture = { park: 145, asphalt: 235, stone: 430, gravel: 680, grass: 1150, forest: 890, snow: 320 };
let roll: { src: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode } | null = null;
/** the air past one's ears, from a run's speed on */
let wind: { src: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode } | null = null;
let grind: { src: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode } | null = null;

/** What the riding says each frame (skater.ts): speed on the ground, how rough, grinding. */
export const boardSound = { v: 0, surface: 'asphalt' as Surface | 'park', ledge: false, grinding: false, slide: false, on: false, /** off the ground: no wheels heard, the wind still */ air: false, /** a bicycle or a BMX: the air is heard rushing past */ rush: false };

function loop(freq: number, q: number, type: BiquadFilterType) {
    const bus = ambienceBus(), ac = bus.ac;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = softNoise(ac); src.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.value = 0;
    src.connect(f).connect(g).connect(bus.outdoors);
    src.start();
    return { src, f, g };
}

/** A short knock: a pop, a landing, a board hitting the ground. */
export function clack(gain = 0.06, freq = 900) {
    try {
        deck.hiss(.105, gain, freq, 1.4);
        deck.tone(freq * .24, .085, gain * .35, 'triangle', 0, .56);
        if (freq < 950) deck.hiss(.07, gain * .55, freq * 2, 1.6, .024);
    } catch { /* no audio: fine */ }
}

/** Every frame: the loops follow what the board does. */
export function skateSounds(_dt: number) {
    try {
        const s = boardSound;
        if (!s.on && !roll && !grind) return;
        const ac = ambienceBus().ac;
        if (ac.state !== 'running') return;
        const t = ac.currentTime;
        if (s.on && !roll) roll = loop(220, 0.8, 'lowpass');
        if (s.on && !grind) grind = loop(2600, 2.5, 'bandpass');
        if (s.on && s.rush && !wind) wind = loop(420, 0.7, 'bandpass');
        if (wind) {
            const w = s.on && s.rush ? Math.max(0, s.v - 5) : 0;
            wind.g.gain.setTargetAtTime(Math.min(0.075, w * w * 0.0007), t, 0.2);
            wind.f.frequency.setTargetAtTime(380 + w * 55, t, 0.25);
        }
        if (roll) {
            const want = s.on && !s.grinding && !s.air ? Math.min(0.05, s.v * 0.006) * (s.surface === 'gravel' ? 1.45 : 1) : 0;
            roll.g.gain.setTargetAtTime(want, t, 0.06);
            roll.f.frequency.setTargetAtTime(texture[s.surface] + s.v * 22, t, 0.1);
        }
        if (grind) {
            grind.f.frequency.setTargetAtTime(s.ledge ? 660 : 2450 + 26 * s.v, t, .03);
            grind.f.Q.value = s.ledge ? .8 : 3.2;
            grind.g.gain.setTargetAtTime(s.on && s.grinding ? (s.slide ? .045 : .035) : 0, t, .04);
        }
        if (!s.on && roll && roll.g.gain.value < 0.0005) { roll.src.stop(); roll = null; grind?.src.stop(); grind = null; wind?.src.stop(); wind = null; }
    } catch { /* no audio: fine */ }
}

/** Two pitched knocks through the same deck bus as a catch. */
export function accent(ready: boolean) {
    try {
        const f = ready ? 525 : 330;
        deck.tone(f, .13, .045, 'triangle', 0, .92);
        deck.tone(f * 1.5, .2, .04, 'triangle', .075, .98);
    } catch { /* muted */ }
}
