// The long brick block on Torggatan's corner, with its four salons on the street. See refs.md.
import { type CladWall, balcony, flatRoof, frameBox, glaze } from '@elmhood/town-kit';
import { type House, STONE, col, detail, flatWindow, seedAt, shopDoor, shopWindows, spread } from '../../kit.tsx';

const BRICK = col('#8f5242'), WHITE = col('#e4e2dc'), SILL = col('#b9b3a8'), DARK = col('#33383c'), BAND = col('#4a3430'), ROOF = col('#4b4c4e'), DOOR = col('#4a3a30');
const FLOORS = [0.45, 3.35, 6.25], TOP = 9.5, FASCIA = 2.55;

type Shop = { x: number; z: number; text: string; bg: string; fg: string; wide: number };
const SHOPS: Shop[] = [
    { x: 107.59, z: -16.41, text: 'Salong Torggatan', bg: '#f0ebe0', fg: '#5b2f2a', wide: 3.6 },
    { x: 100.3, z: -17.82, text: 'Jenny Nails', bg: '#2c2a2d', fg: '#e7a6b8', wide: 3.4 },
    { x: 91.2, z: -19.58, text: 'Wickma', bg: '#2f4a42', fg: '#f0ead8', wide: 3.4 },
    { x: 84.8, z: -17.13, text: 'Cocos cut & color', bg: '#1f2022', fg: '#e9d7a6', wide: 3.6 },
];

export default detail('Torggatan, the brick block', (h) => {
    const at = SHOPS.map((s) => ({ ...s, ...h.near(s.x, s.z) }));
    for (const w of h.walls) {
        w.plain(0, w.len, h.low, 0.1, STONE);
        w.brick(0, w.len, 0.1, TOP, BRICK);
        w.block(0, w.len, TOP - 0.12, TOP + 0.3, 0, 0.08, WHITE);
        if (w.len < 5) continue;
        const shops = at.filter((s) => s.w === w);
        flats(h, w, shops, w.len > 50);
        for (const s of shops) shop(h, w, s, s.a);
    }
    flatRoof(h.m, h.f, h.ring, TOP, 0.05, 0.3, ROOF, WHITE, WHITE);
    for (const u of [-28, -10, 8, 26]) frameBox(h.m, h.f, u - 1.4, u + 1.4, 4.6, 7.4, TOP, TOP + 1.3, DARK);
    for (const u of [-33, -20, -2, 16, 33]) frameBox(h.m, h.f, u - 0.3, u + 0.3, 9, 9.6, TOP, TOP + 0.9, SILL);
});

/** Windows on three floors, balconies on every third column of a long wall, stair doors to the yard. */
function flats(h: House, w: CladWall, shops: { a: number; wide: number }[], long: boolean) {
    const yard = long && w.len < 65, stairs = yard ? [9, 29, 49] : [];
    const cols = spread(0.8, w.len - 0.8, 3.1);
    cols.forEach((a, i) => {
        if (stairs.some((d) => Math.abs(d - a) < 1.5)) return;
        const out = long && i % 3 === 1;
        FLOORS.forEach((y, k) => {
            if (k === 0 && shops.some((s) => Math.abs(s.a - a) < s.wide / 2 + 1)) return;
            if (out && k > 0) {
                glaze(w, a, y + 0.1, 1.9, 2.1, { frame: WHITE, reveal: SILL, cols: 2, depth: 0.1, seed: seedAt(w, a, y) });
                balcony(w, a, 2.9, y, { slab: SILL, rail: DARK, depth: 1.4, railH: 1 });
            } else flatWindow(w, a, y + 0.85, i % 2 ? 1.2 : 1.7, 1.35, { frame: WHITE, stone: SILL, cols: 2 });
        });
    });
    for (const d of stairs) {
        const g = h.gnd(w, d, 0.8) + 0.12;
        w.door(d, g, 1.3, 2.15, { colour: DOOR, casing: WHITE, casingW: 0.08, glazed: 0.6, crown: false, fanlight: 0.3 });
        w.block(d - 1, d + 1, g - 0.8, g, -0.1, 1, STONE);
        w.block(d - 1.2, d + 1.2, g + 2.6, g + 2.74, 0, 1.1, DARK);
        for (const y of [3.6, 6.5]) glaze(w, d, y, 1, 1.5, { frame: WHITE, reveal: SILL, depth: 0.08, seed: seedAt(w, d, y) });
    }
}

/** A salon: a dark front with a door in the middle, a window on each side and its sign over them. */
function shop(h: House, w: CladWall, s: Shop, a: number) {
    const g = h.gnd(w, a, 0.8), top = Math.max(FASCIA - 0.4, g + 2.6), a0 = a - s.wide / 2 - 0.5, a1 = a + s.wide / 2 + 0.5;
    for (const e of [a0, a1 - 0.22]) w.block(e, e + 0.22, h.low, top + 0.75, 0, 0.1, BAND);
    w.block(a0, a1, top + 0.05, top + 0.75, 0, 0.12, BAND);
    shopWindows(h, w, a0 + 0.25, a1 - 0.25, top, WHITE, { bay: 2.1, doors: [a] });
    shopDoor(h, w, a, top, DARK);
    h.signs.on(w, a, top + 0.15, s.wide, 0.5, 0.15, { text: s.text, bg: s.bg, fg: s.fg });
}
