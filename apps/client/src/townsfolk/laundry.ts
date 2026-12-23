// The washing on the garden's clothes line, near the player (terrace.ts says what hangs there): cloths and shirts in two draws for all of it,
// swaying in the wind there is.
import { BoxGeometry, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type Group } from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Pool } from '../wildlife/pool.ts';
import { piecesOf, type Line, type Piece } from './terrace.ts';

const TINTS = ['#f2efe8', '#e9eef0', '#f0d9c4', '#9fb8c8', '#c98a7a', '#d9c07a', '#8fa88a', '#5f7487'].map((c) => new Color(c));

type P = [number, number];
/** A piece 1 m wide and 1 m long that hangs by its upper edge in folds, deeper towards its foot: rows across it, each a line of points, with its
 *  pegs at `pegs`, a darker shade of it. */
function hung(sheets: readonly P[][][], pegs: readonly P[]): BufferGeometry {
    const pos: number[] = [];
    const fold = ([x, y]: P) => [x, y, (0.016 + 0.05 * -y) * Math.sin(x * 11 + 0.8) + 0.03 * y * Math.sin(x * 5.2 - y * 2.1)];
    for (const rows of sheets) for (let r = 1; r < rows.length; r++) for (let c = 1; c < rows[r]!.length; c++) {
        const [p, q, u, v] = [rows[r - 1]![c - 1]!, rows[r - 1]![c]!, rows[r]![c - 1]!, rows[r]![c]!];
        for (const k of [p, u, q, q, u, v]) pos.push(...fold(k));
    }
    const cloth = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pos, 3));
    // (its corners joined, or each triangle would be flat by itself)
    const smooth = mergeVertices(cloth);
    smooth.computeVertexNormals();
    const whole = smooth.toNonIndexed(), clips = pegs.map(([x, y]) => new BoxGeometry(0.03, 0.075, 0.05).translate(x, y + 0.012, 0).toNonIndexed()), n = whole.getAttribute('position').count;
    for (const g of clips) g.deleteAttribute('uv');
    const all = mergeGeometries([whole, ...clips])!, m = all.getAttribute('position').count;
    all.setAttribute('color', new Float32BufferAttribute(Array.from({ length: m * 3 }, (_, i) => (i < n * 3 ? 1 : 0.42)), 3));
    for (const g of [cloth, smooth, whole, ...clips]) g.dispose();
    return all;
}
const across = (a: number, b: number, n: number, y: (x: number) => number): P[] => Array.from({ length: n + 1 }, (_, i) => { const x = a + ((b - a) * i) / n; return [x, y(x)]; });
const DOWN = [0.3, 0.65, 1];
const cloth = () => hung([[across(-0.5, 0.5, 8, () => 0), ...DOWN.map((d) => across(-0.5, 0.5, 8, () => -d))]], [[-0.42, 0], [0.42, 0]]);
/** A shirt, hung by its shoulders: its neck, its body and two short sleeves. */
function shirt(): BufferGeometry {
    const neck = (x: number) => (Math.abs(x) < 0.16 ? -0.09 * (1 - (x / 0.16) ** 2) : -0.05 * (Math.abs(x) - 0.16)), body = [across(-0.3, 0.3, 8, neck), ...DOWN.map((d) => across(-0.3, 0.3, 8, () => -d))];
    const sleeve = (s: number): P[][] => [[[s * 0.3, neck(0.3)], [s * 0.5, -0.27]], [[s * 0.3, -0.29], [s * 0.38, -0.38]]];
    return hung([body, sleeve(1), sleeve(-1)], [[-0.24, 0], [0.24, 0]]);
}

const m = new Matrix4(), at = new Vector3(), size = new Vector3(), turn = new Quaternion(), lean = new Quaternion(), UP = new Vector3(0, 1, 0), ACROSS = new Vector3(1, 0, 0);

export class Laundry {
    private readonly mat = new MeshStandardMaterial({ roughness: 0.95, side: DoubleSide, vertexColors: true });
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
