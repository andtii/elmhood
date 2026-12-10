// The low white wooden building by Missionskyrkan, its boarded gable to Hallandsvägen. See refs.md.
import { downpipe, gableRoof } from '@elmhood/town-kit';
import { STONE, col, detail, seedAt, spread } from '../../kit.tsx';

const WHITE = col('#dcdcd6'), TRIM = col('#f2f1ec'), ROOF = col('#3b3e42'), DOOR = col('#6b7378');
const EAVE = 2.85, PITCH = 0.6;

export default detail('low white building', (h) => {
    const us = h.ring.map((p) => p[0]), u0 = Math.min(...us), u1 = Math.max(...us), W = 3.6;
    for (const w of h.walls) {
        w.plain(0, w.len, h.low, 0.2, STONE);
        w.boards(0, w.len, 0.2, EAVE, WHITE, 0.6);
        for (const a of [0, w.len - 0.14]) w.block(a, a + 0.14, 0.2, EAVE, 0, 0.04, TRIM);
        if (w.len < 5) continue;
        const long = w.len > 12, mid = w.len / 2;
        for (const a of spread(0.8, w.len - 0.8, 2.9)) if (!long || Math.abs(a - mid) > 1.2) w.window(a, 1.0, 1.2, 1.2, { casing: TRIM, sash: TRIM, casingW: 0.1, sashes: 2, transom: null, crown: false, seed: seedAt(w, a, 1) });
        if (long) {
            const y = Math.max(0.2, h.gnd(w, mid, 1) + 0.1);
            w.door(mid, y, 1.1, 2.1, { colour: DOOR, casing: TRIM, glazed: 0.3, crown: false });
            downpipe(w, 0.3, 0.2, EAVE, TRIM);
        } else {
            w.gable(0, w.len, EAVE, mid, EAVE + W * PITCH - 0.1, WHITE, 0.6);
            w.window(mid, EAVE + 0.45, 0.8, 0.8, { casing: TRIM, sash: TRIM, casingW: 0.09, sashes: 2, transom: null, crown: false });
        }
    }
    gableRoof(h.m, h.f, { u0, u1, W, eave: EAVE + 0.08, ridge: EAVE + 0.08 + W * PITCH, over: 0.45, gableOver: [0.4, 0.4], thick: 0.14, colour: ROOF, under: TRIM, fascia: TRIM, steps: 0.8 });
});
