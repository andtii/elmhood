// A picture painted on a canvas and put on something in the town (a sign, the ground's colours): once the graphics card
// has it, the page lets go of the canvas, which held as many bytes again. Painted anew when the card has lost it.
import { CanvasTexture, SRGBColorSpace } from 'three';

type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void;

const again = new WeakMap<CanvasTexture, () => void>();
let all: WeakRef<CanvasTexture>[] = [], tidy = 64;

/** `paint` gets an empty canvas each time it is asked, and paints all of it. Don't read the texture's `image`: its size is in
 *  `userData.size`. Null where there is nothing to paint on (tests in Node). */
export function canvasPicture(w: number, h: number, paint: Paint, anisotropy = 4): CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    if (!g) return null;
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = anisotropy;
    tex.userData.size = [w, h];
    const draw = () => { canvas.width = w; canvas.height = h; paint(g, w, h); tex.needsUpdate = true; };
    const drop = () => { canvas.width = canvas.height = 0; };
    draw();
    tex.onUpdate = drop;                       // three.js has just sent it
    tex.addEventListener('dispose', () => { again.delete(tex); drop(); });
    again.set(tex, draw);
    all.push(new WeakRef(tex));
    if (all.length > tidy) { all = living(); tidy = 2 * all.length + 64; }
    return tex;
}

const living = () => all.filter((r) => { const t = r.deref(); return !!t && again.has(t); });

/** Paints it anew: what it shows has changed. */
export function repaint(tex: CanvasTexture) { again.get(tex)?.(); }

/** Paints all of them anew: the graphics card has lost them. */
export function repaintAll() { all = living(); for (const r of all) { const t = r.deref(); if (t) repaint(t); } }
