// The car dealer's on the corner of Skolgatan and Brogatan: a long low showroom behind the hedge,
// a band of dark glass under a broad pale fascia, with a white two-storey block at the south end and
// workshops behind. See refs.md.
import { Color } from 'three';
import { TileWall, bigDoor, clipU, flatRoof, frameBox, glassFront, plainWindow, ringWalls, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const WHITE = new Color('#dfe0dd'), FASCIA = new Color('#c3c6c6'), DARK = new Color('#2b2f32'), PLINTH = new Color('#83847f'), DOOR = new Color('#b9bdbe'), ROOF = new Color('#6a6d6f');
const FL = -0.45, TOP = 3.75, HIGH = 7.1;

export default detail('Skolgatan car dealer', (s) => {
    const { m, f, walls, ring } = s;
    const front = s.near(384.5, -622).w, south = s.near(395, -595.5).w, hedge = s.near(398, -638).w;
    for (const w of walls) {
        w.plain(0, w.len, FL, TOP, WHITE);
        w.plain(0, w.len, s.low, FL, PLINTH);
        w.block(0, w.len, TOP - 0.85, TOP + 0.12, 0, 0.06, FASCIA);
    }
    flatRoof(m, f, ring, TOP - 0.07, -0.04, 0.15, ROOF, WHITE, WHITE);
    // the showroom along Skolgatan and round its south corner, under a deeper eave
    glassFront(front, 1.2, front.len - 0.6, FL + 0.35, 2.7, DARK, 2.4);
    front.block(-0.6, front.len + 0.6, TOP - 0.75, TOP + 0.12, 0, 0.8, FASCIA);
    glassFront(south, 0.6, 11, FL + 0.35, 2.7, DARK, 2.4);
    south.door(12.6, FL + 0.02, 1.8, 2.3, { colour: DARK, casing: DARK, glazed: 0.85, double: true, sash: DARK, crown: false });
    windowRow(hedge, 5, 1.0, 1.8, 1.2, plainWindow(DARK, 2));

    // the two-storey block: u -21 .. 4.3, at the south end
    const block = ringWalls(m, f, clipU(ring, -21, 4.3).filter(([, v]) => v > 20).length >= 2 ? [[-21, 4], [4.3, 4], [4.3, 24.4], [-21, 24.4]].reverse() as [number, number][] : ring);
    const facing = (nu: number, nv: number, list: TileWall[]) => list.reduce((b, w) => (w.nu * nu + w.nv * nv > b.nu * nu + b.nv * nv ? w : b));
    for (const w of block) {
        w.plain(0, w.len, TOP - 0.2, HIGH, WHITE);
        w.block(0, w.len, HIGH - 0.5, HIGH + 0.08, 0, 0.08, FASCIA);
    }
    const bs = facing(0, 1, block);
    windowRow(bs, 6, TOP + 0.9, 2.6, 1.15, plainWindow(DARK, 3), 0.5, bs.len - 0.5);
    windowRow(facing(-1, 0, block), 5, TOP + 0.9, 2.2, 1.15, plainWindow(DARK, 3));
    windowRow(facing(1, 0, block), 4, TOP + 0.9, 2.2, 1.15, plainWindow(DARK, 3));
    frameBox(m, f, -20.95, 4.25, 4.05, 24.3, HIGH - 0.3, HIGH - 0.2, ROOF);
    frameBox(m, f, -12, -9.5, 10, 12, HIGH - 0.2, HIGH + 1.0, new Color('#9b9ea0'));
    // the workshop doors on the yard, east and south
    for (const a of [26.5, 32]) bigDoor(south, a, FL, 3.6, 3.0, DOOR);
    for (const w of walls) {
        if (w === front || w === south || w === hedge || w.len < 8) continue;
        const n = Math.floor(w.len / 5.2);
        if (w.nu > 0.9 || w.nv > 0.9) { for (let i = 0; i < n; i++) { const a = (w.len * (i + 0.5)) / n; if (i % 2) w.window(a, 1.3, 2.2, 0.9, plainWindow(DARK, 2)); else bigDoor(w, a, FL, Math.min(3.4, w.len / n - 0.8), 2.5, DOOR); } }
        else windowRow(w, n, 1.6, 2.2, 0.8, plainWindow(DARK, 2));
    }
    for (const w of [...walls, ...block]) w.done();
});
