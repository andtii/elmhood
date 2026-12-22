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

/** What `now` is to be `d` metres off: made nearer than `show`, let go of 30 m beyond it, so it isn't made again at once. */
export function heldSheet(now: Sheet | null, d: number, show: number, make: () => Sheet): Sheet | null {
    if (d < show) return now ?? make();
    if (now && d > show + 30) { now.drop(); return null; }
    return now;
}
