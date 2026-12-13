// Pictures on a room's walls, for its building.tsx (room.ts's `art`): all of them painted on one canvas
// and hung as flat quads in one mesh, so a wall of posters is one draw call.
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, SRGBColorSpace } from 'three';
import type { LocalFrame } from '@elmhood/town-kit';

/** Where each picture is on the canvas, in pixels: x, y, w, h. */
export type ArtSheet<N extends string = string> = { w: number; h: number; at: Readonly<Record<N, readonly [number, number, number, number]>> };

/** A hung picture: its middle at (u, v) on the wall, its foot at y (above the frame's base), w × h metres, facing (nu, nv). */
export type Hung<N extends string = string> = { art: N; u: number; v: number; y: number; w: number; h: number; nu: number; nv: number };

/** Off the wall, so it doesn't flicker against it (m). */
const OFF = 0.02;

export function hangPictures<N extends string>(f: LocalFrame, sheet: ArtSheet<N>, hung: readonly Hung<N>[]): BufferGeometry {
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    for (const p of hung) {
        const [x, y, w, h] = sheet.at[p.art], k = pos.length / 3;
        // to the right for whoever looks at it: (nv, -nu)
        for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) {
            const d = (a * p.w) / 2;
            pos.push(...f.P(p.u + p.nu * OFF + p.nv * d, p.v + p.nv * OFF - p.nu * d, p.y + b * p.h));
            uv.push((x + (a > 0 ? w : 0)) / sheet.w, 1 - (y + (b ? 0 : h)) / sheet.h);
        }
        index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    return geo;
}

/** Paints each picture in its own corner of the canvas: `draw` gets it at 0, 0 and can't paint outside. */
export function paintArt<N extends string>(sheet: ArtSheet<N>, draw: Readonly<Record<N, (g: CanvasRenderingContext2D, w: number, h: number) => void>>): CanvasTexture {
    const c = document.createElement('canvas');
    c.width = sheet.w; c.height = sheet.h;
    const g = c.getContext('2d')!;
    for (const name of Object.keys(sheet.at) as N[]) {
        const [x, y, w, h] = sheet.at[name];
        g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
        draw[name](g, w, h);
        g.restore();
    }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
    return t;
}
