// The balloon as drawn (its frame: plan.ts): a striped envelope, a wicker basket with leather round its edge, the burner on
// its frame; and packed on the grass: the envelope in its bag. Made up: no real balloon's look, name or advertising.
import { BufferAttribute, BufferGeometry, Color } from 'three';
import { frameBox, MeshBuilder } from '@elmhood/town-kit';
import { CROWN, EDGE, FLOOR, GATE, HX, HZ, MOUTH, RIM, WIDE } from './plan.ts';

type V3 = [number, number, number];
const F = { P: (u: number, v: number, y: number): V3 => [u, y, v], N: (u: number, v: number, y: number): V3 => [u, y, v] };
const GORES = 20;
/** The rings, 0 at the mouth to 1 at the top; two close together where the stripes change colour, so that they change there. */
const BAND = [0.46, 0.72] as const, AT = [0, 0.06, 0.13, 0.21, 0.29, 0.38, BAND[0] - 0.001, BAND[0] + 0.001, 0.54, 0.62, BAND[1] - 0.001, BAND[1] + 0.001, 0.79, 0.85, 0.9, 0.945, 0.98, 1], RINGS = AT.length - 1;
const RED = new Color('#c8452f'), CREAM = new Color('#f3ead2'), GOLD = new Color('#e9b44c'), BLUE = new Color('#2f5f8a');
const WICKER = new Color('#a87b45'), DARK = new Color('#8a6236'), LEATHER = new Color('#5c3b22'), STEEL = new Color('#b9bfc3'), ROPE = new Color('#d8cba8'), CANVAS = new Color('#7d8467');

/** Half its width at `u` (0 at the mouth, 1 at the top). */
const wide = (u: number) => { const a = Math.min(1, u / 0.62); return u < 0.62 ? 1.15 + (WIDE - 1.15) * Math.sin(a * Math.PI / 2) ** 1.15 : WIDE * Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.38) ** 2)); };

/** The envelope: its `glow` (0 top .. 1 by the burner) in an attribute, for its light from inside. */
export function envelope(): BufferGeometry {
    const pos: number[] = [], col: number[] = [], glow: number[] = [], idx: number[] = [];
    for (let g = 0; g < GORES; g++) {
        for (let r = 0; r <= RINGS; r++) {
            const u = AT[r]!, y = MOUTH + (CROWN - MOUTH) * u, w = wide(u);
            const band = u > BAND[0] && u < BAND[1], c = band ? (g % 2 ? CREAM : BLUE) : (g >> 1) % 2 ? RED : GOLD;
            for (const s of [0, 0.5, 1]) {
                // each gore bulges a little between its seams
                const a = ((g + s) / GORES) * Math.PI * 2, k = w * (s === 0.5 ? 1.025 : 1);
                pos.push(Math.sin(a) * k, y, Math.cos(a) * k); col.push(c.r, c.g, c.b); glow.push(Math.max(0.12, 1 - u * 0.95));
            }
        }
        const at = g * (RINGS + 1) * 3;
        for (let r = 0; r < RINGS; r++) for (let s = 0; s < 2; s++) { const a = at + r * 3 + s, b = a + 1, c = a + 3, d = c + 1; idx.push(a, b, d, a, d, c); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    g.setAttribute('glow', new BufferAttribute(new Float32Array(glow), 1));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
}

/** The basket and the burner's frame; the ropes; the gate by itself; the bag with the envelope in it. */
export function basket() {
    const m = new MeshBuilder(), box = (b: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color) => frameBox(b, F, x0, x1, z0, z1, y0, y1, c);
    const X = HX + EDGE, Z = HZ + EDGE, top = FLOOR + RIM;
    box(m, -X, X, 0.02, FLOOR, -Z, Z, DARK);
    /** A wall of woven bands between two corners of the floor plan. */
    const weave = (b: MeshBuilder, x0: number, x1: number, z0: number, z1: number) => {
        const n = 8, h = (top - FLOOR) / n;
        for (let i = 0; i < n; i++) box(b, x0, x1, FLOOR + i * h, FLOOR + (i + 1) * h - 0.012, z0, z1, i % 2 ? WICKER : DARK);
        box(b, x0 - 0.03, x1 + 0.03, top - 0.02, top + 0.07, z0 - 0.03, z1 + 0.03, LEATHER);
    };
    weave(m, HX, X, -Z, Z); weave(m, -HX, HX, -Z, -HZ); weave(m, -HX, HX, HZ, Z);
    weave(m, -X, -HX, -Z, -GATE / 2); weave(m, -X, -HX, GATE / 2, Z);
    // the burner on four poles, the ropes up to the mouth
    const by = FLOOR + 2.25, ropes = new MeshBuilder();
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
        box(m, x * HX - 0.03, x * HX + 0.03, top, by, z * HZ - 0.03, z * HZ + 0.03, STEEL);
        const a: V3 = [x * HX, by, z * HZ], b: V3 = [x * 0.85, MOUTH + 0.05, z * 0.85];
        for (const w of [0.018, -0.018]) ropes.quad([a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], [b[0] + w, b[1], b[2]], [b[0] - w, b[1], b[2]], ROPE, [0, 0, w > 0 ? 1 : -1]);
        ropes.quad([a[0], a[1], a[2] - 0.018], [a[0], a[1], a[2] + 0.018], [b[0], b[1], b[2] + 0.018], [b[0], b[1], b[2] - 0.018], ROPE, [1, 0, 0]);
    }
    for (const z of [-HZ, HZ]) box(m, -HX, HX, by - 0.03, by + 0.03, z - 0.025, z + 0.025, STEEL);
    box(m, -HX, HX, by - 0.03, by + 0.03, -0.03, 0.03, STEEL);
    box(m, -0.3, 0.3, by - 0.1, by + 0.16, -0.22, 0.22, STEEL);
    const gate = new MeshBuilder(); weave(gate, -X, -HX, -GATE / 2, GATE / 2);
    // the bag beside the basket
    const bag = new MeshBuilder();
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, b = ((i + 1) / 12) * Math.PI * 2, r = 0.62, y = r * 0.8;
        const p = (t: number, z: number, k = 1): V3 => [2.9 + Math.cos(t) * r * k, y + Math.sin(t) * r * 0.8 * k, z];
        bag.quad(p(a, -1.1), p(b, -1.1), p(b, 1.1), p(a, 1.1), CANVAS, [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0]);
        for (const z of [-1, 1]) bag.tri(p(a, z * 1.1), p(b, z * 1.1), [2.9, y, z * 1.28], CANVAS, [0, 0, z]);
    }
    return { basket: m.geometry(), ropes: ropes.geometry(), gate: gate.geometry(), bag: bag.geometry() };
}
/** Where the flame is (its frame). */
export const FLAME: V3 = [0, FLOOR + 2.42, 0];
