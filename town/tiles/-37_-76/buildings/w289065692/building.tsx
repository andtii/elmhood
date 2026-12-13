// Osby's station house (OSM w289065692, Östra Järnvägsgatan 3): red brick, one storey and an attic
// under a steep roof of red clay tiles with roof windows; on the street side a long canopy of sheet
// metal on blue posts over a low wall of rough stone. See refs.md.
import { Color } from 'three';
import { FacadeStyle, addGable, canopy, chimney, frameBox, glaze, works, worksCollider, type CladWall, type GenBuilding, type Side } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const BRICK = new Color('#8c3f2e'), PLINTH = new Color('#6e6a64'), ROOF = new Color('#6a3a2c'), TRIM = new Color('#2f3133');
const FRAME = new Color('#eeeeea'), DOOR = new Color('#3b4a5a'), SHEET = new Color('#c8cccb'), RIB = new Color('#a9aeae');
const POST = new Color('#2d5a8c'), STONE = new Color('#7b776f'), STONE2 = new Color('#8e8a82'), FLUE = new Color('#2a2b2d'), GLASS = new Color('#3a4650');
/** a point in Östra Järnvägsgatan, east of the house: its front */
const STREET: [number, number] = [-8995, 18925];
const EAVE = 3.6, RISE = 5.6;

export const collider = (g: GenBuilding) => worksCollider(g, EAVE, RISE / (g.obb.wid / 2));

/** Along a wall from its south end (the wall's own a may run either way). */
function fromSouth(w: CladWall) {
    const [, , z0] = w.at(0, 0), [, , z1] = w.at(w.len, 0);
    return z0 > z1 ? (d: number) => d : (d: number) => w.len - d;
}

export default detail('osby-stationshus', (s) => {
    const sides = new Map<Side, CladWall>();
    const { f } = works(s, {
        eave: EAVE, street: STREET,
        bands: [{ y0: 0, y1: 0.35, skin: 'render', colour: PLINTH }, { y0: 0.35, y1: EAVE, skin: 'brick', colour: BRICK }],
        roof: { kind: 'flat', colour: ROOF, fascia: TRIM, over: 0, thick: 0.05 },
        open: (w, side) => {
            sides.set(side, w);
            const a = fromSouth(w);
            const win = (d: number, wd = 1.15, h = 1.3, y = 1.05) => glaze(w, a(d), y, wd, h, { frame: FRAME, cols: 2, fw: 0.08, depth: 0.14 });
            if (side === 'front') {
                // the waiting room's glazed doors at the south end, then the windows under the canopy, two more beyond it
                w.door(a(2.4), 0, 1.8, 2.2, { colour: DOOR, casing: FRAME, casingW: 0.08, double: true, glazed: 0.75, sash: DOOR, crown: false });
                for (const d of [5.2, 7.4, 9.8, 12.2, 14.6]) win(d);
                win(17.6); win(19.6, 1.55, 1.25);
            } else if (side === 'back') {
                // the platform side: not in any picture found, so its rhythm is the front's (a guess)
                w.door(a(10.6), 0, 1.2, 2.2, { colour: DOOR, casing: FRAME, casingW: 0.08, glazed: 0.6, sash: DOOR, crown: false });
                for (const d of [3, 5.6, 8.2, 13, 15.6, 18.2]) win(d);
            } else if (w.len > 6) win(w.len / 2, 1.2, 1.3);
        },
    });

    // the roof: steep, red clay tiles, its gables brick
    const { cx, cz, angle, len, wid } = s.g.obb, W = wid / 2, k = RISE / W;
    const y = f.base + EAVE;
    addGable(s.m, { cx, cz, angle, u0: -len / 2, u1: len / 2, W, h: RISE, open: [true, true] }, y,
        { roof: ROOF, wall: BRICK, trim: TRIM, gutter: TRIM, over: 0.45, gableOver: 0.25, cover: FacadeStyle.Tiles },
        { style: FacadeStyle.Brick, base: f.base, levelHeight: 3, wallTop: EAVE, seed: 0.37 });

    // which side of the ridge faces the street (v > 0 or v < 0 in the frame)
    const [nx, , nz] = f.N(0, 1, 0), [ox, , oz] = f.P(0, 0, 0);
    const east = nx * (STREET[0] - ox) + nz * (STREET[1] - oz) > 0 ? 1 : -1;
    // and which way along it is north (z falls to the north)
    const [, , zu] = f.P(1, 0, 0), north = (d: number) => (zu < oz ? d : -d);
    // roof windows: four on each slope, low on the roof, a little proud of the tiles
    const onRoof = (u: number, v: number, up = 0.07): [number, number, number] => f.P(u, v, EAVE + RISE - Math.abs(v) * k + up);
    for (const side of [1, -1]) for (const u of [-7.2, -3, 1.4, 5.6]) {
        const v0 = side * (W - 2.2), v1 = side * (W - 3.1), u0 = u - 0.45, u1 = u + 0.45, n = f.N(0, side * k, 1);
        s.m.quad(onRoof(u0, v0, 0.09), onRoof(u1, v0, 0.09), onRoof(u1, v1, 0.09), onRoof(u0, v1, 0.09), GLASS, n);
        for (const [a, b] of [[[u0 - 0.08, v0], [u1 + 0.08, v0]], [[u0 - 0.08, v1], [u1 + 0.08, v1]]] as const)
            s.m.quad(onRoof(a[0], a[1] + side * 0.05, 0.03), onRoof(b[0], b[1] + side * 0.05, 0.03), onRoof(b[0], b[1] - side * 0.05, 0.13), onRoof(a[0], a[1] - side * 0.05, 0.13), TRIM, n);
    }
    // a brick chimney just off the ridge north of the middle, two black flues south of it: all on the street slope
    chimney(s.m, f, north(2.4), east * 0.9, EAVE + RISE - 0.9 * k - 0.3, EAVE + RISE + 0.75, BRICK, 0.75);
    for (const d of [-3, -4.6]) frameBox(s.m, f, north(d) - 0.22, north(d) + 0.22, east * 1.6 - 0.22, east * 1.6 + 0.22, EAVE + RISE - 1.6 * k - 0.3, EAVE + RISE - 0.35, FLUE);

    // the street side: the canopy on blue posts over a low wall of rough stone
    const front = sides.get('front');
    if (front) {
        const a = fromSouth(front), lo = Math.min(a(0.6), a(16.2)), hi = Math.max(a(0.6), a(16.2)), depth = 3.3, top = 2.85;
        canopy(s.m, front, lo, hi, top, depth, SHEET, RIB);
        for (let p = lo + 0.3; p <= hi; p += 3.9) front.block(p - 0.07, p + 0.07, s.low, top, depth - 0.3, depth - 0.16, POST);
        // the stone wall: a raised strip along the wall, under the windows, with a step at its south end
        const w0 = Math.min(a(4), a(15.8)), w1 = Math.max(a(4), a(15.8));
        front.block(w0, w1, s.low, 0.55, 0, 1.25, STONE);
        for (let p = w0 + 0.35; p < w1 - 0.2; p += 0.7) front.block(p - 0.3, p + 0.3, 0.1 + ((p * 13.7) % 1) * 0.15, 0.62 + ((p * 7.3) % 1) * 0.08, 1.2, 1.32, STONE2);
    }
});
