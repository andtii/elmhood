// Two Guys' rooms as drawn: the bare rooms (pub.ts), what stands in them (pub-things.ts) and hangs on
// their walls (pub-art.ts), in the light of their own lamps. Steps for hall/room.ts, a few ms each.
import { Color, type BufferGeometry } from 'three';
import { bakeOpenAndShut, frameBox, LocalFrame, MeshBuilder, shadeCorners, sheet, shutGlow, type RoomLamp } from '@elmhood/town-kit';
import { hangPictures, layBoards, paintBoards, type Hung } from '../../../../../apps/client/src/hall/pictures.ts';
import type { RoomOptions } from '../../../../../apps/client/src/hall/room.ts';
import { ART, pubArt, type ArtName } from './pub-art.ts';
import { furnishing } from './pub-things.ts';
import { BEAM, BEAMS, CELLAR, CELLAR_CEIL, CELLAR_FLOOR, CELLAR_ROOM, DART, DOOR_H, DOOR_W, DOWN_DOOR, FLOOR, FRONT, NOOK, POOL, RAILS, ROOM, ROOM_DOOR, SHUFFLE, SIGN_AT, SILL, STAGE, STAIRS, STREET_ROOM, VF, shell, woodFloor } from './pub.ts';

const C = {
    boards: new Color('#b8966e'), tiles: new Color('#8b8d8c'), wall: new Color('#e2d6bf'), ceil: new Color('#d8cfc0'),
    cFloor: new Color('#5b5653'), cJoint: new Color('#837a70'), cSkirt: new Color('#2b2523'), cWall: new Color('#4d4745'), cCeil: new Color('#b5a997'),
    step: new Color('#8a6a48'), rise: new Color('#4a3a2c'), steel: new Color('#24262a'), wine: new Color('#8e4146'),
    beam: new Color('#3b2a20'), ochre: new Color('#b98a3c'), white: new Color('#d9d5cb'), pale: new Color('#c9a67a'), hand: new Color('#8a5a34'),
};

export function roomSteps(f: LocalFrame): RoomOptions['steps'] {
    return (add) => {
        const up = new MeshBuilder(), well = new MeshBuilder(), down = new MeshBuilder(), glow = new MeshBuilder(), deep = new MeshBuilder(), lamps: RoomLamp[] = [], below: RoomLamp[] = [];
        let upper: BufferGeometry, lower: BufferGeometry;
        const ambient = [0.34, 0.31, 0.29] as const;
        // the cellar: for whoever is indoors or at the doors, not for those who walk past
        const [wx, , wz] = f.P((DOWN_DOOR + ROOM_DOOR) / 2, NOOK.v, 0), under = f.base + FLOOR - 0.2, into = f.N(0, -1, 0);
        const indoors = (p: { x: number; y: number; z: number }) => p.y < under || ((p.x - wx) * into[0] + (p.z - wz) * into[2] > -2.2 && Math.hypot(p.x - wx, p.z - wz) < 13);
        return [
            // (a mesh each: the street floor in its own lamps, the cellar and the stairs in both floors')
            () => shell(up, well, down, f, C),
            () => { rails(up, f); panels(up, down, f); },
            ...furnishing({ m: up, glow, lamps }, { m: down, glow: deep, lamps: below }, f),
            () => { upper = shadeCorners(up.geometry(), f, STREET_ROOM); },
            () => { lower = shadeCorners(down.geometry(), f, CELLAR_ROOM); },
            () => add('lit', bakeOpenAndShut(upper, lamps, ambient)),
            () => add('lit', bakeOpenAndShut(well.geometry(), [...lamps, ...below], ambient)),
            () => { const m = new MeshBuilder(); woodFloor(m, f, C.boards); add('floor', layBoards(bakeOpenAndShut(shadeCorners(m.geometry(), f, STREET_ROOM), lamps, ambient), f, 'v'), { picture: paintBoards() }); },
            () => { bakeOpenAndShut(lower, [...below, ...lamps], ambient); },
            () => add('lit', lower, { when: indoors }),
            () => add('glow', shutGlow(glow.geometry(), lamps)),
            () => add('glow', shutGlow(deep.geometry(), below), { when: indoors }),
            () => add('art', hangPictures(f, ART, pictures()), { picture: pubArt() }),
        ];
    };
}

