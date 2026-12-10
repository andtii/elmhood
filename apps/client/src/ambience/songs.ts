// What each bird sings, as notes for one oscillator (pure, tested). Made up from how the birds
// sound: no recordings. A note glides from f0 to f1 (Hz), `t` s into the song, `d` s long.

export type Note = { t: number; d: number; f0: number; f1: number; g: number };
export type Song = { wave: OscillatorType; notes: Note[] };
export type Species = 'greattit' | 'blackbird' | 'chaffinch' | 'warbler' | 'sparrow' | 'robin' | 'pigeon' | 'cuckoo' | 'crow' | 'jackdaw' | 'owl';

type R = () => number;
const song = (wave: OscillatorType, fill: (add: (gap: number, d: number, f0: number, f1?: number, g?: number) => void) => void): Song => {
    const notes: Note[] = [];
    let t = 0;
    fill((gap, d, f0, f1 = f0, g = 1) => { t += gap; notes.push({ t, d, f0, f1, g }); t += d; });
    return { wave, notes };
};

const SING: Record<Species, (r: R) => Song> = {
    // talgoxe: "ti-ta ti-ta ti-ta"
    greattit: (r) => song('sine', (n) => {
        const hi = 4600 + r() * 600, lo = hi * 0.76, k = 3 + Math.floor(r() * 4);
        for (let i = 0; i < k; i++) { n(0.05, 0.1, hi, hi * 0.97, 0.8); n(0.03, 0.13, lo, lo * 0.98); }
    }),
    // koltrast: a few slow fluted notes, then a thin squeaky end
    blackbird: (r) => song('sine', (n) => {
        const k = 4 + Math.floor(r() * 4);
        for (let i = 0; i < k; i++) { const f = 1600 + r() * 1100; n(0.03 + r() * 0.06, 0.12 + r() * 0.22, f, f * (0.82 + r() * 0.4)); }
        for (let i = 0; i < 3 + r() * 4; i++) { const f = 3800 + r() * 2200; n(0.02, 0.05, f, f * (0.8 + r() * 0.5), 0.35); }
    }),
    // bofink: a falling rattle and a flourish
    chaffinch: (r) => song('sine', (n) => {
        const top = 4500 + r() * 400;
        for (let i = 0; i < 11; i++) { const f = top - i * 140; n(0.045 - i * 0.002, 0.07, f * 1.08, f * 0.85, 0.5 + i * 0.04); }
        n(0.03, 0.1, 2600, 4200); n(0.02, 0.14, 4300, 2400);
    }),
    // lövsångare: a soft falling verse
    warbler: (r) => song('sine', (n) => {
        const top = 5000 + r() * 500;
        for (let i = 0; i < 14; i++) { const f = top * (1 - i * 0.034) * (0.97 + r() * 0.06); n(0.05, 0.1 + i * 0.004, f, f * 0.88, 0.4 + 0.6 * Math.sin((i / 13) * Math.PI)); }
    }),
    // gråsparv: single chirps
    sparrow: (r) => song('triangle', (n) => {
        for (let i = 0; i < 1 + r() * 5; i++) { const f = 3300 + r() * 900; n(0.05 + r() * 0.25, 0.04, f * 0.85, f * 1.3, 0.8); n(0, 0.05, f * 1.3, f * 0.8, 0.6); }
    }),
    // rödhake: thin trickling runs, the one that sings on into the autumn
    robin: (r) => song('sine', (n) => {
        let f = 5500;
        for (let i = 0; i < 12 + r() * 8; i++) { f = Math.min(7600, Math.max(2600, f * (0.8 + r() * 0.42))); n(0.015 + r() * 0.05, 0.04 + r() * 0.08, f, f * (0.85 + r() * 0.3), 0.4 + r() * 0.5); }
    }),
    // ringduva: "ho-HOO hoo, ho-hoo"
    pigeon: (r) => song('sine', (n) => {
        const f = 430 + r() * 40;
        for (let k = 0; k < 2 + Math.floor(r() * 2); k++) { n(0.35, 0.22, f * 0.95, f, 0.6); n(0.06, 0.5, f * 1.08, f, 1); n(0.1, 0.42, f, f * 0.95, 0.8); n(0.2, 0.2, f, f, 0.6); n(0.06, 0.3, f, f * 0.96, 0.7); }
    }),
    // gök
    cuckoo: (r) => song('sine', (n) => {
        const f = 640 + r() * 30;
        for (let k = 0; k < 4 + r() * 5; k++) { n(k ? 0.75 : 0, 0.16, f, f * 0.98); n(0.12, 0.26, f * 0.8, f * 0.79, 0.9); }
    }),
    crow: (r) => song('sawtooth', (n) => {
        for (let k = 0; k < 2 + r() * 2; k++) n(k ? 0.22 : 0, 0.3, 620 + r() * 60, 470, 0.5);
    }),
    // kaja: "kja!"
    jackdaw: (r) => song('sawtooth', (n) => {
        for (let k = 0; k < 1 + r() * 2; k++) n(k ? 0.18 : 0, 0.11, 1250 + r() * 250, 780, 0.45);
    }),
    // kattuggla: "hoo ... hu, hu-hooo"
    owl: (r) => song('sine', (n) => {
        const f = 740 + r() * 60;
        n(0, 0.7, f * 0.95, f * 0.9, 0.9); n(2.2, 0.12, f * 0.85, f * 0.85, 0.5); n(0.35, 0.12, f * 0.85, f * 0.85, 0.6); n(0.1, 1.2, f, f * 0.86);
    }),
};

export const sing = (sp: Species, r: R): Song => SING[sp](r);
export const songLength = (s: Song) => s.notes.reduce((m, n) => Math.max(m, n.t + n.d), 0);
