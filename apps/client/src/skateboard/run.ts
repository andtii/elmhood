// Device-local park runs. Time comes from the caller, independent of render
// rate and the physics catch-up limit. Only banked combos enter the score.
import { PAD } from './circuit.ts';
import { quarterDepth, type Park } from './park.ts';

export const TIERS = [1500, 8000, 25000];
export const GRIND = 8;
export function marks(p: Park) {
    const rail = p.rails[0], q = p.quarters[0];
    return [
        { x: rail.a[0], z: (rail.a[1] + rail.b[1]) / 2, h: rail.a[2] + .9 },
        { x: PAD.x, z: PAD.end, h: PAD.height + .9 },
        { x: q.x, z: q.z - quarterDepth(q), h: q.h + 2.2 },
    ];
}

export class ParkRun {
    readonly targets;
    readonly until;
    points = 0;
    bestCombo = 0;

    bank(total: number) {
        this.points += total;
        this.bestCombo = Math.max(this.bestCombo, total);
    }
    seconds = 120;
    mask = 0;
    gap = false;
    long = false;
    private metres = 0;
    private launch = 0;
    private airborne = false;
    private pending = false;

    constructor(private park: Park, start: number) {
        this.until = start + this.seconds * 1000;
        this.targets = marks(park);
    }

    grind(distance: number) { this.metres += distance; }

    sample(x: number, z: number, height: number, mode: string) {
        for (let i = 0; i < this.targets.length; i++) {
            const m = this.targets[i];
            if (Math.abs(height + .9 - m.h) < .36 && Math.hypot(m.x - x, m.z - z) < .88) this.mask |= 1 << i;
        }
        if (mode !== 'grind') {
            if (this.metres >= GRIND) this.pending = true;
            this.metres = 0;
        }
        if (mode === 'bail') this.pending = false;
        if (mode === 'ground' && this.pending) { this.long = true; this.pending = false; }

        // Cross both toes of the box in a single flight, within its width.
        const f = this.park.funboxes[0], dz = z - f.z, toe = f.d / 2 + f.bank;
        if (Math.abs(x - f.x) > f.w / 2 || (mode !== 'ground' && mode !== 'air')) this.launch = 0;
        else if (mode === 'air') this.airborne = true;
        else {
            if (this.airborne && this.launch && this.launch * dz <= -toe) this.gap = true;
            this.airborne = false;
            this.launch = Math.abs(dz) >= toe ? Math.sign(dz) : 0;
        }
    }

    // Allow a last flight to land, never another takeoff or an endless manual.
    finished(now: number, rolling: boolean) {
        this.seconds = Math.max(0, Math.ceil((this.until - now) / 1000));
        return !this.seconds && (rolling || now >= this.until + 4000);
    }
}
