// A picture painted on a canvas and put on something in the town (a sign, the ground's colours): once the graphics card
// has it, the page lets go of the canvas, which held as many bytes again. Painted anew when the card has lost it.
import { CanvasTexture, SRGBColorSpace } from 'three';

type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void;

const again = new WeakMap<CanvasTexture, () => void>();
let all: WeakRef<CanvasTexture>[] = [], tidy = 64;

/** `paint` gets an empty canvas each time it is asked, and paints all of it: at once, or with 'seen' when it is first drawn, and
 *  till then it holds no canvas (a sign; not what takes long to paint, a tile's ground: it would hold that frame up). Don't read the texture's `image`: its size is in
 *  `userData.size`. Null where there is nothing to paint on (tests in Node). */
export function canvasPicture(w: number, h: number, paint: Paint, anisotropy = 4, when: 'now' | 'seen' = 'now'): CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    if (!g) return null;
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = anisotropy;
    tex.userData.size = [w, h];
    let painted = false;
    const draw = () => { painted = true; canvas.width = w; canvas.height = h; paint(g, w, h); };
    const drop = () => { canvas.width = canvas.height = 0; };
    drop();
    // three.js asks for the picture only when it sends it: something behind the camera, or in a house nobody looks into,
    // has none till then (a town's were some 50 MB)
    Object.defineProperty(tex.source, 'data', { configurable: true, enumerable: true, get: () => { if (!painted) draw(); return canvas; } });
    const ask = () => { if (when === 'now') draw(); else { painted = false; drop(); } tex.needsUpdate = true; };
    ask();
    tex.onUpdate = drop;                       // three.js has just sent it
    tex.addEventListener('dispose', () => { again.delete(tex); painted = true; drop(); });
    again.set(tex, ask);
    all.push(new WeakRef(tex));
    if (all.length > tidy) { all = living(); tidy = 2 * all.length + 64; }
    return tex;
}

const living = () => all.filter((r) => { const t = r.deref(); return !!t && again.has(t); });

/** Paints it anew: what it shows has changed. */
export function repaint(tex: CanvasTexture) { again.get(tex)?.(); }

/** Paints all of them anew: the graphics card has lost them. */
export function repaintAll() { all = living(); for (const r of all) { const t = r.deref(); if (t) repaint(t); } }
