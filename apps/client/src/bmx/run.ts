// A turn in the factory: the combo that is being made, what has been counted in, the two minutes when one rides against the
// clock, and the best there has been. Pure: it is told what happened (sim.ts) and tells what to show.
import { LINK, add, newCombo, worth, type Combo } from './tricks.ts';
import type { Event } from './sim.ts';

export type Mode = 'free' | 'clock';
export const LONG = 120;
export type Best = { clock: number; combo: number };
export type Show = { type: 'trick'; name: string; points: number } | { type: 'banked'; points: number; names: string[]; record: boolean } | { type: 'lost'; points: number } | { type: 'over'; points: number; record: boolean };
export type Run = { mode: Mode; score: number; combo: Combo; left: number; /** the clock is out, but a combo in the air may still land */ late: boolean; over: boolean; tricks: number; falls: number; top: { points: number; names: string[] } };
export const newRun = (mode: Mode): Run => ({ mode, score: 0, combo: newCombo(), left: LONG, late: false, over: false, tricks: 0, falls: 0, top: { points: 0, names: [] } });

export function happened(run: Run, e: Event, out: Show[]) {
    if (run.over) return;
    if (e.type === 'land') { for (const [name, p] of e.got) { out.push({ type: 'trick', name, points: add(run.combo, name, p) }); run.tricks++; } if (run.combo.times) run.combo.left = LINK; }
    else if (e.type === 'crash') { run.falls++; const p = worth(run.combo); run.combo = newCombo(); if (p) out.push({ type: 'lost', points: p }); }
}
/** `busy`: in the air or on a rail, where a combo waits. */
export function tick(run: Run, dt: number, busy: boolean, best: Best, out: Show[]) {
    if (run.over) return;
    if (run.mode === 'clock' && !run.late && (run.left = Math.max(0, run.left - dt)) <= 0) run.late = true;
    if (run.combo.times && !busy && ((run.combo.left -= dt) <= 0 || run.late)) {
        const points = worth(run.combo), names = run.combo.names, record = points > best.combo; run.score += points; if (record) best.combo = points; if (points > run.top.points) run.top = { points, names }; run.combo = newCombo(); out.push({ type: 'banked', points, names, record });
    }
    if (run.late && !busy && !run.combo.times) { run.over = true; const record = run.score > best.clock; if (record) best.clock = run.score; out.push({ type: 'over', points: run.score, record }); }
}
