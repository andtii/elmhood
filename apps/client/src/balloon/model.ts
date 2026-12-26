// The balloon as made (its frame: plan.ts): the envelope and its gores (coloured and lit in cloth.ts), a wicker basket with a padded
// edge, gas tanks and a double burner on its frame; a plainer one for those that go with it; and packed on the grass: the envelope in its
// bag. Made up: no real balloon's look, name or advertising.
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { joined, painted, placed, rod } from '../world/painted.ts';
import { CROWN, EDGE, FLOOR, GATE, HX, HZ, MOUTH, RIM, WIDE } from './plan.ts';

type V3 = [number, number, number];
/** Where the gas comes out of the burner (its frame). */
export const FLAME: V3 = [0, FLOOR + 2.42, 0];
export const GORES = 20;
/** The rings, 0 at the mouth to 1 at the top. */
const FULL = [0, 0.03, 0.07, 0.13, 0.2, 0.28, 0.36, 0.44, 0.52, 0.6, 0.67, 0.73, 0.79, 0.85, 0.9, 0.945, 0.98, 1];
const WICKER = '#a87b45', DARK = '#7a5530', LEATHER = '#5c3b22', STEEL = '#b9bfc3', BRASS = '#b08a3e', ROPE = '#d8cba8', CANVAS = '#7d8467', TANK = '#8f979b', PAD = '#3d2a1c';

/** Half its width at `u` (0 at the mouth, 1 at the top). */
const wide = (u: number) => { const a = Math.min(1, u / 0.62); return u < 0.62 ? 1.15 + (WIDE - 1.15) * Math.sin(a * Math.PI / 2) ** 1.15 : WIDE * Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.38) ** 2)); };

/** An envelope with `sides` round it and these rings; `cloth`: which gore, how high up, and 0 for the cloth (cloth.ts). */
export function envelope(sides = GORES * 2, rings: readonly number[] = FULL): BufferGeometry {
    const pos: number[] = [], nor: number[] = [], cloth: number[] = [], idx: number[] = [], w = sides + 1;
    for (const [r, u] of rings.entries()) {
        const d = 0.004, u0 = Math.max(0, u - d), u1 = Math.min(1, u + d), rise = (CROWN - MOUTH) * (u1 - u0), grow = wide(u1) - wide(u0), l = Math.hypot(rise, grow);
        // (at the very top it lies flat)
        const ny = u === 1 ? 1 : -grow / l, nr = u === 1 ? 0 : rise / l;
        for (let s = 0; s <= sides; s++) {
            // (with two sides a gore it bulges between its tapes)
            const a = (s / sides) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), w0 = wide(u) * (sides === GORES * 2 && s % 2 ? 1.022 : 1);
            pos.push(x * w0, MOUTH + (CROWN - MOUTH) * u, z * w0); nor.push(x * nr, ny, z * nr); cloth.push((s / sides) * GORES, u, 0);
            if (r < rings.length - 1 && s < sides) { const p = r * w + s, q = p + w; idx.push(p, p + 1, q + 1, p, q + 1, q); }
        }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    g.setAttribute('cloth', new BufferAttribute(new Float32Array(cloth), 3));
    g.setIndex(idx);
    return g;
}

