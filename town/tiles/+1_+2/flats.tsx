// The yellow three-storey flats at Handverksgatan 24 and 26: yellow brick, white windows and white
// balconies with solid parapets, a flat roof with a wide white eave. Each building.tsx says on which
// walls its balconies and entrances are (a world point in front of each).
import { barRail, downpipe, flatRoof, type TileWall } from '@elmhood/town-kit';
import { col, detail, row, stoop, win } from './kit.tsx';

const BRICK = col('#cf9a4a'), WHITE = col('#eeece4'), STONE = col('#8b8983'), DOOR = col('#5d4632'), ROOF = col('#55585b'), RAIL = col('#d9d7cf');
const F = 2.85, TOP = 9.0;

export type Flats = {
    name: string;
    /** [x, z] on the wall, half width */
    balconies: [number, number, number][];
    /** [x, z, label] */
    entrances: [number, number, string][];
};

export const flats = (o: Flats) => detail(o.name, (s) => {
    const { m, f, walls, ring } = s;
    const FL = Math.max(0.15, s.low + 0.6);
    const busy = new Map<TileWall, [number, number][]>(walls.map((w) => [w, []]));
    for (const w of walls) {
        w.brick(0, w.len, FL, TOP, BRICK);
        w.plain(0, w.len, s.low, FL, STONE);
        if (w.len > 8) { downpipe(w, 0.25, 0.1, TOP, WHITE); }
    }
    flatRoof(m, f, ring, TOP, 0.55, 0.28, ROOF, WHITE, WHITE);
    const pane = win(WHITE, 2);
    for (const [x, z, label] of o.entrances) {
        const { w, a } = s.near(x, z);
        busy.get(w)!.push([a - 1.4, a + 1.4]);
        w.door(a, FL + 0.02, 1.5, 2.15, { colour: DOOR, casing: WHITE, glazed: 0.6, double: true, sash: WHITE, crown: false });
        w.block(a - 1.4, a + 1.4, FL + 2.45, FL + 2.6, 0, 1.3, WHITE);
        stoop(s, w, a, FL, 2.2);
        for (const lv of [1, 2]) w.window(a, FL + lv * F - 0.3, 0.9, 1.3, win(WHITE, 1));
        s.signs.add([w.at(a + 0.95, FL + 1.9, 0.03), w.at(a + 1.35, FL + 1.9, 0.03)], 0.26, { bg: null, fg: '#3a3a3a', lines: [{ text: label }] });
    }
    for (const [x, z, half] of o.balconies) {
        const { w, a } = s.near(x, z);
        busy.get(w)!.push([a - half - 0.2, a + half + 0.2]);
        for (let lv = 0; lv < 3; lv++) {
            const y = FL + lv * F;
            w.door(a - half + 0.8, y + 0.02, 0.9, 2.1, { colour: WHITE, casing: WHITE, glazed: 0.75, sash: WHITE, crown: false });
            w.window(a + half - 1.0, y + 0.8, 1.3, 1.3, pane);
            if (!lv) { w.block(a - half, a + half, s.gnd(w, a, 1) - 0.2, y - 0.02, 0, 1.5, STONE); continue; }
            w.block(a - half, a + half, y - 0.18, y, 0, 1.5, WHITE);
            w.block(a - half, a + half, y + 0.08, y + 0.8, 1.43, 1.47, RAIL);
            barRail(w, a - half, a + half, y, 1.0, 1.45, WHITE, half * 2, half * 2);
            for (const e of [a - half, a + half - 0.05]) w.block(e, e + 0.05, y, y + 0.95, 0, 1.47, RAIL);
        }
    }
    for (const w of walls) {
        if (w.len < 2.4) continue;
        const n = Math.max(1, Math.round(w.len / 3.2)), b = w.len / n;
        for (let i = 0; i < n; i++) {
            const a = b * (i + 0.5);
            if (busy.get(w)!.some(([p, q]) => a > p - 0.8 && a < q + 0.8)) continue;
            for (let lv = 0; lv < 3; lv++) row(w, 1, FL + lv * F + 0.8, 1.35, 1.35, pane, a - 1, a + 1);
        }
    }
    for (const w of walls) w.done();
});