/** Dark panes in the windows and doorways, while the rooms aren't drawn. */
export function lid(f: LocalFrame) {
    const m = new MeshBuilder(), k = new Color('#15171a'), N = NOOK, back = 0.08;
    const pane = (u0: number, v0: number, u1: number, v1: number, y0: number, y1: number) => m.quad(f.P(u0, v0, y0), f.P(u1, v1, y0), f.P(u1, v1, y1), f.P(u0, v0, y1), k);
    pane(FRONT.u0 + 0.4, VF - back, N.u0, VF - back, SILL, N.top); pane(N.u1, VF - back, FRONT.u1 - 0.4, VF - back, SILL, N.top);
    pane(N.u0 - back, VF - back, N.b0 - back, N.v - back, SILL, N.top); pane(N.b1 + back, N.v - back, N.u1 + back, VF - back, SILL, N.top);
    for (const d of [DOWN_DOOR, ROOM_DOOR]) pane(d - DOOR_W / 2, N.v - 0.11, d + DOOR_W / 2, N.v - 0.11, FLOOR, FLOOR + DOOR_H);
    return m.geometry();
}

/** Round the stairwell: posts, bars a child can't get through, and a handrail of wood; one down the stairs too. */
function rails(m: MeshBuilder, f: LocalFrame) {
    for (const [u0, u1, v0, v1] of RAILS) {
        const along = v1 - v0 > u1 - u0, a0 = along ? v0 : u0, a1 = along ? v1 : u1, mid = along ? (u0 + u1) / 2 : (v0 + v1) / 2;
        const bar = (a: number, w: number, y0: number, y1: number, c: Color, d = w) => along ? frameBox(m, f, mid - d, mid + d, a - w, a + w, y0, y1, c) : frameBox(m, f, a - w, a + w, mid - d, mid + d, y0, y1, c);
        bar((a0 + a1) / 2, (a1 - a0) / 2, FLOOR + 0.95, FLOOR + 1.0, C.hand, 0.035);
        bar((a0 + a1) / 2, (a1 - a0) / 2, FLOOR + 0.06, FLOOR + 0.09, C.steel, 0.015);
        const n = Math.max(1, Math.round((a1 - a0) / 1.35));
        for (let i = 0; i <= n; i++) bar(a0 + 0.03 + ((a1 - a0 - 0.06) * i) / n, 0.028, FLOOR, FLOOR + 0.95, C.steel);
        const bars = Math.round((a1 - a0) / 0.11);
        for (let i = 1; i < bars; i++) bar(a0 + ((a1 - a0) * i) / bars, 0.008, FLOOR + 0.09, FLOOR + 0.95, C.steel);
    }
    const S = STAIRS, u = S.u1 - 0.07, y = (v: number) => FLOOR - ((S.v1 - v) / (S.v1 - S.v0)) * (FLOOR - CELLAR_FLOOR) + 0.95;
    const p = (du: number, v: number, dy: number) => f.P(u + du, v, y(v) + dy);
    for (const [a, b, n] of [[[-0.025, 0.025], [0.025, 0.025], [0, 0, 1]], [[-0.025, -0.025], [-0.025, 0.025], [-1, 0, 0]], [[-0.025, -0.025], [0.025, -0.025], [0, 0, -1]]] as const)
        m.quad(p(a[0]!, S.v1, a[1]!), p(b[0]!, S.v1, b[1]!), p(b[0]!, S.v0, b[1]!), p(a[0]!, S.v0, a[1]!), C.hand, f.N(n[0]!, n[1]!, n[2]!));
}

