// A Wall whose plain() surfaces stay within their own height.
//
// town-kit's Wall.done() cuts every opening above a plain surface's bottom out of it, and fills
// up to the opening's sill even when the opening is far above the surface's top. So a plinth or
// a dark ground-floor band below a row of upper windows gets stretched up to those windows and
// fights with the wall above. (Reported for the core lane; until it is fixed there, the buildings
// of this tile use this class.)
import type { Color } from 'three';
import { Wall } from '@elmhood/town-kit';

export class TileWall extends Wall {
    private flat: { a0: number; a1: number; y0: number; y1: number; col: Color }[] = [];

    override plain(a0: number, a1: number, y0: number, y1: number, col: Color) {
        if (y1 - y0 > 1e-4 && a1 - a0 > 1e-4) this.flat.push({ a0, a1, y0, y1, col });
    }

    override done() {
        for (const s of this.flat) {
            const holes = this.holes.filter((h) => h[1] > s.a0 && h[0] < s.a1 && h[3] > s.y0 && h[2] < s.y1);
            const xs = [s.a0, s.a1, ...holes.flatMap((h) => [h[0], h[1]])].filter((x) => x >= s.a0 && x <= s.a1).sort((p, q) => p - q);
            for (let i = 0; i + 1 < xs.length; i++) {
                const x0 = xs[i], x1 = xs[i + 1];
                if (x1 - x0 < 1e-4) continue;
                const xm = (x0 + x1) / 2;
                const cut = holes.filter((h) => h[0] <= xm && h[1] >= xm).sort((p, q) => p[2] - q[2]);
                let y = s.y0;
                for (const h of cut) {
                    const hb = Math.min(Math.max(h[2], s.y0), s.y1);
                    if (hb - y > 1e-4) this.rect(x0, x1, y, hb, 0, s.col);
                    y = Math.min(Math.max(y, h[3]), s.y1);
                }
                if (s.y1 - y > 1e-4) this.rect(x0, x1, y, s.y1, 0, s.col);
            }
        }
        this.flat = [];
        super.done();
    }
}
