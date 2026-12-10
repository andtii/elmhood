// Elmiersgården: cream one-storey wings round a courtyard open to the south, under low red tiled
// roofs with wide eaves, on the hill above Trädgårdsgatan's corner. See refs.md.
import { barRail, downpipe, flatRoof, glaze, stoop } from '@elmhood/town-kit';
import { casing, col, detail, gableOver, spread, windows } from '../../kit.tsx';

const CREAM = col('#e6d8b0'), WHITE = col('#f1efe8'), TILE = col('#9a4b36'), FOOT = col('#b0aa9c'), DOOR = col('#6a4630'), SOFFIT = col('#d9d4c6'), IRON = col('#4a4d50');
const FL = 0.2, EAVE = 3.0, RISE = 2.5;

export default detail('Elmiersgården', (s) => {
    const { m, f, ring } = s;
    const o = { frame: WHITE, sill: WHITE, cols: 2 };
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, FL, FOOT);
        w.plain(0, w.len, FL, EAVE, CREAM);
        for (const a of [0, w.len - 0.12]) w.block(a, a + 0.12, FL, EAVE, 0, 0.03, WHITE);
        if (w.len < 3.2) continue;
        const at = spread(Math.max(1, Math.round(w.len / 3.3)), 0.5, w.len - 0.5);
        const north = w.nv < -0.9 && w.len > 12;
        at.forEach((a, i) => {
            if (north && i === Math.floor(at.length / 2)) {
                // the way in
                w.door(a, FL, 1.8, 2.15, { colour: DOOR, casing: WHITE, double: true, glazed: 0.7, crown: false });
                w.block(a - 2, a + 2, 2.6, 2.75, 0, 2.2, TILE);
                for (const e of [a - 1.8, a + 1.7]) w.block(e, e + 0.12, s.low, 2.6, 2.0, 2.12, WHITE);
                stoop(s, w, a, FL, 2.4);
                return;
            }
            // every other flat along the courtyard has a door out to it, with a railing where the ground falls away
            const yard = Math.abs(w.nu) > 0.9 && w.len > 14 && i % 3 === 1;
            if (yard) {
                glaze(w, a, FL, 1.8, 2.1, { frame: WHITE, cols: 2 });
                const g = s.gnd(w, a, 1.2);
                w.block(a - 1.5, a + 1.5, Math.min(g, FL) - 0.2, FL, 0, 1.5, FOOT);
                if (FL - g > 0.6) barRail(w, a - 1.5, a + 1.5, FL, 1.0, 1.45, IRON, 0.16, 1.5);
            } else { glaze(w, a, FL + 0.85, 1.35, 1.25, o); casing(w, a, FL + 0.85, 1.35, 1.25, WHITE, 0.08); }
            // the cellar's windows where the hillside shows the foot
            if (s.gnd(w, a) < FL - 1.7) windows(w, [a], s.gnd(w, a) + 0.7, 0.9, 0.5, { frame: WHITE });
        });
    }
    flatRoof(m, f, ring, EAVE, 0.4, 0.1, TILE, SOFFIT, WHITE);
    const look = { roof: TILE, wall: CREAM, trim: WHITE, gutter: WHITE, over: 0.5, gableOver: 0.5 };
    const y = EAVE + 0.1;
    gableOver(s, [-21.2, -10.2, -15.6, 17.7], 'v', y, RISE, look);
    gableOver(s, [6.8, 21.2, -14.9, 18.2], 'v', y, RISE, look);
    gableOver(s, [-15.7, 14, -18.2, -1.8], 'u', y, RISE, look, [false, false]);
    for (const w of s.outer) if (w.len > 10) downpipe(w, 0.25, FL, EAVE, WHITE);
    s.signs.on(s.facing(0, -1)[0], s.facing(0, -1)[0].len / 2, 2.8, 3, 0.34, 0.06, { text: 'Elmiersgården', fg: '#6a2f22' });
});
