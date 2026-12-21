import { MathUtils, PerspectiveCamera, Vector2, Vector3 } from 'three';
import { R, type Flipper } from '../games/flipper.ts';

const { smoothstep, lerp, damp } = MathUtils;

// Only stretch the clock during shots away from the flippers. Physics always
// consumes the same fixed steps, including the substeps on the wire ramp.
export function playbackRate(f: Flipper, follow: boolean) {
    const b = f.balls[0];
    if (!follow || !b || f.balls.length !== 1) return 1;
    if (b.lane && b.vy < -400) return lerp(1, .32, smoothstep(b.y, 64, 162));
    if (b.lane || b.rail !== undefined) return 1;
    return 1 - .52 * smoothstep(f.newsT, 1.66, 1.89) * (1 - smoothstep(b.y, 140, 200));
}

export class PinballCamera extends PerspectiveCamera {
    orbit = new Vector2();
    private angle = new Vector2();
    private aim = new Vector3(120, 0, 175);
    private target = new Vector3();
    private point = new Vector3();
    private range = 484;
    private chase = 0;
    private bank = 0;

    constructor() { super(39, 1, 2, 2000); }

    track(f: Flipper, dt: number, follow: boolean, laneOffset = 0) {
        const b = follow && f.balls.length === 1 ? f.balls[0] : undefined;
        const moving = b && (!b.lane || b.y < 296 || b.vy < -40);
        const shooting = b?.lane && (f.charge > 0 || b.vy < -400);
        const rail = (b?.rail ?? 0) / (f.ramp.length - 1);
        const bridge = smoothstep(rail, 0, .28) * (1 - smoothstep(rail, .55, .91));
        const age = 2 - f.newsT;
        const bonus = moving && !b.lane && b.rail === undefined
            ? smoothstep(age, 0, .15) * (1 - smoothstep(age, .15, .55)) * (1 - smoothstep(b.y, 140, 210)) : 0;
        const close = Math.max(bridge, bonus);
        const side = f.table.route === 'express' ? -1 : 1;
        this.bank = damp(this.bank, side * (bridge * .41 - bonus * .23), 8, dt);
        this.target.set(moving ? lerp(115 + (b.x - 115) * .28, b.x, close * .85) : 120,
            bridge * (b?.h ?? 0), moving ? lerp(185 + (b.y - 165) * .52, b.y, close * .85) : 175);
        this.aim.lerp(this.target, 1 - Math.exp(-dt * (5 + close * 7)));
        this.range = damp(this.range, moving ? 352 - 157 * bridge - 112 * bonus : 484,
            close || this.range < 340 ? 8 : moving ? 2.3 : 5, dt);

        // Roll down behind the plunger, then crane up before the first bend.
        this.chase = damp(this.chase, shooting ? 1 : 0, shooting ? 8 : 12, dt);
        const z = (b?.y ?? 0) + laneOffset;
        const lane = b ? this.chase * smoothstep(z, 69, 246) : 0;
        this.target.copy(this.aim);
        if (b) this.target.lerp(this.point.set(b.x, 4, z - 16), lane);
        this.angle.lerp(this.orbit, 1 - Math.exp(-dt * 9));
        const distance = lerp(this.range * Math.max(1, .97 / this.aspect), 72, lane);
        const yaw = (this.bank + (this.aim.x - 120) * .002) * (1 - lane);
        this.position.setFromSphericalCoords(distance, lerp(.655 + bridge * .23, 1.04, lane) + this.angle.y, yaw + this.angle.x);
        this.position.add(this.target);
        this.lookAt(this.target);
        this.updateMatrixWorld();
        this.fov = lerp(39, 52, lane);
        this.zoom = 1;
        this.updateProjectionMatrix();
        if (b) {
            this.fit(b.x, R + (b.h ?? 0), z);
            if (!b.lane && b.y > 200 && b.rail === undefined) {
                this.fit(62, 4, 301);
                this.fit(160, 4, 301);
            }
            this.updateProjectionMatrix();
        }
    }

    private fit(x: number, h: number, z: number) {
        const q = this.point.set(x, h, z).project(this);
        this.zoom = Math.min(this.zoom, .86 / Math.abs(q.x), .84 / Math.abs(q.y));
    }
}
