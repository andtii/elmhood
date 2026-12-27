// The models (models/*.glb, made with Sculta from models/src), fetched when one goes in, and hung on their joints:
// the ship with its ramp, legs and flames; the flyer, moved by what they do; the pad, the portal, the parachute.
import { Group, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry, type Texture } from 'three';
import { loadModel } from '../../portalgame/models.ts';
import { makeFire } from './fire.ts';
import { hazed } from './hazed.ts';
import { skinned, type Look, type Skins } from './skin.ts';

const URLS = { ship: new URL('../models/ship.glb', import.meta.url).href, person: new URL('../models/person.glb', import.meta.url).href, things: new URL('../models/things.glb', import.meta.url).href };
export type Models = Record<keyof typeof URLS, Map<string, Mesh<BufferGeometry, MeshStandardMaterial>>>;

/** Every part by its name, its points where they are in the whole. */
export async function loadModels(names: (keyof typeof URLS)[] = ['ship', 'person', 'things']): Promise<Models> {
    const out = {} as Models;
    await Promise.all(names.map(async (k) => {
        const m = new Map<string, Mesh<BufferGeometry, MeshStandardMaterial>>(), g = await loadModel(URLS[k]);
        g.traverse((o) => { const e = o as Mesh<BufferGeometry, MeshStandardMaterial>; if (!e.isMesh) return; e.geometry.applyMatrix4(e.matrixWorld); e.geometry.computeBoundingSphere(); m.set(e.name || e.parent!.name, new Mesh(e.geometry, e.material)); });
        out[k] = m;
    })); return out;
}
/** What each part is made of (skin.ts), by its material's name; a name not here is as the model has it. */
const PLATE = { of: 'plates', tone: 0.9, deep: 0.85 } as const, WEAVE = { of: 'cloth', wide: 0.16, tone: 0.5, deep: 0.5 } as const;
const LOOKS: Record<keyof typeof URLS, Record<string, Look>> = {
    ship: { white: { ...PLATE, wide: 9, ship: true }, white2: { ...PLATE, wide: 9 }, gold: { ...PLATE, wide: 7, ship: true }, metal: { ...PLATE, wide: 3.2, tone: 0.7, ship: true }, dark: { ...PLATE, wide: 4, tone: 0.6 }, door: { ...PLATE, wide: 2.6 }, legs: { ...PLATE, wide: 1.6 }, inside: { ...PLATE, wide: 2.4 } },
    person: { suit: WEAVE, shell: { ...PLATE, wide: 0.9, tone: 0.55, deep: 0.45 }, dark: { ...PLATE, wide: 0.5, tone: 0.5, deep: 0.4 } },
    things: { deck: { ...PLATE, wide: 8 }, white: { ...PLATE, wide: 6 }, stone: { ...PLATE, wide: 2, tone: 0.5 }, cap: { of: 'cloth', wide: 0.9, tone: 0.55, deep: 0.35, thin: true, sewn: true }, gills: { of: 'cloth', wide: 0.6, tone: 0.4, deep: 0.3, thin: true } },
};
/** Made of what it is made of, seen through the land's haze, its lights bright enough to glow. */
export function dress(all: Models, env: Texture, skins: Skins) {
    const seen = new Set<MeshStandardMaterial>();
    for (const [k, set] of Object.entries(all) as [keyof typeof URLS, Models['ship']][]) for (const mesh of set.values()) {
        const m = mesh.material; mesh.castShadow = mesh.receiveShadow = !m.transparent; if (seen.has(m)) continue; seen.add(m); m.envMap = env; m.envMapIntensity = m.metalness > 0.5 ? 1.3 : 0.8;
        if (m.emissive.getHex()) m.emissiveIntensity = 5; if (m.transparent) { m.depthWrite = false; m.envMapIntensity = 1.8; } const l = LOOKS[k][m.name]; if (l) skinned(m, skins, l); hazed(m);
    }
}
export function dropModels(all: Models) { for (const s of Object.values(all)) for (const m of s.values()) { m.geometry.dispose(); m.material.dispose(); } }

