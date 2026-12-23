// The local player on a seesaw, a spring horse or a slide: seats that move (seats/). The first two go by themselves (toys.ts) until one stands
// up; a slide takes one up its ladder and down.
import type { PlayerBody } from '../physics/playerBody.ts';
import { FOOT } from '../physics/playerBody.ts';
import { serverNow } from '../net/clock.ts';
import { SIT_TOP, type Leave, type NamedSeat, type SeatRide } from '../seats/types.ts';
import { HORSE_SEAT, SEESAW } from '@elmhood/town-kit';
import { creak, land, whoosh } from './sound.ts';
import { Going, SLIDE_END, Slide, sitsOn, type Toy, type ToySeat } from './toys.ts';

/** Those that go now, by their names; ticked where they are drawn (Toys.tsx). */
export const goings = new Map<string, Going>();
export const goingOf = (t: Toy): Going => goings.get(t.id) ?? goings.set(t.id, new Going(t)).get(t.id)!;

class RockRide implements SeatRide {
    readonly sway = 0.5;
    private was = 0; private way = 0;
    private readonly toy: Toy; private readonly seat: ToySeat; private readonly y: number;
    constructor(toy: Toy, seat: ToySeat, y: number) { this.toy = toy; this.seat = seat; this.y = y; }
    tick(b: PlayerBody, _ahead: number, leave: Leave, dt: number) {
        if (leave) return 'up' as const;
        const tilt = goingOf(this.toy).tilt(serverNow()), p = sitsOn(this.toy, this.seat, this.y, tilt), way = Math.sign(tilt - this.was);
        if (way && this.way && way !== this.way) creak(this.toy.kind === 'horse' ? 0.2 : 0.45);
        this.was = tilt; this.way = way || this.way;
        b.reset();
        b.moveTo(p.x, p.y + FOOT + 0.02, p.z, dt);
        return '' as const;
    }
}

class SlideRide implements SeatRide {
    readonly quiet = true;
    anim: string | undefined = 'walk';
    private readonly slide: Slide; private readonly ground: (x: number, z: number) => number | null;
    constructor(toy: Toy, y: number, ground: (x: number, z: number) => number | null) { this.slide = new Slide(toy, y); this.ground = ground; }
    tick(b: PlayerBody, _ahead: number, _leave: Leave, dt: number) {
        const s = this.slide, slid = s.slides, p = s.tick(dt), { x, z, angle } = s.toy;
        this.anim = s.climbs ? 'walk' : undefined;
        if (s.slides && !slid) whoosh();
        b.reset();
        if (!s.done) { b.moveTo(p.x, p.y + FOOT + 0.02, p.z, dt); return '' as const; }
        const ex = x + Math.cos(angle) * SLIDE_END, ez = z + Math.sin(angle) * SLIDE_END;
        land();
        b.place(ex, this.ground(ex, ez) ?? s.y, ez);
        return 'off' as const;
    }
}

/** A toy's places as seats, over ground at `y`. */
export function toySeats(t: Toy, y: number, ground: (x: number, z: number) => number | null): NamedSeat[] {
    return t.seats.map((s) => {
        const x = t.x + s.u * Math.cos(t.angle), z = t.z + s.u * Math.sin(t.angle);
        if (t.kind === 'slide') return { key: s.key, x, z, y, h: SIT_TOP, yaw: s.yaw, says: 'Åk rutschkana', ride: () => new SlideRide(t, y, ground) };
        return { key: s.key, x, z, y, h: t.kind === 'horse' ? HORSE_SEAT : SEESAW.middle + SEESAW.seat, yaw: s.yaw, ride: () => new RockRide(t, s, y) };
    });
}
