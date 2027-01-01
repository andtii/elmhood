// Is the player in a tunnel? By the map's own tunnels (the roads' `tunnel`, every town's), with a roof over the head there: a
// bridge, a tree, a porch or a cellar is no tunnel, nor is the track on top of one. Out again only once the camera behind
// has come out too, so nothing flickers in the mouth. Pure, tested; asked by TunnelEyes.tsx.
import { lineDist } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';

/** How far past a tunnel's road its walls may be (m): the cycle path beside the street in Köpmantunneln is the widest. */
const BESIDE = 6;
/** As far over the feet as a tunnel's roof may be (m): what is solid is the ground on top of it, 3 to 7 m up. */
export const ROOF = 12;

/** Does a tunnel of this tile run by (x, z)? Whether one is in it or on top of it the roof says. */
export const byTunnel = (roads: GenTile['roads'], x: number, z: number): boolean =>
    roads.some((r) => r.tunnel && lineDist(r.pts, x, z) < r.width / 2 + BESIDE);

export class InTunnel {
    private on = false;
    private readonly last = { x: 0, y: 0, z: 0 };

    /** Each frame: `covered` a tunnel's roof is over us, `behind` how far behind us the camera goes (m). */
    step(covered: boolean, x: number, y: number, z: number, behind: number): boolean {
        if (covered) { this.on = true; Object.assign(this.last, { x, y, z }); }
        else if (this.on && Math.hypot(x - this.last.x, y - this.last.y, z - this.last.z) > behind) this.on = false;
        return this.on;
    }
}
