// The yellow three-storey flats at Handverksgatan 24 and 26: yellow brick, white windows and white
// balconies with solid parapets, a flat roof with a wide white eave. Each building.tsx says on which
// walls its balconies and entrances are (a world point in front of each).
import { Color } from 'three';
import { balcony, downpipe, flatRoof, glaze, plainWindow, stoop, type TileWall } from '@elmhood/town-kit';
import { detail } from '../../../apps/client/src/world/detailKit.tsx';

const BRICK = new Color('#cf9a4a'), WHITE = new Color('#eeece4'), STONE = new Color('#8b8983'), DOOR = new Color('#5d4632'), ROOF = new Color('#55585b'), RAIL = new Color('#d9d7cf');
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
    const pane = { frame: WHITE, cols: 2, sill: WHITE };
    for (const [x, z, label] of o.entrances) {
        const { w, a } = s.near(x, z);
        busy.get(w)!.push([a - 1.4, a + 1.4]);
        w.door(a, FL + 0.02, 1.5, 2.15, { colour: DOOR, casing: WHITE, glazed: 0.6, double: true, sash: WHITE, crown: false });
        w.block(a - 1.4, a + 1.4, FL + 2.45, FL + 2.6, 0, 1.3, WHITE);
        stoop(s, w, a, FL, 2.2);
        for (const lv of [1, 2]) w.window(a, FL + lv * F - 0.3, 0.9, 1.3, plainWindow(WHITE, 1));
        s.signs.add(w.at(a + 0.95, FL + 1.9, 0.03), w.at(a + 1.35, FL + 1.9, 0.03), 0.26, { fg: '#3a3a3a', text: label });
    }
    for (const [x, z, half] of o.balconies) {
        const { w, a } = s.near(x, z);
        busy.get(w)!.push([a - half - 0.2, a + half + 0.2]);
        for (let lv = 0; lv < 3; lv++) {
            const y = FL + lv * F;
            w.door(a - half + 0.8, y + 0.02, 0.9, 2.1, { colour: WHITE, casing: WHITE, glazed: 0.75, sash: WHITE, crown: false });
            glaze(w, a + half - 1.0, y + 0.8, 1.3, 1.3, pane);
            if (!lv) { w.block(a - half, a + half, s.gnd(w, a, 1) - 0.2, y - 0.02, 0, 1.5, STONE); continue; }
            balcony(w, a, half * 2, y, { slab: WHITE, rail: RAIL, depth: 1.5, railH: 1 });
        }
    }
    for (const w of walls) {
        if (w.len < 2.4) continue;
        const n = Math.max(1, Math.round(w.len / 3.2)), b = w.len / n;
        for (let i = 0; i < n; i++) {
            const a = b * (i + 0.5);
            if (busy.get(w)!.some(([p, q]) => a > p - 0.8 && a < q + 0.8)) continue;
            for (let lv = 0; lv < 3; lv++) glaze(w, a, FL + lv * F + 0.8, 1.35, 1.35, pane);
        }
    }
    for (const w of walls) w.done();
});