/** One of those that go with it, basket and all, in one mesh, near by or farther off (what each part is: cloth.ts). */
export function small(near: boolean): BufferGeometry {
    const e = near ? envelope() : envelope(GORES, [0, 0.12, 0.28, 0.44, 0.6, 0.76, 0.88, 0.96, 1]), parts: [number, BufferGeometry][] = [];
    const at = (x: number, y: number, z: number) => new Vector3(x, y, z), bar = (kind: number, a: Vector3, b: Vector3, r: number, n = 4) => parts.push([kind, rod(a, b, r, n)]);
    const top = FLOOR + RIM, by = FLOOR + 2.25, fx = HX * 0.8, fz = HZ * 0.8;
    if (!near) parts.push([1, new BoxGeometry(2 * HX, RIM, 2 * HZ).translate(0, FLOOR + RIM / 2, 0)]);
    else {
        // its walls, so that one looks down into it from above, the padded edge, the burner on its frame, and two who ride in it
        parts.push([2, new BoxGeometry(2 * HX, 0.1, 2 * HZ).translate(0, FLOOR - 0.05, 0)]);
        for (const s of [-1, 1]) {
            parts.push([1, new BoxGeometry(2 * HX + EDGE, RIM, EDGE).translate(0, FLOOR + RIM / 2, s * HZ)], [1, new BoxGeometry(EDGE, RIM, 2 * HZ).translate(s * HX, FLOOR + RIM / 2, 0)]);
            bar(2, at(-HX, top, s * HZ), at(HX, top, s * HZ), 0.085, 5); bar(2, at(s * HX, top, -HZ), at(s * HX, top, HZ), 0.085, 5);
            bar(3, at(-fx, by, s * fz), at(fx, by, s * fz), 0.03); bar(3, at(s * fx, by, -fz), at(s * fx, by, fz), 0.03);
            bar(3, at(s * 0.17, by - 0.1, 0), at(s * 0.17, by + 0.14, 0), 0.13, 7);
            parts.push([4, new CylinderGeometry(0.2, 0.25, 1.15, 7).translate(s * 0.85, FLOOR + 0.62, s * -0.35)], [5, new SphereGeometry(0.2, 7, 5).translate(s * 0.85, FLOOR + 1.42, s * -0.35)]);
        }
        bar(3, at(-fx, by, 0), at(fx, by, 0), 0.025);
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
        if (near) bar(2, at(x * HX, top, z * HZ), at(x * fx, by, z * fz), 0.04);
        const c = Math.atan2(x * HX, z * HZ);
        for (const s of near ? [-0.2, 0.2] : [0]) bar(3, near ? at(x * fx, by, z * fz) : at(x * HX * 0.95, top, z * HZ * 0.95), at(Math.sin(c + s) * 1.13, MOUTH + 0.05, Math.cos(c + s) * 1.13), near ? 0.012 : 0.03, 3);
    }
    const b = joined(parts.map((p) => p[1])), n = b.attributes.position!.count, m = e.attributes.position!.count, kinds = new Float32Array(n * 3);
    let v = 0;
    for (const [kind, g] of parts) for (const end = v + (g.index?.count ?? g.attributes.position!.count); v < end; v++) kinds[v * 3 + 2] = kind;
    if (v !== n) throw new Error(`${v} of ${n}`);
    const both = (name: string, more: ArrayLike<number>) => { const a = new Float32Array((m + n) * 3); a.set(e.attributes[name]!.array); a.set(more, m * 3); e.setAttribute(name, new BufferAttribute(a, 3)); };
    both('cloth', kinds); both('position', b.attributes.position!.array); both('normal', b.attributes.normal!.array);
    e.setIndex([...e.index!.array, ...Array.from({ length: n }, (_, i) => m + i)]);
    b.dispose();
    return e;
}

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string) => painted(new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c);
const tube = (a: V3, b: V3, r: number, c: string, n = 6) => painted(rod(new Vector3(...a), new Vector3(...b), r, n), c);

