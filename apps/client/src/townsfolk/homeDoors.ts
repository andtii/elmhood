// The homes' front doors swing open for whoever goes out or in, near the player: the leaf over the landing, and a dark hall in the doorway
// (lit in the evening, as the windows are). A shut door is the building's own and costs nothing here: two draw calls for all of them, only
// while some door is open. Where the doors are comes with each tile (town-kit's home-doors.ts).
import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3, type BufferAttribute, type Group } from 'three';
import type { HomeDoor } from '@elmhood/town-kit';
import { angleOf, swing, type Swing } from '../places/doors.ts';
import { me } from '../state.ts';

/** The doors of each loaded tile. */
export const tileDoors = new Map<string, HomeDoor[]>();

/** No door farther from the player opens (m). */
const NEAR = 32;
/** So many open at once, and boxes to a leaf. */
const MOST = 6, PARTS = 5;
/** Somebody's way begins (or ends) so near their door (m). */
const SAME = 0.75;
/** So far in behind the wall somebody is as they come, and so much of their way it takes them to be where it has them (m). */
const IN = 0.5, OUT = 1.4;

/** The door somebody comes out of whose way begins at (x, z), if it opens where the player is. */
export function doorOf(x: number, z: number): HomeDoor | null {
    if (Math.hypot(x - me.position.x, z - me.position.z) > NEAR) return null;
    for (const doors of tileDoors.values()) for (const d of doors) if (Math.abs(d.x - x) < SAME && Math.abs(d.z - z) < SAME && Math.hypot(d.x - x, d.z - z) < SAME) return d;
    return null;
}

/** How far back towards the hall somebody is who has `s` m to their door along their way: from behind the wall to where their way has them. */
export const inside = (s: number) => (s >= OUT ? 0 : (IN + 0.35) * (1 - Math.max(0, s) / OUT));

const GLASS = new Color(0.03, 0.036, 0.042), STEEL = new Color(0.42, 0.41, 0.38), DAY = new Color(0.022, 0.018, 0.015), LIT = new Color(0.62, 0.36, 0.15);

export class HomeDoors {
    private open = new Map<HomeDoor, Swing & { at: boolean }>();
    private leafMat = new MeshStandardMaterial({ roughness: 0.6 });
    private hallMat = new MeshBasicMaterial({ vertexColors: true });
    private leaves = new InstancedMesh(new BoxGeometry(1, 1, 1), this.leafMat, MOST * 2 * PARTS);
    private halls = new InstancedMesh(hall(), this.hallMat, MOST);
    private n = 0;

    constructor(root: Group) {
        for (const m of [this.leaves, this.halls]) { m.frustumCulled = m.visible = false; m.name = 'home-doors'; root.add(m); }
    }

    /** Somebody is at this door now: it opens, or stays open. */
    wants(d: HomeDoor) {
        const s = this.open.get(d);
        if (s) s.at = true; else if (this.open.size < MOST) this.open.set(d, { open: 0, stay: 0, at: true });
    }
    /** How far open it is, 0..1. */
    openOf(d: HomeDoor): number { return this.open.get(d)?.open ?? 0; }

    /** Once a frame, after everybody has been asked. `night`: how much the lights in the homes show, 0..1. */
    update(dt: number, night: number) {
        if (!this.open.size && !this.leaves.visible) return;
        this.n = 0;
        let k = 0;
        for (const [d, s] of this.open) {
            swing(s, dt, s.at);
            s.at = false;
            if (s.open <= 0 && s.stay <= 0) { this.open.delete(d); continue; }
            k = this.draw(d, angleOf(s.open), k);
        }
        this.leaves.count = k; this.halls.count = this.n;
        this.leaves.visible = this.halls.visible = this.n > 0;
        this.hallMat.color.copy(DAY).lerp(LIT, night);
        for (const m of [this.leaves, this.halls]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }

    private draw(d: HomeDoor, a: number, k: number): number {
        const rx = d.nz, rz = -d.nx, cos = Math.cos(a), sin = Math.sin(a), out = d.out + 0.012;
        at.makeBasis(ax.set(rx, 0, rz), UP, az.set(d.nx, 0, d.nz)).setPosition(d.x + d.nx * out, d.y, d.z + d.nz * out).scale(size.set(d.w, d.h, 1));
        this.halls.setMatrixAt(this.n++, at);
        colour.setRGB(d.r, d.g, d.b);
        const w = d.glass ? d.w / 2 : d.w;
        for (const side of d.glass ? [-1, 1] : [d.right ? -1 : 1]) {
            // from its hinge at the jamb (`side`: 1 to the right) across the doorway, swung out
            ax.set(-side * rx * cos + d.nx * sin, 0, -side * rz * cos + d.nz * sin);
            az.crossVectors(ax, UP);
            hinge.set(d.x + (side * rx * d.w) / 2 + d.nx * (out + 0.03), d.y, d.z + (side * rz * d.w) / 2 + d.nz * (out + 0.03));
            /** A box of the leaf: from its hinge, from its foot, and how thick (m). */
            const box = (x0: number, x1: number, y0: number, y1: number, thick: number, c: Color) => {
                at.makeBasis(ax, UP, az).setPosition(hinge.x + (ax.x * (x0 + x1)) / 2, hinge.y + (y0 + y1) / 2, hinge.z + (ax.z * (x0 + x1)) / 2).scale(size.set(x1 - x0, y1 - y0, thick));
                this.leaves.setMatrixAt(k, at);
                this.leaves.setColorAt(k++, c);
            };
            box(0, w, 0.01, d.h, 0.045, colour);
            if (d.glass) box(0.08, w - 0.08, 0.14, d.h - 0.08, 0.055, GLASS);
            else {
                box(0.12, w - 0.12, 0.2, 0.9, 0.052, dark.copy(colour).multiplyScalar(0.8));
                box(0.16, w - 0.16, 1.25, d.h - 0.18, 0.055, GLASS);
            }
            box(w - 0.16, w - 0.04, 1.0, 1.035, 0.13, STEEL);
        }
        return k;
    }

    dispose() { for (const m of [this.leaves, this.halls]) { m.geometry.dispose(); m.dispose(); } this.leafMat.dispose(); this.hallMat.dispose(); }
}

/** A doorway 1 m wide and 1 m high on its threshold: what one sees of the hall, darker upwards. */
function hall(): PlaneGeometry {
    const g = new PlaneGeometry(1, 1).translate(0, 0.5, 0), y = g.getAttribute('position') as BufferAttribute;
    const c = new Float32Array(y.count * 3);
    for (let i = 0; i < y.count; i++) c.fill(y.getY(i) > 0.5 ? 0.55 : 1, i * 3, i * 3 + 3);
    g.setAttribute('color', y.clone().copyArray(c));
    return g;
}

const UP = new Vector3(0, 1, 0), ax = new Vector3(), az = new Vector3(), hinge = new Vector3(), size = new Vector3(), at = new Matrix4(), colour = new Color(), dark = new Color();
