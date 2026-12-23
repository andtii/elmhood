// The playgrounds' seesaws, spring horses and slides: which there are, by the names of their seats in the server's seat table; how the first
// two go by themselves while somebody is on them, by the clock everybody has, so all see the same though nothing is sent of it; and where
// who sits there is. Pure, tested.
import { HORSE_SEAT, SEESAW, SLIDE, seesawRest } from '@elmhood/town-kit';
import { SIT_TOP } from '../seats/types.ts';
import { allPlay } from '../world/playgrounds.ts';

type Kind = 'seesaw' | 'horse' | 'slide';
/** `u`: so far from its middle along it the seat is (a slide's: the foot of its ladder), and the way who sits there looks (as `me.yaw`). */
export type ToySeat = { key: string; u: number; yaw: number };
export type Toy = { kind: Kind; id: string; x: number; z: number; angle: number; /** how a seesaw lies with nobody on it (radians) */ rest: number; seats: ToySeat[] };

/** The yaw of who looks along u, or (`way` -1) the other way. */
const looks = (angle: number, way = 1) => Math.atan2(-Math.cos(angle) * way, -Math.sin(angle) * way);
const FROM: Record<string, Kind> = { seesaw: 'seesaw', springer: 'horse', tower: 'slide' };
const count: Record<Kind, number> = { seesaw: 0, horse: 0, slide: 0 };

export const TOYS: readonly Toy[] = allPlay.flatMap(([k, x, z, angle]): Toy[] => {
    const kind = FROM[k];
    if (!kind) return [];
    const id = `${kind}-${count[kind]++}`, key = `room/${id}`;
    const seats = kind === 'seesaw' ? [{ key: `${key}/0`, u: -SEESAW.out, yaw: looks(angle) }, { key: `${key}/1`, u: SEESAW.out, yaw: looks(angle, -1) }] : [{ key: `${key}/0`, u: kind === 'slide' ? SLIDE.ladder : 0, yaw: looks(angle) }];
    return [{ kind, id, x, z, angle, rest: kind === 'seesaw' ? Math.atan(seesawRest(x, z)) : 0, seats }];
});
const byKey = new Map(TOYS.flatMap((t) => t.seats.map((s) => [s.key, { toy: t, seat: s }] as const)));
export const toyOf = (key: string | undefined) => (key ? byKey.get(key) : undefined);

/** The seats the children who play there are on now (playing/Children.tsx). */
export const played = new Set<string>();

/** How long a time to and fro takes (s), and how far it goes (radians): a seesaw's with one on it and with two, a horse's. */
const TIMES = { seesaw: 3, horse: 1.1, slide: 1 } as const, FAR = { seesaw: [0, 0.1, 0.24], horse: [0, 0.17, 0.17], slide: [0, 0, 0] } as const;

/** One of them as it goes. */
export class Going {
    private far = 0; private up = 0;
    readonly toy: Toy;
    constructor(toy: Toy) { this.toy = toy; }

    /** `on`: how many are on it now. */
    tick(dt: number, on: number) {
        const k = Math.min(1, dt * 1.8), to = FAR[this.toy.kind][Math.min(2, on)]!;
        this.far += (to - this.far) * k;
        this.up += ((on ? 1 : 0) - this.up) * k;
        if (!on && this.far < 0.002 && this.up < 0.01) this.far = this.up = 0;
    }
    get moves() { return this.up > 0; }

    /** How far it is tilted at `now` (the shared clock, ms): a seesaw's u end up, a horse nose down. */
    tilt(now: number): number { return this.toy.rest * (1 - this.up) + this.far * Math.sin(((now / 1000 / TIMES[this.toy.kind]) % 1) * Math.PI * 2); }
}

/** Where the feet of who sits on it are, and how far back they lean (radians, under 0: ahead). */
export type Sits = { x: number; y: number; z: number; lean: number };
const at = (t: Toy, u: number) => [t.x + u * Math.cos(t.angle), t.z + u * Math.sin(t.angle)] as const;

/** So high over the ground a horse's spring bends (m). */
export const BEND = 0.1;
export function sitsOn(t: Toy, s: ToySeat, y: number, tilt: number): Sits {
    const c = Math.cos(tilt), n = Math.sin(tilt);
    if (t.kind === 'horse') { const up = HORSE_SEAT - SIT_TOP - BEND, [x, z] = at(t, n * up); return { x, y: y + BEND + c * up, z, lean: -tilt }; }
    const up = SEESAW.seat - SIT_TOP, [x, z] = at(t, s.u * c - n * up);
    return { x, y: y + SEESAW.middle + s.u * n + c * up, z, lean: s.u > 0 ? -tilt : tilt };
}

const { way, deck, middle, ladder } = SLIDE;
/** How steep the slide is at `u`, down to its foot (radians), and how high its surface is there (m). */
export function slideAt(u: number): { y: number; down: number } {
    let i = 0;
    while (i < way.length - 2 && u > way[i + 1]![0]) i++;
    const [u0, y0] = way[i]!, [u1, y1] = way[i + 1]!, k = Math.max(0, Math.min(1, (u - u0) / (u1 - u0)));
    return { y: y0 + (y1 - y0) * k, down: Math.atan2(y0 - y1, u1 - u0) };
}
/** Where one comes off it, beyond its foot. */
export const SLIDE_END = way[way.length - 1]![0] + 0.55;

/** Somebody's way up a slide's ladder and down it, by itself. */
export class Slide {
    private t = 0; private u: number = way[0]![0]; private v = 0; private lean = 0;
    readonly toy: Toy; readonly y: number;
    constructor(toy: Toy, y: number) { this.toy = toy; this.y = y; }

    get climbs() { return this.t < CLIMB; }
    get slides() { return this.t >= CLIMB + LOOK; }
    /** Down at its foot. */
    get done() { return this.u >= way[way.length - 1]![0]; }

    tick(dt: number): Sits {
        this.t += dt;
        const put = (u: number, up: number, lean = 0): Sits => { const [x, z] = at(this.toy, u); return { x, y: this.y + up, z, lean }; };
        if (this.climbs) {
            // up the ladder, then in under the roof
            const k = this.t / CLIMB, edge = middle - 0.65;
            return k < 0.75 ? put(ladder + (edge - ladder) * (k / 0.75), deck * (k / 0.75)) : put(edge + (middle + 0.2 - edge) * ((k - 0.75) / 0.25), deck);
        }
        if (this.slides) {
            const { down } = slideAt(this.u);
            this.v = Math.max(0.7, this.v + 9.81 * (Math.sin(down) - 0.16 * Math.cos(down)) * dt);
            this.u = Math.min(way[way.length - 1]![0], this.u + this.v * Math.cos(down) * dt);
        }
        const s = slideAt(this.u);
        this.lean += ((this.slides ? -s.down * LEAN : 0) - this.lean) * Math.min(1, dt * 9);
        return put(this.u + Math.sin(this.lean) * SIT_TOP, s.y - Math.cos(this.lean) * SIT_TOP, this.lean);
    }
}
/** The climb, and a look down before one goes (s). */
const CLIMB = 1.5, LOOK = 0.45;
/** How much of the slide's slope one leans with: the rest one leans back. */
const LEAN = 0.5;

/** How somebody seen at (x, z) on a slide leans. */
export function slideLean(t: Toy, x: number, z: number): number {
    const u = (x - t.x) * Math.cos(t.angle) + (z - t.z) * Math.sin(t.angle);
    return u < way[0]![0] - 0.05 ? 0 : -slideAt(u + 0.1).down * LEAN;
}
