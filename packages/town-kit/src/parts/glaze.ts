import type { Color } from 'three';
import type { Wall } from '../hand.ts';

export type GlazeOptions = {
    frame: Color;
    /** the reveal round it (default: the frame's colour) */
    reveal?: Color;
    /** upright divisions, and horizontal ones */
    cols?: number; rows?: number;
    /** frame and bar widths */
    fw?: number; bar?: number;
    depth?: number;
    sill?: Color;
    seed?: number;
};

/** A window (or any glazed opening) with few triangles: a pane set back in the wall, flat frames. */
export function glaze(w: Wall, a: number, y: number, wd: number, h: number, o: GlazeOptions) {
    const a0 = a - wd / 2, a1 = a + wd / 2, y1 = y + h, d = o.depth ?? 0.12, fw = o.fw ?? 0.07, bar = (o.bar ?? 0.05) / 2;
    const col = o.reveal ?? o.frame, fo = -d + 0.03;
    w.holes.push([a0, a1, y, y1]);
    const seed = o.seed ?? Math.abs((a * 7.31 + y * 3.7) % 1);
    w.pane(a0, a1, y, y1, -d, seed);
    const { m, at } = w;
    m.quad(at(a0, y, 0), at(a0, y1, 0), at(a0, y1, -d), at(a0, y, -d), col, w.f.N(w.tu, w.tv, 0));
    m.quad(at(a1, y, 0), at(a1, y1, 0), at(a1, y1, -d), at(a1, y, -d), col, w.f.N(-w.tu, -w.tv, 0));
    m.quad(at(a0, y1, 0), at(a1, y1, 0), at(a1, y1, -d), at(a0, y1, -d), col, [0, -1, 0]);
    if (!o.sill) m.quad(at(a0, y, 0), at(a1, y, 0), at(a1, y, -d), at(a0, y, -d), col, [0, 1, 0]);
    w.rect(a0, a0 + fw, y, y1, fo, o.frame);
    w.rect(a1 - fw, a1, y, y1, fo, o.frame);
    w.rect(a0 + fw, a1 - fw, y1 - fw, y1, fo, o.frame);
    w.rect(a0 + fw, a1 - fw, y, y + fw, fo, o.frame);
    const cols = o.cols ?? 1, rows = o.rows ?? 1;
    for (let i = 1; i < cols; i++) { const x = a0 + (wd * i) / cols; w.rect(x - bar, x + bar, y + fw, y1 - fw, fo, o.frame); }
    for (let i = 1; i < rows; i++) { const q = y + (h * i) / rows; w.rect(a0 + fw, a1 - fw, q - bar, q + bar, fo, o.frame); }
    if (o.sill) w.block(a0 - 0.04, a1 + 0.04, y - 0.06, y, -d, 0.06, o.sill);
}
