// The shop in three parts on Södra Esplanaden (OSM w1192364636), from north to south: a low gabled
// house in pale ribbed sheet with an orange band and green awnings, a low link in dark grey-green with
// a red band along its top and the way in, and a taller flat hall in the same dark sheet.
// Sources and guesses in refs.md.
import { Color } from 'three';
import {
    LocalFrame, awning, blockWalls, chimney, downpipe, flatRoof, glassRow, glaze, groundIn, shopGableRoof, solidBoxes, steelDoor, steps, stripe, type GenBuilding,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const PALE = new Color('#cdccc4'), DARK = new Color('#474c49'), ORANGE = new Color('#dc9a70'), RED = new Color('#8a2a2c'), GREEN = new Color('#2f6a48');
const FRAME = new Color('#7f8588'), DOOR = new Color('#2b2e31'), WHITE = new Color('#e6e6e2'), PLINTH = new Color('#7c8590'), FELT = new Color('#4b4f52'), SEAM = new Color('#5a5f62');
const STONE = new Color('#a9a7a1'), BRICK = new Color('#8a4a38'), EDGE = new Color('#363a38');

/** u along the street front from its south corner northwards, v out east over the pavement. */
const S: [number, number] = [36.27, 719.33], N: [number, number] = [42.4, 687.44];
const L = Math.hypot(N[0] - S[0], N[1] - S[1]);
const frame = (g: GenBuilding) => new LocalFrame(S[0], S[1], Math.atan2(N[1] - S[1], N[0] - S[0]), g.base);
/** Where the hall ends and the link begins (the outline's step), and the link ends and the gabled house begins; how far back each goes. */
const U1 = 7.82, U2 = 19.4, SHORT = -10.42, DEEP = -24.1;
/** The tops of the walls: the hall's, the link's, the gabled house's eaves and its ridge. */
const HALL = 6.1, LINK = 3.3, EAVE = 3.7, RIDGE = 6.1;

export const collider = (g: GenBuilding) => solidBoxes(frame(g), [
    [0, U1, SHORT, 0, -1.5, HALL + 0.2], [U1, U2, DEEP, 0, -1.5, LINK + 0.2], [U2, L, DEEP, 0, -1.5, (EAVE + RIDGE) / 2],
]);

export default detail('butiken-sodra-esplanaden', (s) => {
    const { m } = s, f = frame(s.g), gy = groundIn(s, f, s.g.base);

    // ---- the hall: a high row of windows to the street
    const hall = blockWalls(m, f, 0, U1, 0, SHORT);
    glassRow(hall.front, 0.6, U1 - 0.6, 4.1, 5.1, FRAME, 1.3);
    for (const w of [hall.front, hall.left, hall.back]) w.metal(0, w.len, -1.5, HALL, DARK);
    hall.right.metal(0, hall.right.len, LINK, HALL, DARK);
    for (const w of Object.values(hall)) w.done();
    flatRoof(m, f, [[0, 0], [U1, 0], [U1, SHORT], [0, SHORT]], HALL, 0.08, 0.2, FELT, EDGE, EDGE);

    // ---- the link: the glazed door at its south end, two shop windows, the red band along the top
    const link = blockWalls(m, f, U1, U2, 0, DEEP), door = 1.5, sill = 0.12;
    steelDoor(link.front, door, DOOR, 1.1, 2.2, 0.85, sill);
    steps(link.front, door - 0.9, door + 0.9, gy(U1 + door, 0.6), sill, STONE);
    for (const a of [4.8, 8.8]) glaze(link.front, a, 0.6, 3, 1.8, { frame: FRAME, cols: 2, fw: 0.08, depth: 0.14 });
    link.front.metal(0, link.front.len, -1.5, LINK, DARK);
    link.back.metal(0, link.back.len, -1.5, LINK, DARK);
    link.left.metal(0, SHORT - DEEP, -1.5, LINK, DARK);
    for (const w of Object.values(link)) w.done();
    stripe(link.front, 0, link.front.len, LINK - 0.55, 0.5, RED);
    flatRoof(m, f, [[U1, 0], [U2, 0], [U2, DEEP], [U1, DEEP]], LINK, 0.06, 0.18, FELT, EDGE, EDGE);

    // ---- the gabled house: three windows under green awnings, one in the attic
    const house = blockWalls(m, f, U2, L, 0, DEEP), g = house.front, mid = g.len / 2, k = (RIDGE - EAVE) / mid;
    for (const i of [-1, 0, 1]) {
        const a = mid + i * 3.9;
        glaze(g, a, 0.95, 2, 1.3, { frame: FRAME, cols: 2, fw: 0.07 });
        awning(m, g, a, 2.4, 2.6, GREEN, 0.9, 0.45, 0.2);
    }
    glaze(g, mid, EAVE + 0.35, 1.3, 0.95, { frame: FRAME, cols: 2, fw: 0.07 });
    for (const w of [g, house.right, house.back]) { w.plain(0, w.len, -1.5, 0.3, PLINTH); w.metal(0, w.len, 0.3, EAVE, PALE); }
    house.left.metal(0, house.left.len, LINK, EAVE, PALE);
    // the front's gable, whole but for its window
    const h = 1.1, y = EAVE + (mid - h) * k;
    g.metal(mid - h, mid + h, EAVE, y, PALE);
    for (const w of Object.values(house)) w.done();
    g.tri([0, EAVE], [mid - h, EAVE], [mid - h, y], PALE); g.tri([mid + h, EAVE], [g.len, EAVE], [mid + h, y], PALE); g.tri([mid - h, y], [mid + h, y], [mid, RIDGE], PALE);
    house.back.tri([0, EAVE], [g.len, EAVE], [mid, RIDGE], PALE);
    stripe(g, 0, g.len, 2.85, 0.4, ORANGE);
    shopGableRoof(m, f, { a0: U2, a1: L, peak: U2 + mid, eave: EAVE, top: RIDGE }, { roof: FELT, seam: SEAM, trim: WHITE, out: 0.35, board: 0.3 }, -DEEP, false, true);
    chimney(m, f, U2 + mid + 1, -9, EAVE, RIDGE + 0.9, BRICK, 0.7);
    downpipe(house.right, 0.3, 0.1, EAVE - 0.1, WHITE);
});
