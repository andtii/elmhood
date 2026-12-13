// Pictures on a room's walls, for its building.tsx (room.ts's `art`): all of them painted on one canvas
// and hung as flat quads in one mesh, so a wall of posters is one draw call.
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, RepeatWrapping, SRGBColorSpace } from 'three';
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

/** A floor's boards on one small repeating picture (room.ts's `floor`): 2 m along the boards, 1 m across
 *  eight of them, 12.5 cm each, their joints staggered. White on average: the colour is the floor's own. */
export const BOARDS = { along: 2, across: 1, n: 8 };

/** The boards' joint along the floor, and how dark each is (0.82..1): the same every time. */
export const boardOf = (i: number) => ({ joint: ((i * 3) % BOARDS.n) / BOARDS.n, shade: [0.96, 0.86, 1, 0.9, 0.84, 0.98, 0.88, 0.94][i % 8]! });

export function paintBoards(): CanvasTexture {
    const c = document.createElement('canvas'), W = 1024, H = 512, b = H / BOARDS.n;
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    const grey = (v: number, a = 1) => `rgba(${Math.round(255 * v)},${Math.round(250 * v)},${Math.round(244 * v)},${a})`;
    for (let i = 0; i < BOARDS.n; i++) {
        const { joint, shade } = boardOf(i), y = i * b;
        g.fillStyle = grey(shade); g.fillRect(0, y, W, b);
        // a few lines of grain, meeting themselves at the edge
        for (let k = 0; k < 5; k++) { g.strokeStyle = grey(shade * 0.86, 0.5); g.lineWidth = 1.5; g.beginPath(); for (let x = 0; x <= W; x += 32) { const q = y + b * (0.15 + 0.17 * k) + Math.sin((x / W) * Math.PI * 2 * (1 + (k % 2)) + i + k) * 3; if (x) g.lineTo(x, q); else g.moveTo(x, q); } g.stroke(); }
        g.fillStyle = grey(0.42); g.fillRect(0, y, W, 3); g.fillRect(joint * W, y, 3, b);
    }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8;
    return t;
}

/** Lays the boards on a finished floor, along the frame's u (or v). */
export function layBoards(geo: BufferGeometry, f: LocalFrame, along: 'u' | 'v' = 'u'): BufferGeometry {
    const p = geo.getAttribute('position'), uv = new Float32Array(p.count * 2), d = f.N(1, 0, 0), e = f.N(0, 1, 0);
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) - f.cx, z = p.getZ(i) - f.cz, u = x * d[0] + z * d[2], v = x * e[0] + z * e[2];
        uv[i * 2] = (along === 'u' ? u : v) / BOARDS.along; uv[i * 2 + 1] = (along === 'u' ? v : u) / BOARDS.across;
    }
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    return geo;
}
