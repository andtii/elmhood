// Blades of grass and flowers on stems as plain solid triangles, for the grass' material (grassMaterial.ts): the fields' (meadow.ts) and the lawns' (lawn.ts).
import type { Color } from 'three';
import { Geo } from './geo.ts';

/** Blades and what stands on stems. A corner's uv is the way out to its blade's edge (grassMaterial.ts). */
export class Blades {
    readonly g = new Geo();
    readonly r: () => number;
    constructor(r: () => number) { this.r = r; }   // (written out: Node reads this file as it is)
    /** One blade: where, which way it leans, how high, how far out its tip hangs; `bent`: in two pieces, so that it hangs over. */
    blade(x: number, z: number, a: number, h: number, lean: number, wide: number, foot: Color, tip: Color, bent: boolean) {
        const { g } = this, cs = Math.cos(a), sn = Math.sin(a), turn = a + (this.r() - 0.5) * 2.2, sx = -Math.sin(turn) * wide, sz = Math.cos(turn) * wide, n: [number, number, number] = [cs * 0.35, 1, sn * 0.35], k = g.count;
        for (const s of [-1, 1]) g.vert([x, 0, z], n, sx * s, sz * s, foot);
        if (bent) { const c = foot.clone().lerp(tip, 0.55); for (const s of [-1, 1]) g.vert([x + cs * lean * 0.3, h * 0.62, z + sn * lean * 0.3], n, sx * s * 0.8, sz * s * 0.8, c); }
        g.vert([x + cs * lean, h, z + sn * lean], n, 0, 0, tip);
        if (bent) g.idx.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 2, k + 3, k + 4); else g.idx.push(k, k + 1, k + 2);
    }
    /** A flower's head: `n` corners round (x, y, z), tilted a little towards `a`; `more`: a little larger from farther off, to be seen at all. */
    head(x: number, y: number, z: number, a: number, n: number, size: number, more: number, c: Color, tilt = 0.45) {
        const { g } = this, first = g.count;
        for (let q = 0; q < n; q++) { const w = a + (q / n) * 6.283, cs = Math.cos(w), sn = Math.sin(w); g.vert([x + cs * size, y - tilt * Math.cos(w - a) * size, z + sn * size], [0, 1, 0], cs * more, sn * more, c); }
        for (let q = 1; q + 1 < n; q++) g.idx.push(first, first + q + 1, first + q);
    }
}
