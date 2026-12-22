// The passenger boat as drawn (its frame: plan.ts): a white wooden hull with a blue band, a plank deck with benches, a
// small wheelhouse at the bow, a rail with a gate. Made up: no real boat's look or name. One mesh, and the gate's.
import { Color } from 'three';
import { frameBox, MeshBuilder } from '@elmhood/town-kit';
import { hull } from '../vehicles/hull.ts';
import { DECK, GATE_W, GATE_Z, HALF_L, HALF_W, RAIL, SEATS } from './plan.ts';

type V3 = [number, number, number];
const WHITE = new Color('#eef0ea'), BLUE = new Color('#2d5f86'), WOOD = new Color('#a9835a'), DARK = new Color('#7a5b3c'), GLASS = new Color('#22333f'), STEEL = new Color('#cfd4d6'), RUBBER = new Color('#2b2d2f'), GREY = new Color('#8f9793');
const F = { P: (u: number, v: number, y: number): V3 => [u, y, v], N: (u: number, v: number, y: number): V3 => [u, y, v] };
export const LAMPS: readonly { p: V3; c: string }[] = [{ p: [-1.02, 2.72, -4.2], c: '#ff3b30' }, { p: [1.02, 2.72, -4.2], c: '#2fd15b' }, { p: [0, 3.05, -3.1], c: '#fff2cf' }];

/** Its hull (vehicles/hull.ts). */
export const HULL = { w: HALF_W, l: HALF_L, back: -1.6, deck: DECK.floor };

export function buildBoat() {
    const m = new MeshBuilder(), box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color) => frameBox(m, F, x0, x1, z0, z1, y0, y1, c);
    const y = DECK.floor;
    // narrower at the water, a band under the edge
    hull(m, HULL, [{ lo: [-0.5, 0.72], hi: [0.08, 0.93], c: BLUE }, { lo: [0.08, 0.93], hi: [y - 0.12, 1], c: WHITE }, { lo: [y - 0.12, 1.012], hi: [y + 0.04, 1.012], c: BLUE }], WOOD, WHITE);
    // the planks' seams
    for (let x = -1.5; x <= 1.51; x += 0.25) m.quad([x - 0.008, y + 0.006, DECK.front], [x + 0.008, y + 0.006, DECK.front], [x + 0.008, y + 0.006, DECK.rear], [x - 0.008, y + 0.006, DECK.rear], DARK, [0, 1, 0]);
    // the wheelhouse, its windows all round, a roof with some overhang
    const h0 = -4.35, h1 = DECK.front - 0.05, w = 1.0;
    box(-w, w, y, y + 1.05, h0, h1, WHITE);
    box(-w + 0.04, w - 0.04, y + 1.05, y + 1.95, h0 + 0.04, h1 - 0.04, GLASS);
    for (const x of [-w, w - 0.08]) for (const z of [h0, (h0 + h1) / 2 - 0.04, h1 - 0.08]) box(x, x + 0.08, y + 1.05, y + 1.95, z, z + 0.08, WHITE);
    for (const z of [h0, h1 - 0.08]) box(-0.04, 0.04, y + 1.05, y + 1.95, z, z + 0.08, WHITE);
    box(-w - 0.12, w + 0.12, y + 1.95, y + 2.05, h0 - 0.2, h1 + 0.15, BLUE);
    box(-0.02, 0.02, y + 2.05, y + 2.5, -3.12, -3.08, STEEL);
    // benches, their backs behind them
    for (const z of new Set(SEATS.map((s) => s.z))) for (const s of [-1, 1]) {
        const x0 = s < 0 ? -1.52 : 0.45, x1 = s < 0 ? -0.45 : 1.52;
        for (let i = 0; i < 3; i++) box(x0, x1, y + 0.41, y + 0.45, z + 0.02 + i * 0.15, z + 0.15 + i * 0.15, WOOD);
        for (let i = 0; i < 2; i++) box(x0, x1, y + 0.6 + i * 0.17, y + 0.73 + i * 0.17, z + 0.5, z + 0.53, WOOD);
        for (const x of [x0 + 0.05, x1 - 0.1]) { box(x, x + 0.05, y, y + 0.9, z + 0.46, z + 0.5, GREY); box(x, x + 0.05, y, y + 0.41, z + 0.06, z + 0.1, GREY); }
    }
    // the rail round the deck, but for the gate
    const e = DECK.wall + 0.08, g0 = GATE_Z - GATE_W / 2, g1 = GATE_Z + GATE_W / 2;
    const rail = (z0: number, z1: number, x: number) => {
        for (const k of [0.35, 0.68, RAIL]) box(x - 0.02, x + 0.02, y + k - 0.02, y + k + 0.02, z0, z1, k === RAIL ? WOOD : STEEL);
        const n = Math.max(1, Math.round((z1 - z0) / 1.3));
        for (let i = 0; i <= n; i++) { const z = z0 + ((z1 - z0) * i) / n; box(x - 0.025, x + 0.025, y, y + RAIL, z - 0.025, z + 0.025, STEEL); }
    };
    rail(DECK.front, DECK.rear + 0.1, e); rail(DECK.front, g0, -e); rail(g1, DECK.rear + 0.1, -e);
    for (const k of [0.35, 0.68, RAIL]) box(-e, e, y + k - 0.02, y + k + 0.02, DECK.rear + 0.08, DECK.rear + 0.12, k === RAIL ? WOOD : STEEL);
    // fenders on the side it lies with, and a life-ring's box at the stern
    for (const z of [-1.4, 2.6, 4.6]) box(-HALF_W - 0.1, -HALF_W + 0.02, 0.05, y - 0.05, z - 0.09, z + 0.09, RUBBER);
    const gate = new MeshBuilder();
    for (const k of [0.35, 0.68, RAIL]) frameBox(gate, F, -e - 0.02, -e + 0.02, g0, g1, y + k - 0.02, y + k + 0.02, STEEL);
    return { hull: m.geometry(), gate: gate.geometry() };
}
