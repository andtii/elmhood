// What stands in Two Guys: the street floor's tables, booths and counter, and the cellar's bar, tables,
// barrels and stage (PubFurniture: drawn, solid and the light they give from the same calls). The game
// tables are the game's own: pub.ts keeps their places empty. What is known and guessed: refs.md.
import { Color } from 'three';
import { LocalFrame, PubFurniture, frameBox, type PubParts } from '@elmhood/town-kit';
import { CEIL, CELLAR, CELLAR_CEIL, CELLAR_FLOOR, FLOOR, POOL, ROOM, SHUFFLE, STAGE } from './pub.ts';

const C = {
    oak: new Color('#a97c4c'), shell: new Color('#b5a893'), wine: new Color('#7d2f36'), rattan: new Color('#c59a62'), cream: new Color('#e6dcc6'),
    black: new Color('#2a2828'), drawer: new Color('#38332f'), red: new Color('#8f4a2c'), wood: new Color('#7b5231'), dark: new Color('#46311f'),
    cask: new Color('#80552f'), pale: new Color('#cda878'), grey: new Color('#8b8d90'), brass: new Color('#c79a45'), felt: new Color('#34302f'), lamp: new Color('#232224'),
};
/** Which way a piece's front looks. */
const TO = { street: 0, yard: Math.PI, south: -Math.PI / 2, north: Math.PI / 2 } as const;

const BAR = { u0: -17.9, u1: -17.3, v0: 14.4, v1: 20.4 };

export function furnish(up: PubParts, down: PubParts, f: LocalFrame) { for (const s of furnishing(up, down, f)) s(); }

/** The same a part at a time, so that none is a long task on a phone. */
export function furnishing(up: PubParts, down: PubParts, f: LocalFrame): (() => void)[] {
    const k = new PubFurniture(up, f, FLOOR), h = CEIL - FLOOR, c = new PubFurniture(down, f, CELLAR_FLOOR), low = CELLAR_CEIL - CELLAR_FLOOR;
    // (strong: the cellar's floor and walls are nearly black, and take little of it)
    const lamp: Lamp = (u, v, reach = 5.5, stays = false) => c.pendant(u, v, low, 1.75, { shade: C.lamp, reach, stays, light: [2.3, 1.8, 1.2] });
    return [() => streetTables(k, h), () => streetBar(k, h), () => cellarBar(c, lamp), () => cellarTables(c, lamp, down, f), () => cellarGames(c, lamp, down, f)];
}
type Lamp = (u: number, v: number, reach?: number, stays?: boolean) => void;

function streetTables(k: PubFurniture, ceil: number) {
    // the long table on the south side, shell chairs round it, baskets of rattan over it
    const u = -23.45;   // (room behind the chairs by the wall: one gets up that way)
    k.table(u, 19.4, 3.2, 0.85, C.oak, { turn: Math.PI / 2 });
    for (const v of [18.3, 19.0, 19.8, 20.5]) { k.chair(u - 0.7, v, TO.south, C.shell, { shell: true }); k.chair(u + 0.7, v, TO.north, C.shell, { shell: true }); }
    for (const v of [18.5, 20.3]) k.pendant(u, v, ceil, 1.75, { kind: 'basket', shade: C.rattan });
    // the benches along the north wall, with their tables
    for (const v of [17.1, 19.2, 21.3]) {
        k.booth(ROOM.u0 + 0.34, v, 1.9, TO.south, C.wine, { back: 1.2 });
        k.table(ROOM.u0 + 1.02, v, 0.65, 0.65, C.oak);   // (small: one gets up past it)
        k.pendant(ROOM.u0 + 1.0, v, ceil, 1.75, { kind: 'globe', shade: C.cream, reach: 4 });
    }
    // two small tables in the windows
    for (const t of [-29.1, -22.5]) { k.table(t, 23.35, 0.65, 0.65, C.oak); k.chair(t - 0.58, 23.35, TO.south, C.shell, { shell: true }); k.chair(t + 0.58, 23.35, TO.north, C.shell, { shell: true }); k.pendant(t, 23.3, ceil, 1.85, { kind: 'globe', shade: C.cream, reach: 3.5, stays: t < -25 }); }
}

function streetBar(k: PubFurniture, ceil: number) {
    // the counter at the far end, its shelves behind it
    k.counter(-28.4, -23.6, 14.6, 15.2, { top: C.oak, front: C.wine, panel: C.oak });
    k.taps(-26, 14.8, 4, TO.yard, [C.oak, C.black]);
    k.cabinet(-26, ROOM.v0 + 0.22, 4.4, 0.44, 0.92, C.oak);
    k.bottles(-26, ROOM.v0 + 0.02, 4.2, TO.street, { shelf: C.oak });
    for (let s = -27.9; s < -23.8; s += 0.95) k.stool(s, 15.65, C.wine, TO.yard);
    for (const s of [-27.6, -26, -24.4]) k.pendant(s, 14.9, ceil, 1.9, { kind: 'basket', shade: C.rattan, size: 0.8, reach: 4, stays: s < -27 });
}

