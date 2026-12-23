// A Wall whose plain() surfaces stay within their own height: Wall.done() cuts every opening above a
// plain surface's bottom out of it and fills up to the opening's sill, even when the opening is far
// above the surface's top, so a plinth below a row of upper windows would be stretched up to them.
import type { Color } from 'three';
import type { FacadeVertex } from '../mesh-builder.ts';
import { Wall, rendered } from '../hand.ts';

export class TileWall extends Wall {
    private flat: { a0: number; a1: number; y0: number; y1: number; col: Color }[] = [];

    override plain(a0: number, a1: number, y0: number, y1: number, col: Color) {
        if (y1 - y0 > 1e-4 && a1 - a0 > 1e-4) this.flat.push({ a0, a1, y0, y1, col });
    }

    /** What the building shader draws on such a surface. */
    protected coat(a0: number, a1: number, y0: number, y1: number): ((a: number, y: number) => FacadeVertex) | undefined { return rendered(a0, a1, y0, y1); }

    override done() {
        for (const s of this.flat) {
            const holes = this.holes.filter((h) => h[1] > s.a0 && h[0] < s.a1 && h[3] > s.y0 && h[2] < s.y1), coat = this.coat(s.a0, s.a1, s.y0, s.y1);
            const xs = [s.a0, s.a1, ...holes.flatMap((h) => [h[0], h[1]])].filter((x) => x >= s.a0 && x <= s.a1).sort((p, q) => p - q);
            for (let i = 0; i + 1 < xs.length; i++) {
                const x0 = xs[i], x1 = xs[i + 1];
                if (x1 - x0 < 1e-4) continue;
                const xm = (x0 + x1) / 2;
                const cut = holes.filter((h) => h[0] <= xm && h[1] >= xm).sort((p, q) => p[2] - q[2]);
                let y = s.y0;
                for (const h of cut) {
                    const hb = Math.min(Math.max(h[2], s.y0), s.y1);
                    if (hb - y > 1e-4) this.rect(x0, x1, y, hb, 0, s.col, coat);
                    y = Math.min(Math.max(y, h[3]), s.y1);
                }
                if (s.y1 - y > 1e-4) this.rect(x0, x1, y, s.y1, 0, s.col, coat);
            }
        }
        this.flat = [];
        super.done();
    }
}
