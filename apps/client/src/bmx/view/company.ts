// The others in the factory, drawn: the nearest ones only, as many as the machine is good for, each in their own colours.
import { Frustum, Group, Matrix4, Quaternion, Sphere, Vector3, type PerspectiveCamera, type ShaderMaterial } from 'three';
import { placeAt, type Level } from '../level.ts';
import type { Mate } from '../live.ts';
import { NO_INPUT } from '../sim.ts';
import { makeSpots } from './loose.ts';
import { LOOKS, RiderView, type Wardrobe } from './rider.ts';

/** How far off another is drawn (m): down the whole wing, and through a hole to the next floor when one is near it. */
const FAR = 110, NEXT = 26;
/** Which of them to draw: the `most` nearest that can be seen from where one is. Pure. */
export function nearest(all: readonly Mate[], at: { x: number; y: number; z: number }, most: number): Mate[] {
    const here = placeAt(at.y, at.z), d = (m: Mate) => Math.hypot(m.r.x - at.x, m.r.y - at.y, m.r.z - at.z); return all.filter((m) => m.list.length && d(m) < (placeAt(m.r.y, m.r.z) === here ? FAR : NEXT)).sort((a, b) => d(a) - d(b)).slice(0, most);
}
const M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), V = new Vector3(), UP = new Vector3(0, 1, 0), ball = new Sphere(new Vector3(), 1.6), seen = new Frustum();
export class Company {
    readonly root = new Group(); mates: readonly Mate[] = []; private views = new Map<number, { v: RiderView; idle: number }>(); private spots;
    constructor(private level: Level, private wear: Wardrobe, private mat: ShaderMaterial, readonly most: number) { this.spots = makeSpots(most); this.root.add(this.spots); }
    draw(at: { x: number; y: number; z: number }, cam: PerspectiveCamera, dt: number) {
        const show = nearest(this.mates, at, this.most); seen.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const o of this.views.values()) { o.v.root.visible = false; o.idle += dt; }
        show.forEach((m, i) => {
            const r = m.r; let o = this.views.get(m.id); if (!o) { o = { v: new RiderView(this.wear, this.mat, LOOKS[[...m.pid].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % LOOKS.length]!), idle: 0 }; this.views.set(m.id, o); this.root.add(o.v.root); }
            o.idle = 0; ball.center.set(r.x, r.y + 0.8, r.z); if (seen.intersectsSphere(ball)) { o.v.root.visible = true; o.v.update(r, { ...NO_INPUT, lean: m.pedals ? 1 : 0, steer: Math.max(-1, Math.min(1, r.lean * 2)) }, dt); }
            const g = this.level.ground(r.x, r.z, r.y, 0.1), up = r.y - g.h, k = g.b && r.down <= 0 ? Math.max(0, 1 - up / 4) : 0; this.spots.setMatrixAt(i, M.compose(V.set(r.x, g.h + 0.014, r.z), Q.setFromAxisAngle(UP, r.yaw), S.set(0.75 * k, 1, 2 * k)));
        });
        this.spots.count = show.length; this.spots.instanceMatrix.needsUpdate = true; for (const [id, o] of this.views) if (o.idle > 5) { this.root.remove(o.v.root); this.views.delete(id); }
    }
    /** Where a name goes: over the head of one who is drawn and near, in parts of the picture. */
    nameAt(m: Mate, cam: PerspectiveCamera): { x: number; y: number; d: number } | null { const o = this.views.get(m.id); if (!o?.v.root.visible) return null; const d = V.copy(o.v.head).distanceTo(cam.position); if (d > 45) return null; V.y += 0.34; V.project(cam); return V.z < 1 ? { x: V.x * 0.5 + 0.5, y: 0.5 - V.y * 0.5, d } : null; }
    dispose() { this.spots.geometry.dispose(); this.spots.material.dispose(); this.spots.dispose(); }
}
