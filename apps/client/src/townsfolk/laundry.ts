// The washing on the garden's clothes line, near the player (terrace.ts says what hangs there): cloths and shirts in two draws for all of it,
// swaying in the wind there is.
import { Color, DoubleSide, Matrix4, MeshStandardMaterial, PlaneGeometry, Quaternion, Shape, ShapeGeometry, Vector3, type Group } from 'three';
import { Pool } from '../wildlife/pool.ts';
import { piecesOf, type Line, type Piece } from './terrace.ts';

const TINTS = ['#f2efe8', '#e9eef0', '#f0d9c4', '#9fb8c8', '#c98a7a', '#d9c07a', '#8fa88a', '#5f7487'].map((c) => new Color(c));

/** A cloth 1 m wide and 1 m long, its upper edge's middle at the origin. */
const cloth = () => new PlaneGeometry(1, 1, 1, 1).translate(0, -0.5, 0);
/** A shirt as wide and long, hung by its shoulders. */
function shirt(): ShapeGeometry {
    const s = new Shape();
    ([[-0.17, 0], [0, -0.09], [0.17, 0], [0.31, -0.03], [0.5, -0.3], [0.38, -0.4], [0.3, -0.31], [0.3, -1], [-0.3, -1], [-0.3, -0.31], [-0.38, -0.4], [-0.5, -0.3], [-0.31, -0.03]] as const).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    return new ShapeGeometry(s);
}

const m = new Matrix4(), at = new Vector3(), size = new Vector3(), turn = new Quaternion(), lean = new Quaternion(), UP = new Vector3(0, 1, 0), ACROSS = new Vector3(1, 0, 0);

export class Laundry {
    private readonly mat = new MeshStandardMaterial({ roughness: 0.95, side: DoubleSide });
    private readonly shapes = [cloth(), shirt()];
    private readonly pools: Pool[];
    private readonly has = new Map<string, Piece[]>();
    constructor(root: Group) {
        this.mat.defines = { ...this.mat.defines, NO_WEATHER: '' };
        this.pools = this.shapes.map((g) => new Pool(g, this.mat, root, 24, true)); for (const p of this.pools) p.mesh.visible = false;
    }

    /** The first `n` pieces of house `id` on its line, which stands at height `y`; `wind` (m/s), `t` (s). */
    push(id: string, line: Line, y: number, n: number, wind: number, t: number) {
        let all = this.has.get(id);
        if (!all) { if (this.has.size > 60) this.has.clear(); this.has.set(id, all = piecesOf(id, line)); }
        const c = Math.cos(line.yaw), s = Math.sin(line.yaw), blow = Math.min(1, wind / 10);
        for (let i = 0; i < n; i++) {
            const p = all[i]!;
            at.set(line.at[0] + p.x * c + p.z * s, y + p.y, line.at[1] - p.x * s + p.z * c);
            turn.setFromAxisAngle(UP, line.yaw + p.yaw).multiply(lean.setFromAxisAngle(ACROSS, 0.04 * Math.sin(t * 1.1 + i) + blow * (0.3 + 0.22 * Math.sin(t * (1.6 + blow) + i * 1.9) + 0.08 * Math.sin(t * 4.3 + i * 2.7))));
            this.pools[+p.shirt]!.push(m.compose(at, turn, size.set(p.w, p.h, 1)), TINTS[Math.floor(p.tint * TINTS.length)]!);
        }
    }
    flush() { for (const p of this.pools) p.flush(); }
    dispose() { for (const p of this.pools) p.dispose(); for (const g of this.shapes) g.dispose(); this.mat.dispose(); }
}