/** The walls' lower half upstairs; below, the beams, the dart corner, the white wall by the shuffleboard and the stage's boards. */
function panels(up: MeshBuilder, down: MeshBuilder, f: LocalFrame) {
    const R = ROOM, D = CELLAR, low = FLOOR + 1.15, lift = 0.012;
    for (const [u, s] of [[R.u0, 1], [R.u1, -1]] as const) { sheet(up, f.P(u + s * lift, R.v0, FLOOR), f.N(0, R.v1 - R.v0, 0), f.N(0, 0, low - FLOOR), C.wine, f.N(s, 0, 0), 1.2); frameBox(up, f, Math.min(u, u + s * 0.04), Math.max(u, u + s * 0.04), R.v0, R.v1, low, low + 0.06, C.hand); }
    sheet(up, f.P(R.u0, R.v0 + lift, FLOOR), f.N(R.u1 - R.u0, 0, 0), f.N(0, 0, low - FLOOR), C.wine, f.N(0, 1, 0), 1.2);
    for (const u of BEAMS) frameBox(down, f, u - 0.08, u + 0.08, D.v0, D.v1, CELLAR_CEIL - BEAM, CELLAR_CEIL, C.beam);
    const onNorth = (v0: number, v1: number, y0: number, y1: number, c: Color) => sheet(down, f.P(D.u0 + lift, v0, y0), f.N(0, v1 - v0, 0), f.N(0, 0, y1 - y0), c, f.N(1, 0, 0), 1);
    onNorth(DART.v - 1.6, DART.v + 1.6, CELLAR_FLOOR, CELLAR_CEIL, C.ochre);
    onNorth(SHUFFLE.v - 1.2, D.v1, CELLAR_FLOOR, CELLAR_CEIL, C.white);
    // the board's backing: what a stray dart hits
    frameBox(down, f, D.u0 + 0.012, D.u0 + 0.04, DART.v - 0.62, DART.v + 0.62, CELLAR_FLOOR + 1.1, CELLAR_FLOOR + 2.3, C.beam);
    frameBox(down, f, D.u0 + 2.42, D.u0 + 2.47, DART.v - 0.45, DART.v + 0.45, CELLAR_FLOOR, CELLAR_FLOOR + 0.006, C.white);
    for (let u = STAGE.u0; u < STAGE.u1 - 0.1; u += 0.25) frameBox(down, f, u + 0.006, u + 0.244, D.v1 - 0.03, D.v1, CELLAR_FLOOR + STAGE.h, CELLAR_CEIL - BEAM, C.pale);
}

function pictures(): Hung<ArtName>[] {
    const R = ROOM, D = CELLAR, up = (y: number) => FLOOR + y, down = (y: number) => CELLAR_FLOOR + y, S = SIGN_AT;
    const hung: Hung<ArtName>[] = [
        { art: 'sign', u: S.u, v: VF + S.out, y: S.y, w: S.w, h: S.h, nu: 0, nv: 1 },
        // the street floor: the mark in red light over the long table, the kitchen's board, posters over the benches
        { art: 'neon', u: R.u1, v: 19.4, y: up(1.35), w: 1.1, h: 1.1, nu: -1, nv: 0 },
        { art: 'menu', u: -29.2, v: R.v0, y: up(1.3), w: 0.85, h: 1.13, nu: 0, nv: 1 },
        { art: 'duo', u: R.u0, v: 17.1, y: up(1.45), w: 0.6, h: 0.78, nu: 1, nv: 0 }, { art: 'ale', u: R.u0, v: 19.2, y: up(1.45), w: 0.6, h: 0.78, nu: 1, nv: 0 },
        { art: 'mark', u: R.u0, v: 21.3, y: up(1.45), w: 0.75, h: 0.75, nu: 1, nv: 0 },
        // the cellar: over the stage, the taps' board, by the pool table, over the shuffleboard
        { art: 'mark', u: (STAGE.u0 + STAGE.u1) / 2, v: D.v1 - 0.03, y: down(0.95), w: 1.15, h: 1.15, nu: 0, nv: -1 },
        { art: 'beer', u: D.u1, v: 21.6, y: down(1.0), w: 0.85, h: 1.13, nu: -1, nv: 0 },
        { art: 'eight', u: D.u0, v: POOL.v, y: down(1.15), w: 0.75, h: 0.98, nu: 1, nv: 0 },
        { art: 'garage', u: -22.2, v: D.v0, y: down(0.95), w: 2.6, h: 1.31, nu: 0, nv: 1 }, { art: 'garage', u: -18.9, v: D.v0, y: down(0.95), w: 2.6, h: 1.31, nu: 0, nv: 1 },
    ];
    for (const [i, art] of (['puck', 'arrow', 'duo', 'ale'] as const).entries()) hung.push({ art, u: SHUFFLE.u - 1.8 + i * 1.2, v: D.v1, y: down(1.25), w: 0.6, h: 0.78, nu: 0, nv: -1 });
    return hung;
}
