// The homes' front doors swing open for whoever goes out or in, near the player: the leaf over the landing, and a dark hall in the doorway
// (lit in the evening, as the windows are). A shut door is the building's own and costs nothing here; an open one a draw call a leaf, and one
// for all the halls. Where the doors are comes with each tile (town-kit's home-doors.ts).
import { Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3, type BufferAttribute, type Group, type Material } from 'three';
import { leafOf, type HomeDoor } from '@elmhood/town-kit';
import { angleOf, swing, type Swing } from '../places/doors.ts';
import { me } from '../state.ts';

/** The doors of each loaded tile. */
export const tileDoors = new Map<string, HomeDoor[]>();

/** No door farther from the player opens (m). */
const NEAR = 32;
/** So many open at once. */
const MOST = 6;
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

/** In the doorway: so near their door along their way (m). Whoever is on their way in waits outside it, no farther off than `WAITS`. */
export const DOORWAY = 1.5, WAITS = 2.1;

/** Whose turn it is in each doorway: one at a time. Each page's own, as a wave is; who waited walks a little faster after. */
export class Turns {
    private readonly at = new Map<HomeDoor, { id: string; seen: number }>();
    private frame = 0;
    /** A new picture. */
    next() { this.frame++; }
    /** Somebody `id` wants through `d` now: true if they may, and then it is theirs until they ask no more. */
    may(d: HomeDoor, id: string): boolean {
        const { frame } = this;
        const t = this.at.get(d);
        if (t && t.id !== id && frame - t.seen <= 1) return false;
        if (t) { t.id = id; t.seen = frame; } else { if (this.at.size > 40) this.at.clear(); this.at.set(d, { id, seen: frame }); }
        return true;
    }
}
/** The doorways everybody shares, the townsfolk (Townsfolk.tsx, which draws the doors) and those who work in their gardens (Gardeners.tsx). */
export const doorways: { doors: HomeDoors | null; turns: Turns } = { doors: null, turns: new Turns() };
/** Whether somebody has to wait who has `out` m behind them from the door they came out of, or `home` m left to theirs; `may`: asks for the doorway. */
export function waitsAt(out: number, home: number, may: () => boolean): boolean {
    // (already in it: on through)
    if (out > 0.05 && out < DOORWAY || home < DOORWAY) { may(); return false; }
    return (out <= 0.05 || home < WAITS) && !may();
}

/** The hall by day, and in the evening. */
const DAY = new Color(0.14, 0.12, 0.1), LIT = new Color(0.62, 0.36, 0.15);
/** The doorway one sees the hall in is so much narrower than the door to each side (m): nothing of it shows past a leaf that hardly stands open. */
const JAMB = 0.02;

type Open = Swing & { at: boolean; leaves: Mesh[] };

export class HomeDoors {
    private open = new Map<HomeDoor, Open>();
    private hallMat = new MeshBasicMaterial({ vertexColors: true });
    private halls = new InstancedMesh(hall(), this.hallMat, MOST);
    private n = 0;

    /** `material`: the buildings' own (world/tileMeshes.ts), so that a leaf is drawn as the shut door is. */
    constructor(private readonly root: Group, private readonly material: Material) {
        this.halls.frustumCulled = this.halls.visible = false; this.halls.name = 'home-halls';
        root.add(this.halls);
    }

    /** Somebody is at this door now: it opens, or stays open. */
    wants(d: HomeDoor) {
        const s = this.open.get(d);
        if (s) { s.at = true; return; }
        if (this.open.size >= MOST) return;
        const leaves = (d.leaves === 2 ? [1, -1] as const : [d.right ? -1 : 1] as const).map((side) => {
            const m = new Mesh(leafOf(d, side).geometry(true), this.material);
            m.name = 'home-door'; m.userData.side = side; m.receiveShadow = true; m.matrixAutoUpdate = false;
            this.root.add(m);
            return m;
        });
        this.open.set(d, { open: 0, stay: 0, at: true, leaves });
    }
    /** How far open it is, 0..1. */
    openOf(d: HomeDoor): number { return this.open.get(d)?.open ?? 0; }

    /** Once a frame, after everybody has been asked. `night`: how much the lights in the homes show, 0..1. */
    update(dt: number, night: number) {
        if (!this.open.size && !this.halls.visible) return;
        this.n = 0;
        for (const [d, s] of this.open) {
            swing(s, dt, s.at);
            s.at = false;
            if (s.open <= 0 && s.stay <= 0) { this.shut(s); this.open.delete(d); continue; }
            this.draw(d, s, angleOf(s.open));
        }
        this.halls.count = this.n;
        this.halls.visible = this.n > 0;
        this.hallMat.color.copy(DAY).lerp(LIT, night);
        this.halls.instanceMatrix.needsUpdate = true;
    }

    private draw(d: HomeDoor, s: Open, a: number) {
        const rx = d.nz, rz = -d.nx;
        at.makeBasis(ax.set(rx, 0, rz), UP, az.set(d.nx, 0, d.nz)).setPosition(d.x + d.nx * (d.out + 0.004), d.y, d.z + d.nz * (d.out + 0.004)).scale(size.set(d.w - 2 * JAMB, d.h - JAMB, 1));
        this.halls.setMatrixAt(this.n++, at);
        for (const m of s.leaves) {
            // from its hinge at the jamb (`side`: 1 to the right) across the doorway, swung out
            const side = m.userData.side as number, out = d.out + 0.008;
            m.matrix.makeBasis(ax, UP, az).setPosition(d.x + (side * rx * d.w) / 2 + d.nx * out, d.y, d.z + (side * rz * d.w) / 2 + d.nz * out).multiply(turn.makeRotationY(side * a));
            m.matrixWorldNeedsUpdate = true;
        }
    }
    private shut(s: Open) { for (const m of s.leaves) { this.root.remove(m); m.geometry.dispose(); } }

    dispose() { for (const s of this.open.values()) this.shut(s); this.open.clear(); this.halls.geometry.dispose(); this.halls.dispose(); this.hallMat.dispose(); }
}

/** A doorway 1 m wide and 1 m high on its threshold: what one sees of the hall, darker upwards. */
function hall(): PlaneGeometry {
    const g = new PlaneGeometry(1, 1).translate(0, 0.5, 0), y = g.getAttribute('position') as BufferAttribute;
    const c = new Float32Array(y.count * 3);
    for (let i = 0; i < y.count; i++) c.fill(y.getY(i) > 0.5 ? 0.55 : 1, i * 3, i * 3 + 3);
    g.setAttribute('color', y.clone().copyArray(c));
    return g;
}

const UP = new Vector3(0, 1, 0), ax = new Vector3(), az = new Vector3(), size = new Vector3(), at = new Matrix4(), turn = new Matrix4();
