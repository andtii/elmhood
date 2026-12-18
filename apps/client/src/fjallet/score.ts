// Paradisfjället's music, written as notes (pure, tested): a hard, driving track of our own at 140
// beats a minute in F minor, i–VI–III–VII a bar each (Fm, Db, Ab, Eb), in phrases of eight bars.
// Three levels, by how hard one rides:
//   0 the menu: a filtered pad, a soft kick and hats, the bass held back;
//   1 riding: a breakbeat (kick, snare, ghost notes, sixteenth hats), a rolling distorted bass,
//     supersaw chord stabs on the offbeats, a crash on each phrase's first beat and a riser into it;
//   2 the turbo: all that, louder and brighter, plus the lead's hook, open hats and a snare roll.
// Sounded by music.ts.

export const BPM = 140;
/** One sixteenth (s). */
export const STEP = 60 / BPM / 4;

export type Voice = 'kick' | 'snare' | 'hat' | 'open' | 'crash' | 'rise' | 'bass' | 'stab' | 'pad' | 'lead';
/** A note on a step: its voice, its pitch (MIDI, 0 for the drums), how long (steps), how loud (0..1). */
export type Note = { v: Voice; m: number; len: number; vel: number };

// F minor: the chords' roots (MIDI, bass octave) and their tones
const CHORDS: { root: number; tones: number[] }[] = [
    { root: 41, tones: [65, 68, 72] }, // Fm  (F A♭ C)
    { root: 37, tones: [61, 65, 68] }, // D♭  (D♭ F A♭)
    { root: 44, tones: [63, 68, 72] }, // A♭  (E♭ A♭ C)
    { root: 39, tones: [63, 67, 70] }, // E♭  (E♭ G B♭)
];
// the breakbeat over a bar's sixteen steps
const KICK = [1, 0, 0, 0, 0, 0, 0.8, 0, 0, 0, 1, 0, 0, 0, 0, 0];
const SNARE = [0, 0, 0, 0, 1, 0, 0, 0.25, 0, 0.2, 0, 0, 1, 0, 0, 0.35];
// the bass: which steps sound and how far over the root (semitones), a rolling sixteenth line
const BASS: (number | null)[] = [0, null, 0, 12, null, 0, 0, null, 0, null, 12, 0, null, 0, 10, 12];
// the stabs: the offbeats that push the groove
const STABS = [3, 6, 11, 14];
// the lead's hook over two bars: [step, semitones over F4, length]
const HOOK: [number, number, number][] = [
    [0, 12, 2], [2, 15, 2], [4, 12, 1], [6, 10, 2], [8, 12, 4], [12, 7, 2], [14, 8, 2],
    [16, 12, 2], [18, 15, 2], [20, 17, 2], [22, 15, 2], [24, 19, 6], [30, 17, 2],
];

/** The chord of bar `bar`. */
export const chordOf = (bar: number) => CHORDS[((bar % 4) + 4) % 4]!;

/** What sounds on step `step` (0..15) of bar `bar` at intensity `level`. */
export function notesAt(bar: number, step: number, level: number): Note[] {
    const out: Note[] = [];
    const c = chordOf(bar), phrase = ((bar % 8) + 8) % 8;
    // the pad: the chord held for the bar, loudest in the menu
    if (step === 0) for (const t of c.tones) out.push({ v: 'pad', m: t - 12, len: 16, vel: level ? 0.35 : 0.75 });
    if (level === 0) {
        // the menu: a heartbeat of a kick, soft hats, the bass's root now and then
        if (step === 0 || step === 10) out.push({ v: 'kick', m: 0, len: 1, vel: 0.5 });
        if (step % 4 === 2) out.push({ v: 'hat', m: 0, len: 1, vel: 0.2 });
        if (step === 0) out.push({ v: 'bass', m: c.root, len: 6, vel: 0.5 });
        return out;
    }
    const hot = level > 1;
    // drums
    if (KICK[step]) out.push({ v: 'kick', m: 0, len: 1, vel: KICK[step]! });
    let sn = SNARE[step]!;
    if (phrase === 7 && step >= 8) sn = Math.max(sn, 0.3 + (step - 8) * 0.09);   // a roll into the next phrase
    if (hot && step % 2 === 1 && step > 12) sn = Math.max(sn, 0.4);
    if (sn) out.push({ v: 'snare', m: 0, len: 1, vel: Math.min(1, sn) });
    if (hot && (step === 2 || step === 10)) out.push({ v: 'open', m: 0, len: 2, vel: 0.55 });
    else out.push({ v: 'hat', m: 0, len: 1, vel: step % 4 === 2 ? 0.55 : step % 2 ? 0.22 : 0.35 });
    if (phrase === 0 && step === 0) out.push({ v: 'crash', m: 0, len: 16, vel: hot ? 1 : 0.8 });
    if (phrase === 7 && step === 0) out.push({ v: 'rise', m: 0, len: 16, vel: hot ? 1 : 0.7 });
    // the bass
    const b = BASS[step];
    if (b !== null && b !== undefined) out.push({ v: 'bass', m: c.root + b, len: 1, vel: step % 4 === 0 ? 1 : 0.75 });
    // the stabs: the chord, short
    if (STABS.includes(step)) for (const t of c.tones) out.push({ v: 'stab', m: t, len: 1, vel: hot ? 0.9 : 0.7 });
    // the hook in the turbo
    if (hot) {
        const at = (((bar % 2) + 2) % 2) * 16 + step;
        for (const [s, semis, len] of HOOK) if (s === at) out.push({ v: 'lead', m: 65 + semis, len, vel: 0.85 });
    }
    return out;
}

/** A MIDI note's frequency (Hz). */
export const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
