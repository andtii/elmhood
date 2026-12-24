// The local player on a swing: a seat (seats/) that moves. Forward pumps, back brakes; standing up brakes it first; a jump is a leap off it.
import { btn, told } from '../input/playing.ts';
import type { PlayerBody } from '../physics/playerBody.ts';
import { FOOT } from '../physics/playerBody.ts';
import { SWING } from '@elmhood/town-kit';
import type { Leave, NamedSeat, SeatRide } from '../seats/types.ts';
import { seatNote } from '../seats/state.ts';
import { hopAt } from '../trampoline/bounce.ts';
import { hung, type Place } from './places.ts';
import { creak, land, leap } from './sound.ts';
import { FEET, Swing, along, leapTo, type Hung, type P3 } from './swing.ts';

/** How long a leap takes (s), and what comes free ahead when there is no room as far out as it would go (m a step). */
const LEAP = 0.55, NEARER = 0.4;

export class SwingRide implements SeatRide {
    readonly sway = 0.75;
    readonly at: Hung; readonly swing = new Swing();
    private leaving = false;
    private hop: { a: P3; b: P3; t: number } | null = null;
    private ground: (x: number, z: number) => number | null;
    constructor(at: Hung, ground: (x: number, z: number) => number | null) { this.at = at; this.ground = ground; }

    tick(b: PlayerBody, ahead: number, leave: Leave, dt: number): '' | 'up' | 'off' {
        if (this.hop) {
            const h = this.hop, p = hopAt(h.a, h.b, h.t += dt, LEAP, 0.25);
            b.reset();
            b.moveTo(p.x, p.y + FOOT + 0.04, p.z, dt);
            if (h.t < LEAP) return '';
            land();
            b.place(h.b.x, h.b.y, h.b.z);
            return 'off';
        }
        const s = this.swing;
        if (leave === 'jump') {
            const to = this.landing(b);
            // (nowhere to land: stand up from it instead)
            if (to) { this.hop = { a: along(this.at, s.a, FEET), b: to, t: 0 }; leap(); return ''; }
        }
        if (leave) this.leaving = true;
        if (s.tick(dt, this.leaving ? -1 : ahead)) creak(Math.min(1, s.high));
        const p = along(this.at, s.a, FEET);
        b.reset();
        b.moveTo(p.x, p.y + FOOT + 0.02, p.z, dt);
        return this.leaving && s.slow ? 'up' : '';
    }

    /** Where a leap now comes down: as far out as it goes, or nearer where something is in the way. */
    private landing(b: PlayerBody): P3 | null {
        const { x, z, yaw } = this.at;
        for (let d = leapTo(this.swing.a, this.swing.v); d >= 0.6; d -= NEARER) {
            const px = x - Math.sin(yaw) * d, pz = z - Math.cos(yaw) * d, y = this.ground(px, pz);
            if (y != null && b.clearAt(px, y, pz)) return { x: px, y, z: pz };
        }
        return null;
    }
}

/** A swing as a seat, for who comes to it at (x, z): they sit down looking to the side they stand on. */
export function swingSeat(p: Place, y: number, x: number, z: number, ground: (x: number, z: number) => number | null): NamedSeat {
    const at = hung(p, y, Math.atan2(-(x - p.x), -(z - p.z)));
    return { key: p.key, x: p.x, z: p.z, y, h: SWING.seat, yaw: at.yaw, ride: () => { seatNote(told({ touch: 'Spaken framåt: högre · bakåt: bromsa · Hoppa: av i farten', keys: 'W högre · S bromsa · Mellanslag: hoppa av i farten', pad: `Vänster spak framåt: högre · bakåt: bromsa · ${btn('A')}: hoppa av i farten` }), 6000); return new SwingRide(at, ground); } };
}
