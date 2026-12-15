// Eneryda's meeting house by Gummegatan (OSM w430144207): one storey of white boards under gabled
// roofs over its L, tall windows, the door to Gummegatan under a small roof. Drawn from the data;
// colours, windows and the door guessed. See refs.md.
import { Color } from 'three';
import { addFlatRoof, addGable, plainWindow, roofParts, stoop, type RoofPart } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const BOARDS = new Color('#f1eee4'), PLINTH = new Color('#7c7a75'), FRAME = new Color('#efede4'), DOOR = new Color('#5a3a2a');
const ROOF = new Color('#3c3d3f'), TRIM = new Color('#efede4');
const FL = 0.3;

export default detail('Eneryda meeting house', (s) => {
    const { g, m } = s, top = g.height;
    const door = s.near(12594.2, -17183.4);
    const da = Math.min(door.w.len - 1.2, Math.max(1.2, door.a));
    door.w.door(da, FL, 1.2, 2.2, { colour: DOOR, casing: FRAME, glazed: 0, crown: true });
    stoop(s, door.w, da, FL, 2.2);
    // a small roof over the door
    door.w.block(da - 1.1, da + 1.1, FL + 2.55, FL + 2.7, 0, 1.2, ROOF);
    for (const w of s.walls) {
        const n = Math.floor((w.len - 0.8) / 2.6);
        for (let i = 0; i < n; i++) {
            const a = (w.len * (i + 0.5)) / n;
            if (w === door.w && Math.abs(a - da) < 1.6) continue;
            w.window(a, FL + 0.8, 1, 1.7, { ...plainWindow(FRAME, 2, { grid: [1, 2], crown: true }), seed: ((a * 7.31) % 1 + 1) % 1 });
        }
        w.plain(0, w.len, s.low, FL, PLINTH);
        w.boards(0, w.len, FL, top, BOARDS);
        w.done();
    }
    // the roofs as the generated building has them: a gable over each wing of the L
    const y = g.base + top;
    const box: RoofPart = { cx: g.obb.cx, cz: g.obb.cz, angle: g.obb.angle, u0: -g.obb.len / 2, u1: g.obb.len / 2, W: g.obb.wid / 2, h: g.roof.height, open: [true, true] };
    addFlatRoof(m, g.footprint, g.holes ?? [], y, ROOF);
    for (const p of roofParts(g) ?? [box]) addGable(m, p, y, { roof: ROOF, wall: BOARDS, trim: TRIM, gutter: TRIM, over: 0.4, gableOver: 0.35 });
});
