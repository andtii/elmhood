// A plane's way from one report to the next. Reports come a minute or a few apart (packages/protocol/src/planeFeeds.ts) and in
// between it flies straight on, so one that has turned is somewhere else than it was drawn: it doesn't jump there, it slides over
// at about its own pace. Pure, tested.
import { wrapAngle, type Plane } from '@elmhood/protocol';
import { placeAt, type Place } from './geo.ts';

/** How fast it slides, in shares of its own speed, for at least and at most so long (ms); farther off than this (m) it is just there. */
const PACE = 0.4, LEAST = 8000, MOST = 150000, FAR = 45000;

type Glide = { p: Plane; x: number; y: number; z: number; yaw: number; from: number; long: number };

export class Glides {
    private all = new Map<string, Glide>();

    /** Where to draw plane `p` at the server time `t` (ms). */
    place(p: Plane, t: number, out: Place): Place {
        placeAt(p, t, out);
        let g = this.all.get(p.id);
        if (!g) this.all.set(p.id, g = { p, x: 0, y: 0, z: 0, yaw: 0, from: t, long: 0 });
        else if (g.p.at !== p.at) {
            const { x, y, z, yaw } = out, was = this.eased(g, t, placeAt(g.p, t, out)), dx = was.x - x, dy = was.y - y, dz = was.z - z, far = Math.hypot(dx, dy, dz), turn = wrapAngle(was.yaw - yaw);
            out.x = x; out.y = y; out.z = z; out.yaw = yaw;
            g.p = p; g.from = t; g.x = dx; g.y = dy; g.z = dz; g.yaw = turn;
            g.long = far > FAR ? 0 : Math.max(LEAST, Math.min(MOST, (far / (PACE * Math.max(40, p.gs))) * 1000));
        }
        return this.eased(g, t, out);
    }
    private eased(g: Glide, t: number, out: Place): Place {
        const k = g.long ? (t - g.from) / g.long : 1;
        if (k >= 1) return out;
        const left = 1 - k * k * (3 - 2 * k);
        out.x += g.x * left; out.y += g.y * left; out.z += g.z * left; out.yaw += g.yaw * left;
        return out;
    }
    /** Forgets those that aren't in the sky any more. */
    keep(planes: readonly Plane[]) {
        if (this.all.size <= planes.length) return;
        const ids = new Set(planes.map((p) => p.id));
        for (const id of this.all.keys()) if (!ids.has(id)) this.all.delete(id);
    }
}
