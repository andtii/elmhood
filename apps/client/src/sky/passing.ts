// A cloud that passes before the sun: how much of one is there now, looked up where the sun stands in the very clouds
// that dome.ts draws. So it dims when one sees it go in, for everybody at once, and no pixel costs more. Pure, tested.
import { HEAPS as H } from './heaps.ts';
import { smooth } from './light.ts';

type Clouds = { data: ArrayLike<number>; width: number };
type Way = { x: number; y: number; z: number };

/** Channel `k` of the clouds' picture at (u, v), 0..1, as the graphics card reads it: between four pixels, round the edges. */
function read({ data, width: S }: Clouds, u: number, v: number, k: number): number {
    const x = (u - Math.floor(u)) * S - 0.5, y = (v - Math.floor(v)) * S - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
    const at = (p: number, q: number) => data[(((q + S) % S) * S + ((p + S) % S)) * 4 + k]! / 255;
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}

/** How much cloud there is in the way `d` looks, 0 (none) .. 1: the lowest of dome.ts' three looks. */
export function cloudIn(c: Clouds, d: Way, drift: { x: number; y: number }, cloud: number, grey: number): number {
    if (c.width < 2 || cloud <= 0.02 || d.y <= 0) return 0;
    const u = d.x / (d.y + H.rise), v = d.z / (d.y + H.rise), near = smooth(d.y, 0.02, 0.22);
    const curl = (read(c, u * H.curl + drift.x * H.curlDrift, v * H.curl + drift.y * H.curlDrift, 2) - 0.5) * H.curls + (read(c, u * H.fine + drift.x * H.fineDrift, v * H.fine + drift.y * H.fineDrift, 2) - 0.5) * H.fines * near;
    const swell = read(c, u * H.swell + drift.x * H.swellDrift, v * H.swell + drift.y * H.swellDrift, 1) - 0.5;
    return smooth(read(c, u * H.size + drift.x, v * H.size + drift.y, 0) + curl * H.ragged - (H.none + (H.full - H.none) * cloud + swell * H.swells * (1 - grey)), 0, 0.1);
}

/** Round the sun: itself, and some 3 degrees off (the light doesn't go out as the first wisp touches it). */
const ROUND = [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]] as const;

/** How much of a cloud is before the sun, eased over a few seconds. */
export class Passing {
    k = NaN;
    private goal = 0; private look = 0;
    step(dt: number, c: Clouds, sun: Way, drift: { x: number; y: number }, cloud: number, grey: number): number {
        if ((this.look -= dt) <= 0 || Number.isNaN(this.k)) {
            this.look = 0.3;
            this.goal = 0;
            for (const [a, b] of ROUND) this.goal += cloudIn(c, { x: sun.x + a, y: sun.y, z: sun.z + b }, drift, cloud, grey) / ROUND.length;
        }
        return this.k = Number.isNaN(this.k) ? this.goal : this.k + (this.goal - this.k) * (1 - Math.exp(-dt / 2.5));
    }
}
