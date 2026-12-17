// Paradisfjället's music, written as notes (pure, tested): a driving track of our own at 128 beats a
// minute in A minor, i–VI–III–VII a bar each (Am, F, C, G). Four layers come in with how hard one rides:
// 0 the menu (a pad and soft hats), 1 riding (kick, clap, bass, an arpeggio), 2 the turbo (a lead, open
// hats, the arpeggio an octave up). Sounded by music.ts.

export const BPM = 128;
/** One sixteenth (s). */
export const STEP = 60 / BPM / 4;

export type Voice = 'kick' | 'clap' | 'hat' | 'open' | 'bass' | 'arp' | 'pad' | 'lead';
/** A note on a step: its voice, its pitch (MIDI, 0 for the drums), how long (steps), how loud (0..1). */
export type Note = { v: Voice; m: number; len: number; vel: number };

// A minor: the chords' roots (MIDI, bass octave) and their tones
const CHORDS: { root: number; tones: number[] }[] = [
    { root: 45, tones: [57, 60, 64] }, // Am
    { root: 41, tones: [53, 57, 60] }, // F
    { root: 48, tones: [55, 60, 64] }, // C
    { root: 43, tones: [55, 59, 62] }, // G
];
// the arpeggio's order over a bar's sixteen steps (indices into the chord, +3 an octave up)
const ARP = [0, 1, 2, 4, 2, 1, 3, 5, 0, 2, 4, 5, 4, 2, 1, 2];
// the lead's hook over two bars: [step, semitones over A4, length]
const HOOK: [number, number, number][] = [
    [0, 7, 3], [3, 5, 3], [6, 3, 2], [8, 0, 4], [12, 3, 2], [14, 5, 2],
    [16, 7, 3], [19, 8, 3], [22, 7, 2], [24, 10, 6], [30, 12, 2],
];

/** The chord of bar `bar`. */
export const chordOf = (bar: number) => CHORDS[((bar % 4) + 4) % 4]!;

/** What sounds on step `step` (0..15) of bar `bar` at intensity `level`. */
export function notesAt(bar: number, step: number, level: number): Note[] {
    const out: Note[] = [];
    const c = chordOf(bar), phrase = bar % 8;
    // the pad: the chord, held for the bar, always
    if (step === 0) for (const t of c.tones) out.push({ v: 'pad', m: t, len: 16, vel: level ? 0.5 : 0.7 });
    // hats: soft eighths in the menu, offbeats and sixteenths riding, open ones in the turbo
    if (level === 0) { if (step % 4 === 2) out.push({ v: 'hat', m: 0, len: 1, vel: 0.25 }); return out; }
    if (step % 4 === 2) out.push({ v: level > 1 ? 'open' : 'hat', m: 0, len: 2, vel: 0.6 });
    else out.push({ v: 'hat', m: 0, len: 1, vel: step % 2 ? 0.18 : 0.3 });
    // four on the floor; the clap on two and four; a fill at the end of each phrase
    if (step % 4 === 0) out.push({ v: 'kick', m: 0, len: 1, vel: 1 });
    if (step === 4 || step === 12) out.push({ v: 'clap', m: 0, len: 1, vel: 0.8 });
    if (phrase === 7 && step >= 12) out.push({ v: 'clap', m: 0, len: 1, vel: 0.35 + (step - 12) * 0.15 });
    // the bass on the offbeats, the root and its octave
    if (step % 4 === 2) out.push({ v: 'bass', m: c.root + (step === 10 ? 12 : 0), len: 2, vel: 0.9 });
    if (step === 15 && phrase % 2) out.push({ v: 'bass', m: c.root + 7, len: 1, vel: 0.6 });
    // the arpeggio, every sixteenth
    const i = ARP[step]!, tone = c.tones[i % 3]! + 12 * Math.floor(i / 3) + (level > 1 ? 12 : 0);
    out.push({ v: 'arp', m: tone, len: 1, vel: step % 4 === 0 ? 0.7 : 0.45 });
    // the lead's hook in the turbo
    if (level > 1) {
        const at = (bar % 2) * 16 + step;
        for (const [s, semis, len] of HOOK) if (s === at) out.push({ v: 'lead', m: 69 + semis, len, vel: 0.8 });
    }
    return out;
}

/** A MIDI note's frequency (Hz). */
export const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
