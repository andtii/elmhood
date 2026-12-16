// The overlay's test ("Mät"): what the picture costs on this very device, part by part, for the
// report. First the game as it runs, a few seconds at a time with something changed (what the
// browser does with the picture counts too, and the display's beat); then the parts of the town
// one by one (parts.ts). Everything is put back, also when it is stopped half-way.
import { PAIRS } from './pairs.ts';
import { PARTS, price, type Prices, type Stage } from './parts.ts';

export type Held = { /** nothing drawn */ blank: boolean; /** the shadow map kept as it is */ flat: boolean };
/** Frames in a row: how many, ms each on average, and the share that missed a 60 Hz beat. */
export type Run = { name: string; frames: number; avg: number; late: number };

/** ms: the first of them don't count (what was changed settles), and how long to look */
const SETTLE = 700, LOOK = 2200;

export function runOf(name: string, ms: readonly number[]): Run {
    const sum = ms.reduce((a, b) => a + b, 0);
    return { name, frames: ms.length, avg: ms.length ? sum / ms.length : NaN, late: ms.length ? ms.filter((v) => v > 20).length / ms.length : 0 };
}

const n1 = (v: number) => v.toFixed(1).replace('.', ',');

/** to the hundredth, with its sign: ways on trial differ by little */
const signed = (v: number) => (v >= 0.005 ? '+' : '') + v.toFixed(2).replace('.', ',').replace(/^-0,00$/, '0,00');

/** The report's lines. */
export function trialText(runs: readonly Run[], p: Prices): string {
    const tried = p.parts.filter((x) => x.pair);
    const parts = p.parts.filter((x) => !x.pair).sort((a, b) => b.saved - a.saved), sure = parts.filter((x) => x.low >= 0.05), not = parts.filter((x) => !sure.includes(x));
    return [
        'test, bilder i spelet (ms per bild, andel över 20 ms):',
        ...runs.map((r) => `  ${r.name}: ${n1(r.avg)} ms, ${Math.round(r.late * 100)} %`),
        `test, ritat i ett sträck: ${n1(p.frame)} ms per bild (på klockan ${n1(p.wall)}, varav sidan ${n1(p.js)}), skuggkartan ${p.shadows < 0 ? '' : '+'}${n1(p.shadows)} ms`,
        ...sure.map((x) => `  utan ${x.name}: ${n1(-x.saved)} ms (${n1(-x.high)} till ${n1(-x.low)})`),
        ...(not.length ? [`  märks inte säkert: ${not.map((x) => `${x.name} (${n1(-x.high)} till ${n1(-x.low)})`).join(', ')}`] : []),
        ...(tried.length ? ['test, på prov mot som det är nu (ms per bild, mittersta hälften av varven):'] : []),
        ...tried.map((x) => `  ${x.name}: ${signed(-x.saved)} ms (${signed(-x.high)} till ${signed(-x.low)})`),
    ].join('\n');
}

const look = (step: () => void) => new Promise<number[]>((done, failed) => {
    const out: number[] = [], t0 = performance.now();
    let last = NaN;
    const tick = (t: number) => {
        try { step(); } catch (e) { failed(e); return; }
        if (t - t0 > SETTLE) { if (!Number.isNaN(last)) out.push(t - last); last = t; }
        if (t - t0 < SETTLE + LOOK) requestAnimationFrame(tick); else done(out);
    };
    requestAnimationFrame(tick);
});

export async function runTrial(s: Stage, held: Held, step: (what: string, share: number) => void): Promise<string> {
    const { gl } = s, ratio = gl.getPixelRatio(), bare = document.body.classList;
    const states: [string, () => void][] = [
        ['som det är', () => {}],
        ['skuggkartan ritas aldrig om', () => { held.flat = true; }],
        ['utan HUD', () => { bare.add('perf-bare'); }],
        ['tre av fyra bildpunkter bort', () => { gl.setPixelRatio(ratio / 2); }],
        ['ingenting ritas', () => { held.blank = true; }],
        ['som det är igen', () => {}],
    ];
    const back = () => { held.flat = held.blank = false; bare.remove('perf-bare'); if (gl.getPixelRatio() !== ratio) gl.setPixelRatio(ratio); };
    const runs: Run[] = [], HALF = 0.5;
    try {
        for (const [i, [name, on]] of states.entries()) {
            on();
            runs.push(runOf(name, await look(() => step(name, (i / states.length) * HALF))));
            back();
        }
    } finally { back(); }
    const prices = await price(s, [...PARTS, ...PAIRS], { rounds: 5, block: 60, step: (what, share) => step(PAIRS.some((x) => x.name === what) ? what : `utan ${what}`, HALF + share * HALF) });
    return trialText(runs, prices);
}
