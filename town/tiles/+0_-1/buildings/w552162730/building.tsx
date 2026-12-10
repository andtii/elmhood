// The long dark brown wooden house below the viaduct, east of Knutsgatan: two storeys, white windows
// and corner boards, a red-brown tiled roof with skylights and two brick chimneys. See refs.md.
import { FacadeStyle, dormer, downpipe, gableRoof, type V3 } from '@elmhood/town-kit';
import { STONE, chimney, col, detail, seedAt, spread, stoop } from '../../kit.tsx';

const BROWN = col('#4e3a33'), WHITE = col('#eceae2'), TILE = col('#6a3d32'), BRICK = col('#a3573f'), GLASS = col('#2c333a'), DOOR = col('#e4e1d6');
const EAVE = 5.4, PITCH = 0.72;

export default detail('brown wooden house', (h) => {
    const us = h.ring.map((p) => p[0]), vs = h.ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), W = (Math.max(...vs) - Math.min(...vs)) / 2;
    const o = { casing: WHITE, sash: WHITE, casingW: 0.13, sashes: 2, transom: 0.66, crown: true };
    const roof = { u0, u1, W, eave: EAVE + 0.1, ridge: EAVE + 0.1 + W * PITCH, over: 0.5, gableOver: [0.45, 0.45] as [number, number], thick: 0.16, colour: TILE, under: WHITE, fascia: WHITE, steps: 0.8 };
    for (const w of h.walls) {
        w.plain(0, w.len, h.low, 0.45, STONE);
        w.boards(0, w.len, 0.45, EAVE, BROWN, 0.35);
        w.belt(0, w.len, 2.95, 0.18, WHITE);
        for (const a of [0, w.len - 0.2]) w.block(a, a + 0.2, 0.45, EAVE, 0, 0.05, WHITE);
        const east = w.nv < -0.9, mid = w.len / 2;
        for (const a of spread(1, w.len - 1, w.len > 12 ? 2.6 : 2.9)) for (const y of [1.15, 3.6]) {
            if (w.len > 12 && y < 2 && Math.abs(a - mid) < 1.3) continue;
            w.window(a, y, 1.15, 1.4, { ...o, seed: seedAt(w, a, y) });
        }
        if (w.len > 12) {
            const y = Math.max(0.5, h.gnd(w, mid, 1) + 0.15);
            w.door(mid, y, 1.1, 2.1, { colour: DOOR, casing: WHITE, glazed: 0.4, crown: true });
            stoop(h, w, mid, y, 2);
            for (const a of [0.4, w.len - 0.4]) downpipe(w, a, 0.4, EAVE, WHITE);
            if (east) {
                // the cross gable over the door
                const d = dormer(h.m, h.f, roof, { u: (u0 + u1) / 2, side: -1, halfWidth: 1.9, eave: EAVE + 1.0, ridge: EAVE + 2.6, colour: TILE, under: WHITE, wall: BROWN, inset: 0 });
                d.window(1.9, EAVE + 0.5, 1.1, 1.0, { ...o, crown: false, transom: null });
                d.done();
            }
        } else {
            w.gable(0, w.len, EAVE, mid, EAVE + W * PITCH - 0.1, BROWN, 0.35);
            w.belt(0, w.len, EAVE - 0.1, 0.16, WHITE);
            w.window(mid, EAVE + 0.75, 1.0, 1.1, { ...o, crown: false, seed: 0.3 });
        }
    }
    gableRoof(h.m, h.f.sub(0, 0, 0), roof);
    for (const u of [-5, 4.5]) chimney(h, u, 0, roof.ridge - 0.5, roof.ridge + 1.1, BRICK, 0.45, 0.4);
    // skylights on the west slope
    const at = (u: number, t: number): V3 => h.f.P(u, W * t, EAVE + 0.1 + W * (1 - t) * PITCH + 0.05);
    for (const u of [-6.5, -2, 2, 6.5]) h.m.quad(at(u - 0.4, 0.35), at(u + 0.4, 0.35), at(u + 0.4, 0.6), at(u - 0.4, 0.6), GLASS, h.f.N(0, PITCH, 1), [0, 0, 0, 0, FacadeStyle.None, 0, 0, 0]);
});
