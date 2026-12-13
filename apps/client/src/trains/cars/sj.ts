// SJ's trains with a loco in front, InterCity and the night trains: an Rc6 and black, ribbed coaches
// from the 1980s. What they are made from and what is guessed: refs.md. The ribs, the loco's windows
// and the white round the doors are the shader's: `sjBlack` in material.ts. These trains pass
// Älmhult without stopping, so their doors are painted and never open.
import { CarBuilder, MARK, NUMBER, PAINT, RIBS, SIGN, SJBLACK, TAIL, surface } from './build.ts';
import { ROW, aspect, uvOf, type Mark } from './atlas.ts';
import { buffers, mark, type Section } from './loco.ts';
import { HEADEND, HEAD_, NUMBER_UV, ROOM, rc } from './rc.ts';
import { DARK, UNDER, bogie, endWall, hull, onSide, type Win } from './shapes.ts';
import type { CarModel } from './car.ts';

const BLACK = '#303136';
const paint = surface(BLACK, PAINT, SJBLACK), plain = surface(BLACK), iron = surface('#26282c'), grating = surface('#4a4d52', RIBS);
const tail = surface('#8a1a16', TAIL), green = surface('#1a9a55');

// ---- the loco -----------------------------------------------------------------------------------
const rc6 = () => rc({
    body: paint, sill: paint, roof: paint, strip: paint, plain, mirror: DARK,
    side(b, s) {
        // (clear of the driver's door)
        for (const x of [-6.2, 6.2]) mark(b, HEAD_, s, 'sj', x + (s * x > 0 ? s * 0.3 : 0), 2.1, 0.36, paint);
        mark(b, ROOM, s, 'wings', 0, 2.88, 0.56, paint);
        mark(b, ROOM, s, 'asea', s * -3.9, 1.3, 0.16, paint);
        mark(b, ROOM, s, 'rcId', s * -1.35, 1.3, 0.14, paint);
        onSide(b, ROOM, s, s * -0.45 - 0.27, s * -0.45 + 0.27, 1.27, 1.47, 0.012, { ...paint, kind: NUMBER }, NUMBER_UV);
    },
    front(b, e) {
        const w = 0.42 * aspect('sj') / 2;
        HEADEND.wrap(b, e, e * w, -e * w, 2.1, 2.52, uvOf('sj'), { ...paint, kind: MARK }, 4);
    },
});

// ---- the coaches --------------------------------------------------------------------------------
const COACH = 26.4, PIVOT = 9.25, BODY = 12.62, END = 12.95, DOOR = 12.0;
const SIDE: Section = [[1.54, 1.05], [1.54, 3.34], [1.49, 3.52], [1.3, 3.82], [0.95, 4.09], [0.5, 4.27], [0, 4.33]];
const END_SIDE = SIDE.map(([z, y]) => [z * 0.86, y > 3.5 ? 3.5 + (y - 3.5) * 0.93 : y]) as Section;

type Kind = { wins: Win[]; /** what the shader takes it for (b.nose) */ look: number; doors: number[]; word?: Mark };
const row = (n: number, from: number, pitch: number, w: number, lo: number, hi: number): Win[] => Array.from({ length: n }, (_, i) => ({ x: from - i * pitch, w, lo, hi }));
/** 2nd class with an open saloon: 11 windows a side. */
const SEATS: Kind = { wins: row(11, 9.25, 1.85, 1.24, 2.1, 2.97), look: 0, doors: [1, -1] };
/** The coach with the lift for wheelchairs: its wide door where the first windows were. */
const LIFT: Kind = { wins: [...row(1, 6.9, 1, 1.24, 2.1, 2.97), ...row(2, 5.45, 0.95, 0.5, 2.1, 2.97), ...row(7, 3.2, 1.85, 1.24, 2.1, 2.97)], look: -3, doors: [1, -1] };
/** Compartments with beds: narrow windows in a smooth band, a door at one end. */
const SLEEPER: Kind = { wins: [...row(1, 10.1, 1, 0.7, 2.15, 2.97), ...row(12, 8.3, 1.52, 0.8, 2.15, 2.97)], look: -1, doors: [1], word: 'sovvagn' };
/** Couchettes: a wide window for each compartment, two small ones at the end without a door. */
const COUCHETTE: Kind = { wins: [...row(10, 9.0, 1.85, 1.1, 2.1, 2.92), ...row(2, -10.1, 1.55, 0.62, 2.1, 2.92)], look: -2, doors: [1], word: 'liggvagn' };

