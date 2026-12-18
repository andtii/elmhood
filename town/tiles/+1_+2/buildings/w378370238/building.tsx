// Folkets Hus, Skolgatan 18: the people's house of red-brown brick with the cinema, Folkan Bio. The
// entrance on Skolgatan is a glazed front up a few steps, a band of white-framed windows and red
// panels above it, tall windows at the south corner; the cinema hall behind is blind. The coming
// week's films and stage shows hang on it, from the house's own programme (apps/client/src/folkan/):
// posters in the entrance's windows and by the cinema door, the week on a lit board beside the
// entrance. See refs.md.
import { Color } from 'three';
import type { Site } from '@elmhood/town-kit';
import { canopy, downpipe, flatRoof, frameBox, glassFront, plainWindow, stoop, windowRow, type TileWall } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { folkanWall, type FolkanPanel } from '../../../../../apps/client/src/folkan/wall.ts';

const BRICK = new Color('#8a4d39'), WHITE = new Color('#e7e4dc'), DARK = new Color('#37302d'), RED = new Color('#8c2b27'), STONE = new Color('#8a8782'), ROOF = new Color('#4b4d4f'), STEEL = new Color('#9da1a2');
const FL = 0.35, TOP = 6.5;

/** Where the programme hangs: the same for the cases (in the build) and the posters in them. */
function programme(s: Site) {
    const front = s.near(430, -729).w, a = s.near(432.19, -735.12).a;
    const c = s.near(459.44, -712.63);
    const ca = Math.max(1.2, Math.min(c.w.len - 1.2, c.a));
    // the blank brick north of the entrance, towards Skolgatan's corner
    const board = s.near(435.31, -742.56).a;
    return {
        front, c: c.w,
        // in the outer pane of each window beside the door, just behind the glass
        windows: [a - 4.52, a - 1.78, a + 1.78, a + 4.52],
        // three cases by the cinema door
        cinema: [0, 1, 2].map((i) => ca - 2.95 - i * 1.2),
        board,
    };
}
const POSTER_W = 1.2, POSTER_H = 1.8, WIN_Y = FL + 1.5, CASE_W = 1.0, CASE_H = 1.5, CASE_Y = 1.15;
const BOARD_W = 3.2, BOARD_H = 1.6, BOARD_Y = FL + 1.75, CASE_OUT = 0.1;

