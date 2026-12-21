// The view behind a throw. Keep the last heading through a bounce or a chain hit
// so the camera never spins round to follow a disc rattling in the basket.
import { Vector3 } from 'three';
import { follow } from '../rideview/orbit.ts';
import { flightEnded, type Disc } from './flight.ts';

type Shot = Pick<Disc, 'x' | 'y' | 'z' | 'vx' | 'vz' | 'phase'>;
const HOLD = 1.4;

export class DiscChase {
    readonly target = new Vector3();
    readonly offset = new Vector3();
    yaw = 0;
    pitch = 0;
    private shot: Shot | null = null;
    get inBasket() { return this.shot?.phase === 'basket' || this.shot?.phase === 'chains'; }
    private left = 0;
    private back = 0;
    private height = 0;

    /** Keep the final coordinates after the server acknowledges the landing.
     *  Stepping away or aiming again ends the landing view immediately. */
    update(d: Shot | null, dt: number, aiming: boolean, walking: boolean) {
        const shot = d ?? this.shot;
        if (!shot || aiming || (!d && !flightEnded(shot.phase))) {
            this.shot = null;
            return false;
        }
        const done = flightEnded(shot.phase);
        if (shot !== this.shot) {
            if (done) return false;
            this.shot = shot;
            this.left = HOLD;
            this.yaw = Math.atan2(-shot.vx, -shot.vz);
            this.height = shot.y + 0.55;
            this.back = 0.45;
            this.pitch = 0;
        }
        if (done) this.left -= dt;
        if (done && (walking || this.left <= 0)) {
            this.shot = null;
            return false;
        }

        const speed = Math.hypot(shot.vx, shot.vz);
        if (!done && speed > 2 && (shot.phase === 'air' || shot.phase === 'roll'))
            follow(this, Math.atan2(-shot.vx, -shot.vz), dt);

        // Open up on a drive, then rise and close in as it slides to a stop.
        const fast = done ? 0 : Math.min(1, speed / 18);
        const ease = 1 - Math.exp(-dt * (done ? 3 : 7));
        this.pitch += ((done ? -0.12 : fast * 0.14) - this.pitch) * ease;
        this.back += (2 + fast * 1.6 - this.back) * ease;
        this.height += (shot.y + 1.75 - fast * 0.6 - this.height) * ease;
        const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
        const side = 0.45 * fast;
        this.target.set(shot.x, shot.y + 0.09, shot.z);
        this.offset.set(s * this.back + c * side, Math.max(0.35, this.height - this.target.y), c * this.back - s * side);
        return true;
    }
}