function cellarBar(k: PubFurniture, lamp: Lamp) {
    // the bar: an L along the south wall, with a thick reddish top
    const B = BAR;
    k.counter(B.u0, B.u1, B.v0, B.v1, { top: C.red, front: C.black, panel: C.drawer, thick: 0.09 });
    k.counter(B.u1 + 0.12, CELLAR.u1, B.v1 - 0.6, B.v1, { top: C.red, front: C.black, panel: C.drawer, thick: 0.09 });
    k.taps(B.u1 - 0.2, 17.6, 6, TO.south, [C.wood, C.dark]);
    k.cabinet(CELLAR.u1 - 0.22, 16.9, 5.0, 0.44, 0.92, C.drawer, TO.north);
    k.bottles(CELLAR.u1 - 0.02, 16.9, 4.8, TO.north, { shelf: C.dark });
    for (let v = B.v0 + 0.4; v < B.v1; v += 0.85) k.stool(B.u0 - 0.45, v, C.dark, TO.south);
    for (const v of [15.2, 17.4, 19.6]) lamp((B.u0 + B.u1) / 2, v, 4.5, v > 19);
}

function cellarTables(k: PubFurniture, lamp: Lamp, p: PubParts, f: LocalFrame) {
    // tables in the middle, barrels to stand at
    for (const [u, v] of [[-23.6, 14.5], [-20.7, 14.5], [-23.6, 17.4], [-20.7, 17.4]] as const) {
        k.table(u, v, 1.25, 0.75, C.wood);
        for (const a of [-0.32, 0.32]) { k.chair(u + a, v - 0.62, TO.street, C.black); k.chair(u + a, v + 0.62, TO.yard, C.black); }
        lamp(u, v);
    }
    for (const [u, v] of [[-23.4, 20.4], [-20.6, 20.4], [-29.2, 19.6]] as const) { k.barrel(u, v, C.cask); lamp(u, v); }
    // the stage
    const S = STAGE, mid = (S.u0 + S.u1) / 2;
    k.cabinet(mid, (S.v0 + CELLAR.v1) / 2, S.u1 - S.u0, CELLAR.v1 - S.v0, S.h, C.pale);
    for (const u of [S.u0 + 0.35, S.u1 - 0.35]) { k.cabinet(u, 23.9, 0.5, 0.45, 1.15, C.black, 0, S.h); k.cabinet(u, 23.9, 0.4, 0.4, 0.3, C.felt, 0, S.h + 1.15); }
    p.lamps?.push({ at: f.P(mid, 23.2, CELLAR_FLOOR + 2.1), reach: 4, light: [1.0, 0.42, 0.34] });
    if (p.glow) frameBox(p.glow, f, S.u0, S.u1, S.v0 - 0.02, S.v0 - 0.005, CELLAR_FLOOR + 0.1, CELLAR_FLOOR + 0.14, new Color('#ff3b30'));
}

function cellarGames(k: PubFurniture, lamp: Lamp, p: PubParts, f: LocalFrame) {
    // by the games: cinema seats along the yard's wall, a high table behind the throwing line
    k.booth(-29.9, CELLAR.v0 + 0.36, 2.2, TO.street, C.grey, { back: 0.95 });
    k.table(-31.6, 19.5, 0.65, 0.65, C.wood, { h: 1.05 });
    for (const [v, to] of [[18.9, TO.street], [20.1, TO.yard]] as const) k.stool(-31.6, v, C.black, to);
    lamp(-31.6, 19.5); lamp(-36, 19.5, 4, true); lamp(-29.6, 14.6); lamp(-29.6, 22.6);
    // the light of the lamps the games hang over their tables
    for (const d of [-0.75, 0, 0.75]) p.lamps?.push({ at: f.P(POOL.u + d, POOL.v, CELLAR_FLOOR + 1.75), reach: 5, light: [1.15, 1.08, 0.82], stays: true });
    for (const d of [-1.4, 0, 1.4]) p.lamps?.push({ at: f.P(SHUFFLE.u + d, SHUFFLE.v, CELLAR_FLOOR + 1.75), reach: 4.8, light: [1.35, 1.15, 0.88], stays: true });
    // and one at the foot of the stairs
    lamp(-26.6, 14.6, 4.5, true);
}
