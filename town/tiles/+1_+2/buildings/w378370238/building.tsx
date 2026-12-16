// Folkets Hus, Skolgatan 18: the people's house of red-brown brick with the cinema, Folkan Bio. The
// entrance on Skolgatan is a glazed front up a few steps, a band of white-framed windows and red
// panels above it, tall windows at the south corner; the cinema hall behind is blind. See refs.md.
import { Color } from 'three';
import { canopy, downpipe, flatRoof, frameBox, glassFront, plainWindow, stoop, windowRow, type TileWall } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const BRICK = new Color('#8a4d39'), WHITE = new Color('#e7e4dc'), DARK = new Color('#37302d'), RED = new Color('#8c2b27'), STONE = new Color('#8a8782'), ROOF = new Color('#4b4d4f'), STEEL = new Color('#9da1a2');
const FL = 0.35, TOP = 6.5;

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
    // film posters by it
    for (const [i, bg] of ['#32465c', '#7a3b2e', '#3f5740'].entries()) c.w.block(ca - 3.4 - i * 1.2, ca - 2.5 - i * 1.2, 0.3, 1.6, 0, 0.05, new Color(bg));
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
});