/** The wicker walls; what else there is in and over the basket; the gate by itself; the bag with the envelope in it. */
export function basket() {
    const X = HX + EDGE, Z = HZ + EDGE, top = FLOOR + RIM;
    const wall = (x0: number, x1: number, z0: number, z1: number) => box(x0, x1, FLOOR - 0.1, top, z0, z1, WICKER);
    /** The padded leather along an edge, and a band of it lower down. */
    const pad = (x0: number, z0: number, x1: number, z1: number) => [tube([x0, top + 0.02, z0], [x1, top + 0.02, z1], 0.075, LEATHER, 9)];
    const m = EDGE / 2;
    const wicker = joined([wall(HX, X, -Z, Z), wall(-HX, HX, -Z, -HZ), wall(-HX, HX, HZ, Z), wall(-X, -HX, -Z, -GATE / 2), wall(-X, -HX, GATE / 2, Z)]);
    const gate = joined([wall(-X, -HX, -GATE / 2, GATE / 2), box(-X - 0.012, -HX + 0.012, FLOOR + 0.62, FLOOR + 0.68, -GATE / 2, GATE / 2, LEATHER)]);
    const f: BufferGeometry[] = [
        box(-X + 0.012, X - 0.012, 0.02, FLOOR, -Z + 0.012, Z - 0.012, DARK),
        ...pad(X - m, -Z + m, X - m, Z - m), ...pad(-X + m, -Z + m, X - m, -Z + m), ...pad(-X + m, Z - m, X - m, Z - m), ...pad(-X + m, -Z + m, -X + m, Z - m),
    ];
    // runners under it
    for (const z of [-0.7, 0, 0.7]) f.push(box(-X, X, -0.01, 0.05, z - 0.05, z + 0.05, DARK));
    const by = FLOOR + 2.25;
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
        // leather round the corners, the padded poles up to the burner's frame
        f.push(tube([x * (X - m), 0.03, z * (Z - m)], [x * (X - m), top, z * (Z - m)], 0.07, LEATHER, 8), painted(new SphereGeometry(0.082, 8, 6).translate(x * (X - m), top + 0.02, z * (Z - m)), LEATHER));
        f.push(tube([x * (HX - 0.03), top, z * (HZ - 0.03)], [x * (HX * 0.8), by, z * (HZ * 0.8)], 0.036, PAD, 7));
        // a gas tank in each corner, strapped to the wall, and its hose up along the pole
        const tx = x * (HX - 0.13), tz = z * (HZ - 0.13);
        f.push(tube([tx, FLOOR, tz], [tx, FLOOR + 0.72, tz], 0.12, TANK, 12), painted(placed(new SphereGeometry(0.12, 12, 5, 0, 6.3, 0, 1.57), [tx, FLOOR + 0.72, tz], [1, 0.5, 1]), TANK));
        for (const y of [0.2, 0.55]) f.push(tube([tx, FLOOR + y, tz], [tx, FLOOR + y + 0.04, tz], 0.126, LEATHER, 12));
        f.push(tube([tx, FLOOR + 0.78, tz], [tx, FLOOR + 0.86, tz], 0.025, BRASS), tube([tx, FLOOR + 0.84, tz], [x * (HX * 0.78), by - 0.05, z * (HZ * 0.76)], 0.014, '#2a2a2c', 5));
        // the wires from the frame, three from each corner, to the mouth
        const c = Math.atan2(x * HX, z * HZ);
        for (const s of [-0.3, 0, 0.3]) f.push(tube([x * HX * 0.8, by, z * HZ * 0.8], [Math.sin(c + s) * 1.13, MOUTH + 0.04, Math.cos(c + s) * 1.13], 0.008, STEEL, 4));
    }
    const [fx, fz] = [HX * 0.8, HZ * 0.8];
    for (const s of [-1, 1]) f.push(tube([-fx, by, s * fz], [fx, by, s * fz], 0.022, STEEL), tube([s * fx, by, -fz], [s * fx, by, fz], 0.022, STEEL));
    f.push(tube([-fx, by, 0], [fx, by, 0], 0.02, STEEL), tube([0, by, -fz], [0, by, fz], 0.02, STEEL));
    // the two burners: the coil the gas is warmed in, the can round it, the valve one pulls
    for (const x of [-0.17, 0.17]) {
        f.push(tube([x, by - 0.12, 0], [x, by + 0.02, 0], 0.07, BRASS, 10));
        for (const y of [0.05, 0.1, 0.15]) f.push(painted(placed(new TorusGeometry(0.115, 0.017, 5, 14), [x, by + y, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), STEEL));
        f.push(painted(new CylinderGeometry(0.15, 0.15, 0.13, 14, 1, true).translate(x, by + 0.08, 0), '#7b8084'), tube([x, by - 0.1, 0.03], [x, by - 0.2, 0.2], 0.012, '#b8322a'));
    }
    // rope handles outside
    for (const x of [-0.75, 0.75]) for (const z of [-1, 1]) f.push(painted(placed(new TorusGeometry(0.11, 0.016, 5, 10, Math.PI), [x, FLOOR + 0.78, z * (Z + 0.01)], [1, 1, 1], [Math.PI, 0, 0]), ROPE));
    // the bag beside the basket
    const bag = joined([painted(placed(new SphereGeometry(0.62, 14, 9), [2.9, 0.5, 0], [1, 0.8, 2]), CANVAS), ...[-0.5, 0.5].map((z) => painted(placed(new TorusGeometry(0.6, 0.025, 5, 16), [2.9, 0.5, z], [1, 0.8, 1]), LEATHER))]);
    return { wicker, gate, fittings: joined(f), bag };
}
