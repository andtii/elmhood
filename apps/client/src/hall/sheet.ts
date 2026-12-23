// What a hall's board or screen is drawn on, over and over: a canvas and its texture, there only while somebody is near.
import { CanvasTexture, SRGBColorSpace } from 'three';

export type Sheet = { g: CanvasRenderingContext2D; tex: CanvasTexture; drop(): void };

export function newSheet(w: number, h: number, anisotropy: number): Sheet {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace; tex.anisotropy = anisotropy;
    return { g: canvas.getContext('2d')!, tex, drop() { tex.dispose(); canvas.width = canvas.height = 0; } };
}

/** A sheet with room for so many rows. */
export type Rows = { atlas: Sheet | null; rows: number };
/** As heldSheet, for one that must have `rows` rows: with another number the old one is let go of and a new one made
 *  (a texture can't change its size). True when it is another sheet than before, to be painted and put up. */
export function heldRows(v: Rows, rows: number, d: number, show: number, make: (rows: number) => Sheet): boolean {
    const was = v.atlas;
    if (was && rows !== v.rows) { was.drop(); v.atlas = null; }
    v.rows = rows;
    v.atlas = heldSheet(v.atlas, d, show, () => make(rows));
    return v.atlas !== was;
}

/** What `now` is to be `d` metres off: made nearer than `show`, let go of 30 m beyond it, so it isn't made again at once. */
export function heldSheet(now: Sheet | null, d: number, show: number, make: () => Sheet): Sheet | null {
    if (d < show) return now ?? make();
    if (now && d > show + 30) { now.drop(); return null; }
    return now;
}
