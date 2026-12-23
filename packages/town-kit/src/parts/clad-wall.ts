import type { Color } from 'three';
import { FacadeStyle } from '../facade.ts';
import type { FacadeVertex, MeshBuilder } from '../mesh-builder.ts';
import { TileWall } from './tile-wall.ts';

/**
 * A wall whose plain surfaces get the unevenness of render from the building shader (an "office"
 * wall too short for windows, far above its plinth and far below its eaves: cladding only), and
 * whose brick and panels keep within their own height round the windows.
 */
export class CladWall extends TileWall {
    /** How high over the floor a door at `a`, `wd` wide, stands on the ground before it (0: on the floor, where the ground is no higher). Set by `works`. */
    stands?: (a: number, wd: number) => number;
    private readonly seed = Math.abs((this.ou * 0.137 + this.ov * 0.311) % 1);
    private readonly how = new Map<Color, [number, number, number]>();
    private clad = (a: number, y: number, col?: Color): FacadeVertex => {
        const [style, p, q] = (col && this.how.get(col)) ?? [FacadeStyle.Office, 1, -1];
        return [a, style === FacadeStyle.Brick ? y : y + 10, p, q, style, 3, 1000, this.seed];
    };
    /** Like Wall.brick and Wall.panels, but within their own height, as TileWall's plain surfaces are. */
    override brick(a0: number, a1: number, y0: number, y1: number, col: Color) { this.how.set(col, [FacadeStyle.Brick, this.len, -1]); this.plain(a0, a1, y0, y1, col); }
    override panels(a0: number, a1: number, y0: number, y1: number, col: Color, pw = 1.2, ph = 0.6) { this.how.set(col, [FacadeStyle.Panels, pw, ph]); this.plain(a0, a1, y0, y1, col); }
    /** Ribbed sheet metal. */
    metal(a0: number, a1: number, y0: number, y1: number, col: Color) { this.how.set(col, [FacadeStyle.Industrial, 1, -1]); this.plain(a0, a1, y0, y1, col); }
    /** Upright wooden boards. */
    timber(a0: number, a1: number, y0: number, y1: number, col: Color) { this.how.set(col, [FacadeStyle.Boards, 1, -1]); this.plain(a0, a1, y0, y1, col); }
    protected override coat() { return undefined; } // (rect gives them theirs)
    override rect(a0: number, a1: number, y0: number, y1: number, out: number, col: Color, fv?: (a: number, y: number) => FacadeVertex, m = this.m) {
        super.rect(a0, a1, y0, y1, out, col, fv ?? (out === 0 ? (a, y) => this.clad(a, y, col) : undefined), m);
    }
    /** A clad triangle or other gable piece: points (a, y) on the wall's face. */
    tri(p: [number, number], q: [number, number], r: [number, number], col: Color, out = 0) {
        this.m.tri(this.at(p[0], p[1], out), this.at(q[0], q[1], out), this.at(r[0], r[1], out), col, this.n, this.clad(...p, col), this.clad(...q, col), this.clad(...r, col));
    }
}
