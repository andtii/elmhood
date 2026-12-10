// The things of tile +0_-2 that the gardens' models don't have: plain coloured boxes and tubes, the
// front at +z, about the ground.
import type { Color } from 'three';
import { Geo, hex, type V3 } from '../../../apps/client/src/world/nature/geo.ts';

const WOOD = hex('#94683f'), DARK = hex('#2b2d2f'), STEEL = hex('#a9adb0'), WHITE = hex('#e9e7e0'), BRICK = hex('#8a4c3c'), CLAY = hex('#a5603f'), LEAF = hex('#4d7a35'), ROOF = hex('#4c3a33');
const BLOOM = ['#d9487f', '#e8c43c', '#8a5bb8', '#e8793a', '#f3f0f4', '#c8324a'].map(hex);

const pick = (list: Color[], v: number) => list[Math.floor(v * list.length) % list.length];

const BUILD = {
    /** Where the rugs are beaten: two posts, two bars. */
    carpetRack(g: Geo) {
        for (const x of [-1.1, 1.1]) g.tube([x, -0.2, 0], [x, 1.6, 0], 0.04, 0.04, 6, DARK);
        for (const [y, z] of [[1.6, 0], [1.2, 0]]) g.tube([-1.1, y, z], [1.1, y, z], 0.035, 0.035, 6, DARK);
    },
    noticeBoard(g: Geo) {
        for (const x of [-0.75, 0.75]) g.box([x - 0.05, -0.3, -0.05], [x + 0.05, 2, 0.05], DARK);
        g.box([-0.7, 0.85, -0.04], [0.7, 1.9, 0.04], WOOD);
        g.box([-0.62, 0.92, 0.04], [0.62, 1.83, 0.05], hex('#d8d2c0'));
        for (const [x, y, w, h, c] of [[-0.5, 1.35, 0.35, 0.42, WHITE], [-0.08, 1.2, 0.28, 0.5, hex('#e4d9a8')], [0.28, 1.4, 0.28, 0.36, hex('#b9cfe0')], [-0.45, 1.0, 0.28, 0.28, hex('#dcc0bb')], [0.25, 1.0, 0.3, 0.32, WHITE]] as const) g.box([x, y, 0.05], [x + w, y + h, 0.056], c);
        g.box([-0.85, 1.95, -0.14], [0.85, 2.02, 0.14], ROOF);
    },
    antiqueSign(g: Geo) { for (const x of [-0.85, 0.85]) g.box([x - 0.05, -0.3, -0.05], [x + 0.05, 1.95, 0.05], WOOD); g.box([-1, 0.75, -0.04], [1, 1.95, 0.05], hex('#2f3a35')); },
    hotelSign(g: Geo) { for (const x of [-0.8, 0.8]) g.box([x - 0.05, -0.3, -0.05], [x + 0.05, 1.5, 0.05], STEEL); g.box([-0.85, 0.65, -0.04], [0.85, 1.5, 0.05], hex('#efe9da')); },
    pot(g: Geo, v: number) {
        g.tube([0, -0.1, 0], [0, 0.45, 0], 0.2, 0.28, 10, CLAY);
        g.blob([0, 0.58, 0], [0.32, 0.26, 0.32], 1, 0, () => 0.5, () => LEAF);
        const c = pick(BLOOM, v);
        for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.1 + (i % 3) * 0.09; g.box([Math.cos(a) * r - 0.05, 0.74 - r * 0.25, Math.sin(a) * r - 0.05], [Math.cos(a) * r + 0.05, 0.84 - r * 0.25, Math.sin(a) * r + 0.05], c); }
    },
    /** Where the household waste goes: brick walls, a lean-to roof, a slatted gate. */
    binHouse(g: Geo) {
        g.box([-1.6, -0.5, -1.1], [1.6, 2, -0.95], BRICK);
        for (const x of [-1.6, 1.45]) g.box([x, -0.5, -0.95], [x + 0.15, 2, 1], BRICK);
        g.box([-1.45, -0.4, 0.86], [1.45, 1.7, 0.9], WOOD.clone().multiplyScalar(0.55));
        for (let x = -1.4; x < 1.4; x += 0.2) g.box([x, 0.05, 0.9], [x + 0.14, 1.65, 0.94], WOOD);
        g.box([-1.8, 2, -1.3], [1.8, 2.12, 1.2], ROOF);
    },
    wheel(g: Geo) {
        // a wagon wheel leaning on a block
        const c: V3 = [0, 0.55, 0], rim = (i: number, r: number): V3 => [Math.cos(i * Math.PI / 6) * r, 0.55 + Math.sin(i * Math.PI / 6) * r, 0];
        for (let i = 0; i < 12; i++) { g.tube(rim(i, 0.55), rim(i + 1, 0.55), 0.04, 0.04, 5, WOOD); if (i % 2) g.tube(c, rim(i, 0.55), 0.025, 0.025, 4, WOOD); }
        g.tube([0, 0.55, -0.08], [0, 0.55, 0.08], 0.09, 0.09, 8, WOOD);
        g.box([-0.3, -0.1, -0.35], [0.3, 0.5, -0.06], hex('#7d7a72'));
    },
    chair(g: Geo, v: number) {
        const c = v < 0.5 ? WOOD : hex('#6f8f96');
        g.box([-0.21, 0.43, -0.21], [0.21, 0.47, 0.21], c);
        for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) g.box([x - 0.02, -0.1, z - 0.02], [x + 0.02, z < 0 ? 0.95 : 0.43, z + 0.02], c);
        for (const y of [0.62, 0.86]) g.box([-0.19, y, -0.2], [0.19, y + 0.08, -0.17], c);
    },
    crates(g: Geo) {
        for (const [x, y, z] of [[-0.35, 0, 0], [0.32, 0, 0.05], [-0.05, 0.36, 0]]) { g.box([x - 0.28, y - (y ? 0 : 0.1), z - 0.2], [x + 0.28, y + 0.34, z + 0.2], WOOD.clone().multiplyScalar(0.85 + x * 0.3)); g.box([x - 0.24, y + 0.34, z - 0.16], [x + 0.24, y + 0.345, z + 0.16], DARK); }
        for (const [x, c] of [[-0.15, '#3f7fb5'], [0.05, '#c9b074'], [0.14, '#a83b32']] as const) g.tube([x, 0.7, 0], [x, 0.88, 0], 0.05, 0.04, 6, hex(c));
    },
    milkCans(g: Geo) { for (const [x, z] of [[0, 0], [0.5, 0.1]]) { g.tube([x, -0.1, z], [x, 0.5, z], 0.19, 0.19, 10, STEEL); g.tube([x, 0.5, z], [x, 0.62, z], 0.19, 0.11, 10, STEEL); g.tube([x, 0.62, z], [x, 0.7, z], 0.13, 0.13, 10, STEEL); g.tube([x, 0.7, z], [x, 0.71, z], 0.13, 0, 10, STEEL); } },
} satisfies Record<string, (g: Geo, v: number) => void>;

export type ModelKind = keyof typeof BUILD;

/** What you bump into: half width, height, half depth. */
export const SOLID: Partial<Record<ModelKind, [number, number, number]>> = { binHouse: [1.6, 2.1, 1.1], noticeBoard: [0.8, 2, 0.1], antiqueSign: [1, 1.9, 0.1], hotelSign: [0.85, 1.5, 0.1], carpetRack: [1.15, 1.6, 0.06], pot: [0.25, 0.6, 0.25] };

export function model(kind: ModelKind, v: number): Geo {
    const g = new Geo();
    (BUILD[kind] as (g: Geo, v: number) => void)(g, v);
    return g;
}
