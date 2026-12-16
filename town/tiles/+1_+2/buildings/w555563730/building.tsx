// Amigos Pizzeria, Skolgatan: a low grey block under a flat roof. The west wing has the black
// entrance door between two windows; in the notch north of it the wall is red and glazed, behind a
// terrace with red wind screens. See refs.md.
import { Color } from 'three';
import { badge, canopy, flatRoof, frameBox, glassFront, plainWindow, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const GREY = new Color('#b9bab8'), TRIM = new Color('#8f9291'), PLINTH = new Color('#7d7e7c'), RED = new Color('#a3262a'), BLACK = new Color('#1d1d1f'), WHITE = new Color('#e9e8e4');
const TOP = 3.9;

export default detail('Amigos Pizzeria', (s) => {
    const { m, f, walls, ring } = s;
    const notch = s.near(358.4, -543.5).w, door = s.near(352.73, -537.11), step = s.near(356, -539.5).w;
    const north = s.near(370, -546.7).w;
    for (const w of walls) {
        const c = w === notch ? RED : GREY;
        w.plain(0, w.len, 0.1, TOP, c);
        w.plain(0, w.len, s.low, 0.1, PLINTH);
        w.block(0, w.len, TOP - 0.14, TOP + 0.06, 0, 0.05, TRIM);
    }
    flatRoof(m, f, ring, TOP - 0.2, -0.04, 0.2, new Color('#57595b'), GREY, GREY);
    // the entrance on the street: a black door with a round emblem, a window on each side
    const { w: front, a } = door;
    front.door(a, 0.06, 1.15, 2.15, { colour: BLACK, casing: BLACK, glazed: 0, crown: false, casingW: 0.06 });
    for (const x of [a - 1.75, a + 1.75]) if (x > 0.7 && x < front.len - 0.7) front.window(x, 1.0, 1.1, 1.15, plainWindow(WHITE, 1, { seed: 0.9 }));
    s.marks.add([front.at(a - 0.28, 1.35, -0.06), front.at(a + 0.28, 1.35, -0.06)], 0.56, badge('A', 'AMIGOS', '#e8e2d2'));
    s.signs.add(front.at(a - 1.9, 2.75, 0.03), front.at(a + 1.9, 2.75, 0.03), 0.62, { fg: '#a3262a', weight: '800', text: 'AMIGOS PIZZERIA' });
    // the terrace side: glass doors in the red wall, a red canopy over them
    const gy = s.gnd(notch, notch.len / 2, 1.5);
    const deck = Math.max(gy, -0.5) + 0.06;
    glassFront(notch, 1.0, notch.len - 1.0, deck + 0.05, 2.35, WHITE, 1.1);
    canopy(m, notch, 0.1, notch.len - 0.1, 2.55, 1.3, RED, new Color('#7d1c20'));
    windowRow(step, 2, 1.0, 1.1, 1.2, plainWindow(WHITE, 2));
    // along the north side: the glazed dining room, a white door, small windows
    glassFront(north, north.len - 6.2, north.len - 0.8, 0.2, 2.5, WHITE, 1.1);
    north.door(6.0, -0.55, 1.0, 2.1, { colour: WHITE, casing: WHITE, glazed: 0.4, crown: false });
    windowRow(north, 3, 1.5, 1.0, 0.8, plainWindow(WHITE, 1), 7.5, 13.5);
    const back = s.near(375, -536).w;
    back.door(back.len * 0.7, s.gnd(back, back.len * 0.7) + 0.1, 1.0, 2.1, { colour: new Color('#6b6e70'), casing: TRIM, glazed: 0, crown: false });
    windowRow(back, 3, 1.6, 0.9, 0.7, plainWindow(WHITE, 1), 0, back.len * 0.6);
    windowRow(s.near(358, -533).w, 4, 1.0, 1.2, 1.2, plainWindow(WHITE, 2));
    // the terrace: a deck in the notch, red wind screens on two sides with the way in at the corner
    const [u0, v0] = step.uv(step.len, 0), [u1, v1] = notch.uv(0.3, 0);
    const ua = Math.min(u0, u1), ub = Math.max(u0, u1), va = Math.min(v0, v1), vb = Math.max(v0, v1);
    frameBox(m, f, ua, ub, va, vb, gy - 0.4, deck, new Color('#8a7660'));
    const screen = (a0: number, a1: number, b0: number, b1: number) => {
        frameBox(m, f, a0, a1, b0, b1, deck, deck + 0.95, RED);
        frameBox(m, f, a0, a1, b0, b1, deck + 0.95, deck + 1.0, WHITE);
    };
    screen(ua, ua + 0.05, va + 1.6, vb);
    screen(ua + 0.1, ub, va, va + 0.05);
    // the ventilation from the kitchen
    frameBox(m, f, 4, 5.4, -1, 0.4, TOP - 0.2, TOP + 0.9, new Color('#9da0a0'));
    frameBox(m, f, 6.6, 7.1, -0.6, -0.1, TOP - 0.2, TOP + 1.3, new Color('#8c8f90'));
    for (const w of walls) w.done();
});
