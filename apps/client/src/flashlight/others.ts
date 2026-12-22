// The others' flashlights: a patch of light on the ground before them and the glare of one that
// points our way, as the cars' headlights are (sky/headlights.ts). Two draws, whoever many there are.
import { Euler, Matrix4, Quaternion, Vector3, type Group } from 'three';
import { Beams, Glare, beamGeometry, pointsAt } from '../sky/headlights.ts';
import { heightAt } from '../world/terrain.ts';

/** A car's patch of light, this much smaller: 7 m long. */
const SIZE = 0.6, REACH = 5;
/** At most so many patches. */
const MOST = 24;

/** How the ground before (x, y, z) leans the way `yaw` points (radians, up positive); 0 on a floor or a deck, whose ground is another. */
export function lean(ground: (x: number, z: number) => number | null, x: number, y: number, z: number, yaw: number): number {
    const here = ground(x, z), there = ground(x - Math.sin(yaw) * REACH, z - Math.cos(yaw) * REACH);
    return here == null || there == null || Math.abs(here - y) > 0.5 ? 0 : Math.atan2(there - here, REACH);
}

export class OtherTorches {
    private readonly beams = new Beams(beamGeometry(0.4), MOST);
    private readonly glare = new Glare();
    private readonly m = new Matrix4();
    private readonly q = new Quaternion();
    private readonly e = new Euler();
    private readonly v = new Vector3();
    private readonly s = new Vector3(SIZE, SIZE, SIZE);
    constructor(root: Group) { root.add(this.beams.mesh, this.glare.points); }

    /** One held by somebody at (x, y, z) facing `yaw`, seen from `cam`. */
    add(x: number, y: number, z: number, yaw: number, cam: Vector3) {
        this.q.setFromEuler(this.e.set(lean(heightAt, x, y, z, yaw), yaw, 0, 'YXZ'));
        this.beams.push(this.m.compose(this.v.set(x, y, z), this.q, this.s));
        const sin = Math.sin(yaw), cos = Math.cos(yaw);
        if (pointsAt(x, z, yaw, cam.x, cam.z)) this.glare.add(x + cos * 0.28 - sin * 0.5, y + 1.05, z - sin * 0.28 - cos * 0.5);
    }
    flush(night: number) { this.beams.flush(); this.glare.flush(night); }
    dispose() { this.beams.dispose(); this.glare.dispose(); }
}
