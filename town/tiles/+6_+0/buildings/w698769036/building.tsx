// Live! Älmhult (OSM w698769036, on Handelsplatsen): a light panel hall with a flat roof, the dark
// grey entrance block with its yellow letters, and the long canopy on steel posts that runs on
// towards IKEA. Sources and guesses in refs.md.
import { Color } from 'three';
import { CladWall, LocalFrame, downpipe, frameBox, glaze, groundIn, postsAlong, shopCanopy, signFace, steelDoor, type GenBuilding, type ShopCanopy } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { CANOPY as CANOPY_COLOURS, DARK, DOOR, FRAME, PLINTH, STEEL, blockAndCanopies } from '../../retail.ts';

const LIGHT = new Color('#d9dbdb'), BLOCK = new Color('#7f868c'), EDGE = new Color('#8f969b'), ROOF = new Color('#8d9194'), CANOPY_EDGE = new Color('#7f868c');

/** u along the front from its north-east corner to its south-west one, v out over the car park. */
const NE: [number, number] = [1658.7, -69.8], SW: [number, number] = [1618.5, -34.1];
const FLOOR = 146.50, L = Math.hypot(SW[0] - NE[0], SW[1] - NE[1]), H = 7.2, TOP = 8.1;
const frame = () => new LocalFrame(NE[0], NE[1], Math.atan2(SW[1] - NE[1], SW[0] - NE[0]), FLOOR);
/** The footprint in the frame: the south corner is cut out. */
const RING: [number, number][] = [[0, 0], [L, 0], [L, -38.3], [45.6, -38.3], [45.6, -59.2], [0, -59.2]];
const CANOPY: ShopCanopy = { u0: -9, u1: 60, v0: 3.2, v1: 6.2, y: 3.15, posts: postsAlong(-8.6, 59.6, 6.2, [27.6, 31]) };

/** You walk under the canopy: only its posts and roof are solid, and the building. */
export const collider = (gen: GenBuilding) => blockAndCanopies(gen, frame(), [CANOPY]);

export default detail('live-almhult', (s) => {
    const { m } = s, f = frame(), gy = groundIn(s, f, FLOOR);
    const wall = (w: CladWall, len: number) => { w.plain(0, len, -2, 0.7, PLINTH); w.panels(0, len, 0.7, H, LIGHT, 1.2, 6.5); w.done(); };

    // ---- the front: light panels, the dark block flush with them (it is the footprint that is solid)
    const front = new CladWall(m, f, 0, 0, 1, 0, 0, 1, L);
    glaze(front, 40.6, 0.8, 6, 2.2, { frame: FRAME, cols: 4, rows: 1, fw: 0.08, depth: 0.14 });
    steelDoor(front, 8.8, DOOR, 1, 2.15, 0, gy(8.8, 0.6));
    steelDoor(front, 50.4, DOOR, 1, 2.15, 0, gy(50.4, 0.6));
    wall(front, L);
    const block = new CladWall(m, f, 12, 0.12, 1, 0, 0, 1, 24.5);
    glaze(block, 7.6, 0.8, 4.6, 2.1, { frame: FRAME, cols: 3, rows: 1, fw: 0.08, depth: 0.14 });
    for (const a of [15.4, 19.4]) block.door(a, 0.02, 2.2, 2.35, { colour: FRAME, casing: FRAME, casingW: 0.06, double: true, glazed: 0.9, fanlight: 0.4, sash: FRAME, crown: false });
    glaze(block, 17.4, 0.02, 1.5, 2.8, { frame: FRAME, cols: 1, rows: 1, fw: 0.08, depth: 0.14 });
    block.plain(0, 24.5, -2, 0.6, PLINTH);
    block.panels(0, 24.5, 0.6, TOP, BLOCK, 3, 0.75);
    block.done();
    frameBox(m, f, 12, 36.5, -0.6, 0.1, H - 0.5, TOP, BLOCK);
    for (const [u, n] of [[12, -1], [36.5, 1]] as const) m.quad(f.P(u, 0, -0.5), f.P(u, 0.12, -0.5), f.P(u, 0.12, TOP), f.P(u, 0, TOP), BLOCK, f.N(n, 0, 0));
    frameBox(m, f, 11.95, 36.55, -0.65, 0.18, TOP, TOP + 0.08, EDGE);
    s.marks.add(signFace(block, 13.6, 4.75, 8.4, 0.1), 2.7, LIVE);
    // the poster board by the corner
    front.block(1.2, 6.8, 0.95, 2.9, 0, 0.08, DARK);
    s.marks.add(signFace(front, 5.1, 1.2, 2.6, 0.1), 1, LIVE);

    // ---- the other sides
    for (let i = 1; i < RING.length; i++) {
        const [u0, v0] = RING[i], [u1, v1] = RING[(i + 1) % RING.length], len = Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) / len, dv = (v1 - v0) / len;
        const w = new CladWall(m, f, u0, v0, du, dv, -dv, du, len);
        if (i === 5) { steelDoor(w, len - 2, DOOR, 1, 2.15, 0, gy(-0.6, -2)); steelDoor(w, 20, DOOR, 1, 2.15, 0, gy(-0.6, len * -0.66)); }
        if (i === 4) { steelDoor(w, 12, DOOR, 1.8, 2.15, 0, gy(33, -59.8)); steelDoor(w, 30, DOOR, 1, 2.15, 0, gy(15, -59.8)); }
        wall(w, len);
        if (len > 15) for (const a of [0.3, len / 3, (len * 2) / 3, len - 0.3]) downpipe(w, a, 0, H - 0.1, EDGE);
    }

    // ---- the flat roof and its edge, and the fans on it
    for (const [u0, u1, v0, v1] of [[0, L, -38.3, 0], [0, 45.6, -59.2, -38.3]]) m.quad(f.P(u0, v1, H - 0.35), f.P(u1, v1, H - 0.35), f.P(u1, v0, H - 0.35), f.P(u0, v0, H - 0.35), ROOF, [0, 1, 0]);
    for (let i = 0; i < RING.length; i++) {
        const [u0, v0] = RING[i], [u1, v1] = RING[(i + 1) % RING.length];
        frameBox(m, f, Math.min(u0, u1) - 0.12, Math.max(u0, u1) + 0.12, Math.min(v0, v1) - 0.12, Math.max(v0, v1) + 0.12, H - 0.4, H + 0.06, EDGE);
    }
    for (const [u, v, r] of [[46, -8, 1.3], [40, -20, 1], [18, -30, 1.6], [30, -46, 1.2]] as const) frameBox(m, f, u - r, u + r, v - 1, v + 1, H - 0.4, H + 1.1, STEEL);

    shopCanopy(m, f, CANOPY, { ...CANOPY_COLOURS, edge: CANOPY_EDGE });
});

/** The yellow "Live!". */
const LIVE = { draw: (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.fillStyle = '#f7d21f'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${h * 1.05}px "Gill Sans", "Trebuchet MS", Helvetica, Arial, sans-serif`; c.fillText('Live!', w / 2, h * 0.54, w * 0.94);
} };
