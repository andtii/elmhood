import type { Color } from 'three';
import type { LocalFrame, Wall } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { TileWall } from './tile-wall.ts';

/**
 * A box dormer standing on a mansard face: its front wall (returned, with a window to add) is
 * `front` in from the wall line, from y0 up to y0 + h, `wd` wide centred at a on the wall w; flat top
 * reaching back to the slope; cheeks down to the slope. k = rise per metre of the slope.
 */
export function boxDormer(m: MeshBuilder, f: LocalFrame, w: Wall, a: number, wd: number, y0: number, h: number, k: number, front: number, wallCol: Color, roofCol: Color) {
    const back = front + h / k + 0.1;
    const fw = new TileWall(m, f, ...w.uv(a - wd / 2, -front), w.tu, w.tv, w.nu, w.nv, wd);
    fw.plain(0, wd, y0, y0 + h, wallCol);
    for (const s of [0, wd]) {
        const [u0, v0] = fw.uv(s, 0), [u1, v1] = fw.uv(s, -(back - front));
        const side = f.N(s === 0 ? -w.tu : w.tu, s === 0 ? -w.tv : w.tv, 0);
        m.tri(f.P(u0, v0, y0), f.P(u0, v0, y0 + h), f.P(u1, v1, y0 + h), wallCol, side);
        m.tri(f.P(u0, v0, y0 + h), f.P(u0, v0, y0), f.P(u1, v1, y0 + h), wallCol, [-side[0], -side[1], -side[2]]);
    }
    const P = (s: number, o: number, yy: number) => fw.at(s, yy, o);
    m.quad(P(-0.08, 0.12, y0 + h + 0.1), P(wd + 0.08, 0.12, y0 + h + 0.1), P(wd + 0.08, -(back - front), y0 + h + 0.1), P(-0.08, -(back - front), y0 + h + 0.1), roofCol, [0, 1, 0]);
    fw.block(-0.08, wd + 0.08, y0 + h, y0 + h + 0.1, 0, 0.12, roofCol);
    return fw;
}
