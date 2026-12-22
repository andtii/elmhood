import { Color } from 'three';
import type { Wall } from '../hand.ts';
import { barRail } from './bar-rail.ts';

export type BalconyOptions = {
    slab: Color; rail: Color;
    /** upright bars instead of a solid panel */
    bars?: boolean;
    /** how far apart they stand (m) */
    gap?: number;
    /** glass from the rail up to this height (an enclosed balcony) */
    glass?: number;
    depth?: number;
    railH?: number;
};

const GLASS = new Color('#7f929b');

/** A balcony on wall w centred at a, its floor at y: slab, rail, and glazing above the rail. */
export function balcony(w: Wall, a: number, wd: number, y: number, o: BalconyOptions) {
    const D = o.depth ?? 1.4, a0 = a - wd / 2, a1 = a + wd / 2, h = o.railH ?? 1.05;
    w.block(a0, a1, y - 0.16, y, 0, D, o.slab);
    if (o.bars) {
        barRail(w, a0, a1, y, h, D - 0.03, o.rail, o.gap ?? 0.14, wd / 2);
        for (const e of [a0, a1 - 0.04]) { w.block(e, e + 0.04, y + h - 0.05, y + h, 0, D, o.rail); for (let d = o.gap ?? 0.2; d < D; d += o.gap ?? 0.2) w.block(e + 0.01, e + 0.03, y, y + h, d, d + 0.02, o.rail); }
    } else {
        // thin panels with both sides: the far one is seen from the neighbour's end
        w.block(a0, a1, y + 0.05, y + h, D - 0.05, D, o.rail);
        for (const e of [a0, a1 - 0.04]) w.block(e, e + 0.04, y + 0.05, y + h, 0, D, o.rail);
    }
    if (o.glass) {
        const n = Math.max(2, Math.round(wd / 1.1)), y0 = y + h, y1 = y0 + o.glass;
        for (let i = 0; i < n; i++) {
            const p = a0 + (wd * i) / n, q = a0 + (wd * (i + 1)) / n;
            w.pane(p + 0.03, q - 0.03, y0, y1, D - 0.02, 0.35 + i * 0.07);
            w.rect(p - 0.03, p + 0.03, y0, y1, D - 0.015, o.slab);
        }
        for (const e of [a0, a1]) {
            const t = e === a0 ? -1 : 1;
            w.m.quad(w.at(e, y0, 0), w.at(e, y0, D), w.at(e, y1, D), w.at(e, y1, 0), GLASS, w.f.N(t * w.tu, t * w.tv, 0));
        }
        w.block(a0, a1, y1, y1 + 0.1, 0, D, o.slab);
    }
}