function coach(k: Kind): CarModel {
    const b = new CarBuilder(), L = COACH / 2;
    b.nose = k.look;
    const wins = [...k.wins, ...k.doors.map((e): Win => ({ x: e * DOOR, w: 0.56, lo: k.wins[0]!.lo, hi: k.wins[0]!.hi }))];
    hull(b, { x0: -BODY, x1: BODY, section: SIDE, doors: [], wins, cuts: [], paint: () => paint, far: { door: () => plain, rows: [1.3, 3.34, 3.82, 4.09] } });
    b.into = 'both';
    for (const e of [1, -1]) {
        // narrower towards the end, where the gangway is
        for (const s of [1, -1]) for (let i = 0; i + 1 < SIDE.length; i++) {
            const [za, ya] = SIDE[i]!, [zb, yb] = SIDE[i + 1]!, [wa, va] = END_SIDE[i]!, [wb, vb] = END_SIDE[i + 1]!;
            b.quad([e * BODY, ya, s * za], [e * END, va, s * wa], [e * END, vb, s * wb], [e * BODY, yb, s * zb], plain, [e * 0.4, (za - zb) * 2, s * (yb - ya + 0.05)]);
        }
        endWall(b, e * END, e as 1 | -1, END_SIDE, plain);
        b.box(Math.min(e * END, e * L), Math.max(e * END, e * L), 1.2, 3.42, -0.72, 0.72, surface('#26272b', RIBS), e > 0 ? 'r' : 'f');
        // the door's foot, with its steps inside, reaches below the side
        for (const s of [1, -1]) {
            b.quad([e * 11.42, 0.6, s * 1.54], [e * BODY, 0.6, s * 1.54], [e * BODY, 1.05, s * 1.54], [e * 11.42, 1.05, s * 1.54], paint, [0, 0, s]);
            for (const [x, o] of [[11.42, -1], [BODY, 1]] as const) b.quad([e * x, 0.6, s * 1.54], [e * x, 0.6, s * 0.9], [e * x, 1.05, s * 0.9], [e * x, 1.05, s * 1.54], plain, [e * o, 0, 0]);
        }
        buffers(b, e * END, e * L);
        b.into = 'near';
        for (const z of [-1, 1]) b.cylinder('x', e * (END + 0.02), 2.25, z * 1.12, 0.07, 0.03, 10, iron, tail);
        // the fan's grating under the eaves, and a hood on the roof
        for (const s of [1, -1]) onSide(b, SIDE, s, Math.min(e * 12.3, e * 12.6), Math.max(e * 12.3, e * 12.6), 3.24, 3.42, 0.01, grating);
        b.into = 'both';
        b.box(Math.min(e * 10.2, e * 11.5), Math.max(e * 10.2, e * 11.5), 4.22, 4.44, -0.5, 0.5, iron, 'b');
    }
    bogie(b, PIVOT, false); bogie(b, -PIVOT, true);
    // under the floor
    b.into = 'both';
    for (const [x0, x1, y, z0, z1] of [[2.6, 4.2, 0.42, 0.5, 1.36], [-3.6, -1.2, 0.5, -1.3, 1.3], [0, 1.4, 0.55, -1.36, -0.4]] as const) b.box(x0, x1, y, 1.05, z0, z1, UNDER, 't');

    b.into = 'near';
    for (const s of [1, -1]) {
        for (const e of k.doors) {
            mark(b, SIDE, s, 'sj', e * DOOR, 1.5, 0.4, paint);
            // where the train goes, on the green sheet in the door's window
            onSide(b, SIDE, s, e * DOOR - 0.24, e * DOOR + 0.24, 2.18, 2.37, 0.012, green);
            onSide(b, SIDE, s, e * DOOR - 0.23, e * DOOR + 0.23, 2.23, 2.32, 0.016, surface('#1a9a55', SIGN, SJBLACK), [ROW.sign[0], 0, ROW.sign[1], 1]);
        }
        mark(b, SIDE, s, 'wings', s * -0.92, 1.5, 0.5, paint);
        mark(b, SIDE, s, 'coachId', s * 9.4, 1.12, 0.13, paint);
        if (k.word) mark(b, SIDE, s, k.word, k.doors.length > 1 ? s * 9.6 : 9.8, 1.5, 0.27, paint);
        else mark(b, SIDE, s, 'class2', k === LIFT ? 10.5 : s * 10.5, 2.2, 0.62, paint);
    }
    return { geo: b.geometry(), len: COACH, front: PIVOT, rear: -PIVOT, cab: false, doors: [], width: 1.54, box: { x0: -L, x1: L, y0: 0.2, y1: 4.35 } };
}

export const sj = { rc6, seats: () => coach(SEATS), lift: () => coach(LIFT), sleeper: () => coach(SLEEPER), couchette: () => coach(COUCHETTE) };