export type Ship = {
    root: Group;
    /** `ramp` and `legs` 0 in .. 1 out, `push` the engines, `x`, `y` how one steers (its small wings and flaps go with it) */
    set(ramp: number, legs: number, push: number, t: number, x?: number, y?: number): void;
    /** the two engines' mouths and the ends of their fire, and the wings' tips, in its own metres */
    readonly mouths: readonly (readonly [Vector3, Vector3])[]; readonly tips: readonly Vector3[]; dispose(): void;
};
const part = (k: number, a: number, b: number) => { const u = Math.max(0, Math.min(1, (k - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Kantarellen: its nose along -z, its middle in the middle, standing 3.75 m over what its feet stand on. The joints are
 *  the numbers in models/src/ship.sculta; of what there are two of, the model has the right one. */
export function makeShip(m: Models, skins: Skins): Ship {
    const root = new Group(), ramp = new Group(), fire = makeFire(), P = (n: string) => m.ship.get(n)!, moving = ['ramp', 'door', 'flap', 'canard', 'legF', 'legR'];
    for (const [n, e] of m.ship) if (!moving.includes(n)) root.add(e); P('glass').renderOrder = 20;
    /** `n` hung at (x, y, z), its points where they are */
    const hung = (n: string, x: number, y: number, z: number, first: boolean) => { const g = new Group(), e = first ? P(n) : new Mesh(P(n).geometry, P(n).material); e.castShadow = e.receiveShadow = true; e.position.set(-x, -y, -z); g.position.set(x, y, z); g.add(e); return g; };
    ramp.add(hung('ramp', 0, -1.5, 6.55, true)); ramp.children[0]!.position.set(0, 0, 0); root.add(ramp); const nose = hung('legF', 0, -1.05, -8.2, true); root.add(nose);
    const along = new Vector3(8.6 - 5, -0.18, -0.75 - 2.95).normalize();
    const side = [1, -1].map((s) => { const all = new Group(), one = s > 0; all.scale.x = s; root.add(all); const door = hung('door', 1.31, 0, 6.6, one), flap = hung('flap', 5, 0, 2.95, one), canard = hung('canard', 0.75, -0.1, -8.4, one), leg = hung('legR', 3.45, -1.15, 1.6, one); all.add(door, flap, canard, leg); const f = fire.add(0.80, 9); f.position.set(s * 3.45, 0.15, 7.35); f.rotation.x = -Math.PI / 2; root.add(f); return { s, door, flap, canard, leg }; });
    const legs = [nose, ...side.map((q) => q.leg)]; let sx = 0, sy = 0, shut = false;
    // (what nobody sees the shadow of once the door is shut and the legs are in)
    const inner = [...m.ship].filter(([n]) => !['white', 'gold', 'metal', 'dark'].includes(n)).map(([, e]) => e);
    return {
        root, mouths: [-3.45, 3.45].map((x) => [new Vector3(x, 0.15, 7.6), new Vector3(x, 0.15, 17)] as const), tips: [-10.4, 10.4].map((x) => new Vector3(x, -0.31, -3.4)),
        set(open, down, push, t, x = 0, y = 0) {
            // (first the doors, then the ramp slides out from under the floor and tips down)
            const out = part(open, 0.25, 0.8), tip = part(open, 0.6, 1); ramp.visible = open > 0.25; ramp.position.set(0, -1.5, 6.55 - 4.6 * (1 - out)); ramp.rotation.x = (tip - 1) * 0.454;
            for (const l of legs) { l.visible = down > 0.02; l.rotation.x = -1.5 * (1 - down); }
            if (shut !== (open + down < 0.01)) { shut = !shut; for (const e of inner) e.castShadow = !shut; }
            sx += (x - sx) * 0.12; sy += (y - sy) * 0.12; for (const q of side) { q.door.rotation.y = part(open, 0, 0.45) * 1.75; q.flap.setRotationFromAxisAngle(along, (q.s * sx - sy * 0.5) * 0.42); q.canard.rotation.x = sy * 0.35 - q.s * sx * 0.16; }
            skins.push.value = push; fire.set(push, t);
        },
        dispose() { fire.dispose(); },
    };
}

export type Pose = 'stand' | 'walk' | 'sit' | 'jet' | 'hang' | 'land';
type Bend = { lean: number; hip: number; hip2: number; knee: number; knee2: number; arm: number; arm2: number; out: number; elbow: number; head: number; up: number };
const BENDS: Record<Pose, Bend> = {
    stand: { lean: 0, hip: 0.02, hip2: -0.02, knee: -0.05, knee2: -0.05, arm: 0.06, arm2: 0.0, out: 0.12, elbow: 0.25, head: 0, up: 0 },
    walk: { lean: -0.08, hip: 0, hip2: 0, knee: -0.2, knee2: -0.2, arm: 0, arm2: 0, out: 0.12, elbow: 0.55, head: 0.05, up: 0 },
    sit: { lean: 0.12, hip: 1.5, hip2: 1.5, knee: -1.45, knee2: -1.45, arm: 0.95, arm2: 0.95, out: 0.02, elbow: 0.7, head: 0, up: 0 },
    jet: { lean: -1.18, hip: -0.10, hip2: 0.10, knee: -0.22, knee2: -0.42, arm: -0.35, arm2: -0.35, out: 0.62, elbow: 0.25, head: 0.85, up: 0 },
    hang: { lean: 0.06, hip: 0.42, hip2: 0.22, knee: -0.55, knee2: -0.40, arm: 2.75, arm2: 2.75, out: 0.28, elbow: 0.22, head: -0.12, up: 0 },
    land: { lean: -0.30, hip: 1.05, hip2: 0.55, knee: -1.5, knee2: -1.05, arm: 0.5, arm2: -0.6, out: 0.55, elbow: 0.5, head: 0.2, up: -0.30 },
};
export type Person = { root: Group; pose: Pose; step: number; push: number; /** whether its shadow is seen (not sitting in the ship) */ casts(on: boolean): void; tick(dt: number, t: number): void; cut(): void; dispose(): void };
/** The flyer, facing -z, the feet at the middle's height. The joints are the numbers in models/src/person.sculta. */
export function makePerson(m: Models): Person {
    const root = new Group(), hips = new Group(), head = new Group(), P = (n: string) => m.person.get(n), fire = makeFire(); root.add(hips); hips.position.y = 0.95; hips.add(head); head.position.y = 0.55; head.rotation.order = 'YXZ';
    const hang = (to: Group, x: number, y: number, copy: boolean, ...names: string[]) => { for (const n of names) { const e = P(n); if (!e) continue; const c = copy ? new Mesh(e.geometry, e.material) : e; c.castShadow = c.receiveShadow = true; c.position.set(-x, -y, 0); to.add(c); } };
    hang(hips, 0, 0.95, false, 'body_suit', 'body_shell', 'body_dark', 'body_glow'); hang(head, 0, 1.5, false, 'head_suit', 'head_visor', 'head_shell');
    const side = [1, -1].map((s) => {
        const all = new Group(), arm = new Group(), fore = new Group(), thigh = new Group(), shin = new Group(), c = s < 0; all.scale.x = s; hips.add(all); all.add(arm, thigh); arm.add(fore); thigh.add(shin);
        arm.position.set(0.225, 0.47, 0); fore.position.set(0, -0.29, 0); thigh.position.set(0.115, -0.02, 0); shin.position.set(0, -0.43, 0);
        hang(arm, 0.225, 1.42, c, 'arm_suit'); hang(fore, 0.225, 1.13, c, 'fore_suit', 'fore_shell', 'fore_dark'); hang(thigh, 0.115, 0.93, c, 'thigh_suit', 'thigh_shell'); hang(shin, 0.115, 0.5, c, 'shin_suit', 'shin_shell', 'shin_dark', 'shin_glow');
        const a = fire.add(0.06, 1.5), b = fire.add(0.045, 1.1); a.position.set(0.098, -0.34, 0.022); b.position.set(0, -0.31, 0.112); shin.add(a, b); return { arm, fore, thigh, shin };
    });
    const now = { ...BENDS.stand }; let snap = true;
    return {
        root, pose: 'stand', step: 0, push: 0, cut() { snap = true; }, casts(on) { root.traverse((o) => { if (o instanceof Mesh && o.receiveShadow) o.castShadow = on; }); },
        tick(dt, t) {
            const w = { ...BENDS[this.pose] }; if (this.pose === 'walk') { const s = Math.sin(this.step), c = Math.cos(this.step); w.hip = 0.62 * s; w.hip2 = -0.62 * s; w.knee = -0.15 - 0.75 * Math.max(0, c); w.knee2 = -0.15 - 0.75 * Math.max(0, -c); w.arm = -0.5 * s; w.arm2 = 0.5 * s; w.up = -0.02 + 0.03 * Math.abs(c); }
            if (this.pose === 'jet' || this.pose === 'hang') { const j = Math.sin(t * 2.1) * 0.05; w.hip += j; w.hip2 -= j; w.arm += j * 0.5; w.arm2 -= j * 0.5; } if (this.pose === 'stand') w.up = Math.sin(t * 1.6) * 0.004;
            const k = snap ? 1 : 1 - Math.exp(-dt * (this.pose === 'walk' ? 16 : 6)); snap = false; for (const n of Object.keys(now) as (keyof Bend)[]) now[n] += (w[n] - now[n]) * k;
            hips.rotation.x = now.lean; hips.position.y = 0.95 + now.up; head.rotation.x = now.head; const [a, b] = side as [typeof side[0], typeof side[0]];
            a.thigh.rotation.x = now.hip - now.lean * (this.pose === 'jet' ? 0 : 1); b.thigh.rotation.x = now.hip2 - now.lean * (this.pose === 'jet' ? 0 : 1); a.shin.rotation.x = now.knee; b.shin.rotation.x = now.knee2; a.arm.rotation.set(now.arm, 0, now.out); b.arm.rotation.set(now.arm2, 0, now.out); a.fore.rotation.x = now.elbow; b.fore.rotation.x = now.elbow;
            fire.set(this.push, t);
        },
        dispose() { fire.dispose(); },
    };
}
/** A group of the parts whose names begin with `name`. */
export function partsOf(m: Models, name: string) { const g = new Group(); for (const [n, e] of m.things) if (n.startsWith(`${name}_`)) g.add(e); return g; }
