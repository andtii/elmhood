import type { Color } from 'three';
import type { Wall } from '../hand.ts';

/** A thin railing across a French window: two rails and a few uprights. */
export function frenchRail(w: Wall, a: number, y: number, wd: number, col: Color, out = 0.08) {
    const a0 = a - wd / 2 - 0.05, a1 = a + wd / 2 + 0.05;
    for (const q of [y + 0.05, y + 0.95]) w.block(a0, a1, q, q + 0.04, 0, out, col);
    const n = Math.max(4, Math.round(wd / 0.16));
    for (let i = 0; i <= n; i++) { const x = a0 + ((a1 - a0) * i) / n; w.rect(x - 0.01, x + 0.01, y + 0.05, y + 0.95, out - 0.01, col); }
}