export default detail('Folkets Hus', (s) => {
    const { m, f, walls, ring } = s;
    for (const w of walls) {
        w.brick(0, w.len, FL, TOP, BRICK);
        w.plain(0, w.len, s.low, FL, STONE);
        w.block(-0.1, w.len + 0.1, TOP - 0.35, TOP + 0.1, 0, 0.16, DARK);
    }
    flatRoof(m, f, ring, TOP - 0.06, -0.02, 0.14, ROOF, DARK, DARK);
    frameBox(m, f, 6, 9.5, -3, 0.5, TOP, TOP + 1.3, new Color('#808486'));
    const front = s.near(430, -729).w, a = s.near(432.19, -735.12).a;
    // the entrance: glass on the ground floor, the window band with red panels over it
    glassFront(front, a - 5.2, a - 1.1, FL + 0.1, 2.9, DARK, 1.35);
    glassFront(front, a + 1.1, a + 5.2, FL + 0.1, 2.9, DARK, 1.35);
    front.door(a, FL + 0.02, 1.9, 2.3, { colour: DARK, casing: DARK, glazed: 0.85, double: true, sash: DARK, crown: false, fanlight: 0.3 });
    canopy(m, front, a - 5.4, a + 5.4, 3.1, 1.9, DARK, new Color('#4a423e'));
    for (let i = 0; i < 6; i++) {
        const x0 = a - 5.2 + i * 1.75;
        front.window(x0 + 0.8, 4.2, 1.5, 1.5, plainWindow(WHITE, 2, { casingW: 0.05 }));
        front.block(x0 + 0.02, x0 + 1.58, 3.45, 4.12, 0, 0.03, RED);
    }
    stoop(s, front, a, FL, 5.0);
    for (const e of [a - 2.5, a + 2.5]) front.block(e - 0.03, e + 0.03, FL + 0.5, FL + 0.56, 0.2, 2.2, RED);
    for (const e of [a - 2.5, a + 2.5]) for (const d of [0.25, 1.2, 2.1]) front.block(e - 0.025, e + 0.025, s.gnd(front, e, d), FL + 0.56, d, d + 0.05, RED);
    s.signs.add(front.at(a - 3.1, 3.12, 1.95), front.at(a + 3.1, 3.12, 1.95), 0.72, { fg: '#f2efe6', weight: '800', text: 'FOLKETS HUS' });
    // the tall windows, in white frames, at the south corner, both round it
    const tall = (w: TileWall, x: number) => {
        w.holes.push([x - 0.75, x + 0.75, 1.1, 5.7]);
        for (const [y0, y1] of [[1.1, 2.7], [3.5, 5.7]]) w.pane(x - 0.75, x + 0.75, y0, y1, -0.08, (x * 0.37) % 1);
        w.block(x - 0.75, x + 0.75, 2.7, 3.5, -0.08, 0.02, WHITE);
        for (const e of [-0.8, -0.03, 0.74]) w.block(x + e, x + e + 0.06, 1.1, 5.7, -0.07, 0.03, WHITE);
        for (const y of [1.05, 5.65]) w.block(x - 0.8, x + 0.8, y, y + 0.06, -0.07, 0.05, WHITE);
    };
    const south = s.near(433, -722).w;
    // the front's south end is the one away from the door towards Lönngatan
    const [x0, , z0] = front.at(0, 0);
    const southAtEnd = Math.hypot(x0 - 428, z0 + 724) > 3;
    for (let i = 0; i < 3; i++) tall(front, southAtEnd ? front.len - 1.5 - i * 2 : 1.5 + i * 2);
    for (let i = 0; i < 4; i++) tall(south, 1.6 + i * 2.5);
    // the cinema's own door, on the side
    const c = s.near(459.44, -712.63);
    const ca = Math.max(1.2, Math.min(c.w.len - 1.2, c.a));
    c.w.door(ca, s.gnd(c.w, ca) + 0.06, 1.7, 2.2, { colour: RED, casing: DARK, glazed: 0.6, double: true, sash: DARK, crown: false });
    c.w.block(ca - 1.15, ca + 1.15, 2.1, 2.25, 0, 1.4, DARK);
    s.signs.add(c.w.at(ca - 3.6, 2.6, 0.05), c.w.at(ca - 0.2, 2.6, 0.05), 0.8, { bg: '#1c1a1c', fg: '#f3c64a', weight: '800', text: 'FOLKAN BIO' });
    // the programme: lit cases by the cinema door and for the week's board (the posters: below)
    const p = programme(s);
    for (const x of p.cinema) p.c.block(x - CASE_W / 2 - 0.05, x + CASE_W / 2 + 0.05, CASE_Y - CASE_H / 2 - 0.05, CASE_Y + CASE_H / 2 + 0.05, 0, CASE_OUT, DARK);
    front.block(p.board - BOARD_W / 2 - 0.08, p.board + BOARD_W / 2 + 0.08, BOARD_Y - BOARD_H / 2 - 0.08, BOARD_Y + BOARD_H / 2 + 0.08, 0, CASE_OUT, DARK);
    front.block(p.board - BOARD_W / 2 - 0.15, p.board + BOARD_W / 2 + 0.15, BOARD_Y + BOARD_H / 2 + 0.08, BOARD_Y + BOARD_H / 2 + 0.16, 0, 0.32, DARK);
    // office windows on the other sides, the hall's east end left blind
    for (const w of walls) {
        if (w === front || w === south || w === c.w || w.len < 5 || w.nu > 0.9) continue;
        const n = Math.floor(w.len / 4);
        for (const y of [FL + 0.9, 4.1]) windowRow(w, n, y, 1.6, 1.3, plainWindow(WHITE, 2));
        downpipe(w, w.len - 0.4, 0.2, TOP, STEEL);
    }
    const back = s.near(474, -712).w;
    back.door(4, s.gnd(back, 4) + 0.08, 1.8, 2.2, { colour: new Color('#4d5254'), casing: DARK, glazed: 0, double: true, crown: false });
    for (const w of walls) w.done();
}, (s) => {
    const p = programme(s);
    const panel = (w: typeof p.front, a: number, y: number, out: number, wd: number, h: number): FolkanPanel => {
        const [x, yy, z] = w.at(a, y, out);
        return { x, y: yy, z, nx: w.n[0], nz: w.n[2], w: wd, h };
    };
    return folkanWall({
        board: panel(p.front, p.board, BOARD_Y, CASE_OUT, BOARD_W, BOARD_H),
        posters: [
            ...p.windows.map((x) => panel(p.front, x, WIN_Y, -0.04, POSTER_W, POSTER_H)),
            ...p.cinema.map((x) => panel(p.c, x, CASE_Y, CASE_OUT, CASE_W, CASE_H)),
        ],
    });
});
