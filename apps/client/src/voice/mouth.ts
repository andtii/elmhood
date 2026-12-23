// The mouth of somebody who speaks, from the sound of their voice: how open it is by how loud, and its shape by where in the spectrum the
// sound lies (wide for e and i, round for o and u, open for a, shut for m, b, p and silence, nearly shut for s). A few bands of an analyser
// the voice has anyway, no recognition of words; nothing is kept or sent. Pure, tested on made-up vowels (vowels.ts).

/** What an animator moves the mouth by. */
export type Mouth = {
    /** 0 shut .. 1 as open as it goes */ open: number;
    /** -1 round (o, u) .. 1 wide (e, i) */ wide: number;
    /** 0..1, for a moment: a word said harder than the rest */ stress: number;
    /** they are in the middle of saying something: shut lips are between two sounds, not a face at rest */ says: boolean;
};
export const newMouth = (): Mouth => ({ open: 0, wide: 0, stress: 0, says: false });

/** The bands (Hz): the first formant of a shut or round mouth, that of an open one, the second of a and o, that of e and i, hissing. */
const BANDS = [[180, 480], [520, 900], [900, 1500], [1750, 3200], [4500, 7500]] as const;
/** What a moment of sound is like: its loudness (RMS), and each band's share of it, the high ones lifted as the ear does. */
export type Sound = { rms: number; bands: [number, number, number, number, number] };
export const newSound = (): Sound => ({ rms: 0, bands: [0, 0, 0, 0, 0] });

/** The newest so many samples say how loud it is now (some 11 ms). */
const NEWEST = 512;
/** Reads a moment: `wave` the samples up to now, `spectrum` in dB (an AnalyserNode's), `rate` samples a second. */
export function soundOf(wave: Float32Array, spectrum: Float32Array, rate: number, out: Sound): Sound {
    let s = 0;
    for (let i = Math.max(0, wave.length - NEWEST); i < wave.length; i++) s += wave[i]! * wave[i]!;
    out.rms = Math.sqrt(s / Math.min(NEWEST, wave.length));
    const hz = rate / 2 / spectrum.length;
    let all = 0;
    for (let b = 0; b < BANDS.length; b++) {
        const [from, to] = BANDS[b]!;
        let p = 0;
        for (let k = Math.ceil(from / hz), last = Math.min(spectrum.length - 1, Math.floor(to / hz)); k <= last; k++) {
            const db = spectrum[k]!, f = (k * hz) / 1000;
            if (db > -110) p += 10 ** (db / 10) * f * f;
        }
        all += out.bands[b] = p;
    }
    for (let b = 0; b < BANDS.length; b++) out.bands[b] = all > 0 ? out.bands[b]! / all : 0;
    return out;
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const dB = (share: number) => 10 * Math.log10(share + 1e-9);
/** The shape of the mouth that makes such a sound: `jaw` how far down (0..1) as it is sung out, `wide` as a Mouth's. */
export function shapeOf(bands: Sound['bands']): { jaw: number; wide: number } {
    // hissing: the teeth together, the lips apart
    if (bands[4] > 0.6) return { jaw: 0.12, wide: 0.5 };
    const [low, mid, high, front] = [dB(bands[0]), dB(bands[1]), dB(bands[2]), dB(bands[3])], up = (x: number, from: number, to: number) => clamp((x - from) / (to - from), 0, 1);
    // e and i have more up at their second formant than below it; o and u have next to nothing over 900 Hz
    const wide = up(front - high, -3, 7), round = up(front - high, -5, -11) * up(high, -19, -24);
    // an a has its first formant high up and the second close over it, and little under them; the others are more or less narrow
    const a = up(high, -15, -7) * up(low, -5, -13), hum = up(low, -3, -1.5) * up(high, -20, -16) * up(front, -22, -27);
    return { jaw: (0.26 + 0.74 * a + (1 - a) * (0.3 * bands[1] + 0.16 * wide * up(mid, -19, -10))) * (1 - 0.85 * hum), wide: (wide - round) * (1 - hum) };
}

/** Quieter than this nobody speaks (RMS); the loudest a voice is taken for as it begins; how fast that is forgotten (s). */
const FLOOR = 0.006, LOUD = 0.08, FORGETS = 4;
/** So far under a voice's own loudest the mouth is shut, and so far it is all open (dB). */
const SHUT = -26, WIDE_OPEN = -5;
/** Quick to open, slower to close; the shape in between (s). */
const OPENS = 0.026, CLOSES = 0.075, SHAPES = 0.055;
/** Lips shut for longer than this are a pause, no sound of a word (s). */
const PAUSE = 0.32;

/** One voice's mouth through time. */
export class Lips {
    readonly now = newMouth();
    private loud = LOUD; private noise = FLOOR; private mean = 0; private quiet = 9;
    /** `dt` s on, with what is heard now. */
    hear({ rms, bands }: Sound, dt: number): Mouth {
        const m = this.now, to = (at: number, goal: number, time: number) => at + (goal - at) * (1 - Math.exp(-dt / time));
        // how loud this voice gets, and the room behind it when nobody says anything
        this.loud = Math.max(rms, LOUD * 0.25, to(this.loud, LOUD * 0.25, FORGETS * 3));
        this.noise = rms < this.noise ? to(this.noise, rms, 0.2) : to(this.noise, Math.min(rms, 0.03), 2.2);
        const voice = rms > Math.max(FLOOR, this.noise * 2.2), db = 20 * Math.log10(Math.max(1e-6, rms / this.loud));
        const how = voice ? clamp((db - SHUT) / (WIDE_OPEN - SHUT), 0, 1) : 0, s = shapeOf(bands), open = how * s.jaw;
        m.open = to(m.open, open, open > m.open ? OPENS : CLOSES);
        if (voice) m.wide = to(m.wide, s.wide, SHAPES);
        this.quiet = voice ? 0 : this.quiet + dt;
        m.says = this.quiet < PAUSE;
        // harder than they have been saying it: for a moment
        this.mean = to(this.mean, voice ? how : this.mean * 0.98, 0.9);
        const hard = voice && how > 0.8 && how - this.mean > 0.22 ? 1 : 0;
        m.stress = to(m.stress, hard, hard ? 0.05 : 0.28);
        if (!m.says) { m.wide = to(m.wide, 0, 0.1); m.stress = to(m.stress, 0, 0.1); }
        return m;
    }
}

/** A mouth as it was a moment ago: the loudspeaker says it so much later than the page has it (a headset over Bluetooth: a fifth of a second). */
export class Late {
    private readonly was: { at: number; m: Mouth }[] = [];
    private readonly out = newMouth();
    /** The mouth `late` ms ago, `now` (ms) being `m`. */
    of(m: Mouth, now: number, late: number): Mouth {
        const { was, out } = this;
        if (late < 8) { was.length = 0; return m; }
        // (kept and used again, never more than the lateness needs)
        const kept = was.length > 40 || (was.length > 1 && was[1]!.at <= now - late) ? was.shift()! : { at: 0, m: newMouth() };
        kept.at = now; Object.assign(kept.m, m);
        was.push(kept);
        return Object.assign(out, was[0]!.m);
    }
}
