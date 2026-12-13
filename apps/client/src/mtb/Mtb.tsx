// The MTB trails in the world (trails.ts): the ridden dirt down the hill, a marker post in the
// trail's colour every 25 m, and a sign at the foot of each. In the snow the dirt is under it and
// the hill is for sledding (sledding/); the posts and signs stand all year. Made once the ground
// under a trail has loaded, near the player only: one mesh of dirt, one of posts (solid), and a
// sign each; and a row of bicycle hoops with bicycles to ride (bikes/) at the red trail's foot, the one nearest Paradisskolan.
import { component } from 'sigx';
import { CanvasTexture, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { bikeHoops, bikePlaces, MeshBuilder, type BikePlace, type V3 } from '@elmhood/town-kit';
import { bikeId } from '@elmhood/protocol';
import { useRapier } from '@sigx/three-rapier';
import { useTimedFrame } from '../meter/timing.ts';
import { heightAt } from '../world/terrain.ts';
import { me } from '../state.ts';
import { sledding } from '../sledding/state.ts';
import { environment } from '../sky/environment.ts';
import { addSlots, slots, type Slot } from '../bikes/store.ts';
import { MTB_TRAILS, type MtbTrail } from './trails.ts';

/** Drawn within this (m) of a trail's foot, let go beyond DROP. */
const NEAR = 450, DROP = 550;
/** A marker post this often (m), this far beside the trail's middle. */
const MARK = 25, SIDE = 1.4;
/** The dirt lies this far (m) over the ground. */
const UP = 0.035;

const DIRT = new Color('#7a5b3c'), DIRT_EDGE = new Color('#6a6a3e'), WOOD = new Color('#6b4a2f');

type Along = { x: number; z: number; ux: number; uz: number; along: number };
/** Points along a trail every `step` m with the way it runs there. */
function walk(t: MtbTrail, step: number, from = 0): Along[] {
    const out: Along[] = [];
    let along = 0, next = from;
    for (let i = 1; i < t.pts.length; i++) {
        const [ax, az] = t.pts[i - 1]!, [bx, bz] = t.pts[i]!, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
        while (l > 0 && next <= along + l) {
            const k = (next - along) / l;
            out.push({ x: ax + dx * k, z: az + dz * k, ux: dx / l, uz: dz / l, along: next });
            next += step;
        }
        along += l;
    }
    return out;
}

function box(m: MeshBuilder, x: number, z: number, y0: number, y1: number, hx: number, hz: number, c: Color) {
    const P = (a: number, b: number, y: number): V3 => [x + a, y, z + b];
    const q = (a: V3, b: V3, cc: V3, d: V3, n: V3) => m.quad(a, b, cc, d, c, n);
    q(P(-hx, -hz, y1), P(-hx, hz, y1), P(hx, hz, y1), P(hx, -hz, y1), [0, 1, 0]);
    q(P(-hx, -hz, y0), P(hx, -hz, y0), P(hx, -hz, y1), P(-hx, -hz, y1), [0, 0, -1]);
    q(P(hx, hz, y0), P(-hx, hz, y0), P(-hx, hz, y1), P(hx, hz, y1), [0, 0, 1]);
    q(P(hx, -hz, y0), P(hx, hz, y0), P(hx, hz, y1), P(hx, -hz, y1), [1, 0, 0]);
    q(P(-hx, hz, y0), P(-hx, -hz, y0), P(-hx, -hz, y1), P(-hx, hz, y1), [-1, 0, 0]);
}

/** A trail's dirt, or null while the ground under it isn't there. */
function buildDirt(m: MeshBuilder, t: MtbTrail): boolean {
    const pts = walk(t, 1.5);
    const rows: V3[][] = [];
    // across: the worn edge, the dirt, the worn edge
    const across = [-t.half - 0.25, -t.half, t.half, t.half + 0.25];
    for (const s of pts) {
        const row: V3[] = [];
        for (const v of across) {
            const x = s.x - s.uz * v, z = s.z + s.ux * v, g = heightAt(x, z);
            if (g == null) return false;
            row.push([x, g + UP, z]);
        }
        rows.push(row);
    }
    for (let i = 0; i + 1 < rows.length; i++) {
        const a = rows[i]!, b = rows[i + 1]!;
        for (let k = 0; k + 1 < across.length; k++) m.quad(a[k]!, b[k]!, b[k + 1]!, a[k + 1]!, k === 1 ? DIRT : DIRT_EDGE, [0, 1, 0]);
    }
    return true;
}

/** A trail's marker posts (a wooden post with its colour at the top), or false without ground. */
function buildPosts(m: MeshBuilder, t: MtbTrail): boolean {
    const top = new Color(t.colour);
    for (const [i, s] of walk(t, MARK, 8).entries()) {
        const side = i % 2 ? SIDE + t.half : -SIDE - t.half, x = s.x - s.uz * side, z = s.z + s.ux * side, g = heightAt(x, z);
        if (g == null) return false;
        box(m, x, z, g - 0.3, g + 0.85, 0.06, 0.06, WOOD);
        box(m, x, z, g + 0.85, g + 1.1, 0.065, 0.065, top);
    }
    return true;
}

/** The sign at a trail's foot: its name, colour and length on a board on two posts. */
function footSign(t: MtbTrail, posts: MeshStandardMaterial): Group | null {
    const end = walk(t, 1e9, Math.max(0, t.len - 6))[0];
    if (!end) return null;
    const x = end.x + end.uz * 2.4, z = end.z - end.ux * 2.4, g = heightAt(x, z);
    if (g == null) return null;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const d = c.getContext('2d')!;
    d.fillStyle = '#f4efe2'; d.fillRect(0, 0, 512, 256);
    d.fillStyle = t.colour; d.fillRect(0, 0, 512, 70);
    d.fillStyle = '#ffffff'; d.textAlign = 'center';
    d.font = '800 50px system-ui, sans-serif'; d.fillText('MTB', 256, 54);
    d.fillStyle = '#2a2a2a';
    d.font = '700 54px system-ui, sans-serif'; d.fillText(t.name, 256, 142, 470);
    d.font = '600 40px system-ui, sans-serif'; d.fillText(`Paradisbacken · ${Math.round(t.len / 10) * 10} m`, 256, 214, 480);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    const group = new Group();
    const board = new Mesh(new PlaneGeometry(1.4, 0.7), new MeshStandardMaterial({ map: tex, roughness: 0.8, side: DoubleSide }));
    board.position.set(0, 1.6, 0);
    group.add(board);
    const m = new MeshBuilder();
    for (const u of [-0.62, 0.62]) box(m, u, 0, -0.3, 2.0, 0.05, 0.05, WOOD);
    group.add(new Mesh(m.geometry(), posts));
    group.position.set(x, g, z);
    // facing back up the trail, towards whoever comes down it (and whoever stands at its foot)
    group.rotation.y = Math.atan2(end.ux, end.uz);
    return group;
}

/** The bicycle hoops beside the red trail's foot (into `m`, their block into `solid`): the places
 *  of their bicycles, or null without ground. */
function buildHoops(m: MeshBuilder, solid: MeshBuilder): Slot[] | null {
    const t = MTB_TRAILS.find((m) => m.id === 'rod')!, s = walk(t, 1e9, Math.max(0, t.len - 4))[0];
    if (!s) return null;
    const x = s.x - s.uz * 4.5, z = s.z + s.ux * 4.5;
    if (heightAt(x, z) == null) return null;
    const got: BikePlace[] = [], take = bikePlaces.take;
    // the hoops hand their places to the bicycles' store (bikes/store.ts): here, to us first
    bikePlaces.take = (p) => { got.push(p); };
    try { bikeHoops({ m, solid, y: (px, pz) => heightAt(px, pz) ?? 0, month: Number(environment.date.slice(5, 7)) }, x, z, Math.atan2(s.ux, s.uz), 5, 1); }
    finally { bikePlaces.take = take; }
    return got.map((p) => ({ ...p, id: bikeId(p.x, p.z) }));
}

export const Mtb = component((ctx) => {
    const root = new Group();
    root.name = 'mtb';
    const postMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const dirtMat = new MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 });
    const dirt = new Mesh(new MeshBuilder().geometry(), dirtMat), posts = new Mesh(new MeshBuilder().geometry(), postMat);
    dirt.receiveShadow = true; posts.castShadow = true;
    root.add(dirt, posts);
    const rapier = useRapier();
    let colliders: number[] = [], built = false, lookIn = 0, hoops: Slot[] = [];
    let signs: Group[] = [];
    const foot = MTB_TRAILS.map((t) => t.pts.at(-1)!);

    const drop = () => {
        const world = rapier.world;
        for (const h of colliders) { const c = world?.getCollider(h); if (c) world!.removeCollider(c, false); }
        colliders = [];
        hoops = [];
        dirt.geometry.dispose(); dirt.geometry = new MeshBuilder().geometry();
        posts.geometry.dispose(); posts.geometry = new MeshBuilder().geometry();
        for (const s of signs) { s.removeFromParent(); disposeSign(s); }
        signs = [];
        built = false;
    };

    useTimedFrame('mtb', (_s, dt) => {
        lookIn -= dt;
        if (lookIn > 0) return;
        lookIn = 0.5;
        const px = me.position.x, pz = me.position.z;
        const d = Math.min(...foot.map(([x, z]) => Math.hypot(x - px, z - pz)));
        if (d > DROP) { if (built) drop(); return; }
        dirt.visible = !sledding.snow;    // under the snow
        // the bicycles' places go with their tile (bikes/store.ts): back with it when it loads again
        if (built && hoops.some((h) => !slots.has(h.id))) addSlots(hoops);
        if (built || d > NEAR) return;
        const R = rapier.rapier, world = rapier.world;
        if (!R || !world) return;
        const dm = new MeshBuilder(), pm = new MeshBuilder(), sm = new MeshBuilder();
        if (!MTB_TRAILS.every((t) => buildDirt(dm, t) && buildPosts(pm, t))) return;
        const places = buildHoops(pm, sm);
        if (!places) return;
        const made = MTB_TRAILS.map((t) => footSign(t, postMat));
        if (made.some((s) => !s)) { for (const s of made) if (s) disposeSign(s); return; }
        for (const b of [pm, sm]) {
            const col = b.trimesh();
            if (col) colliders.push(world.createCollider(R.ColliderDesc.trimesh(col.vertices, col.indices)).handle);
        }
        hoops = places;
        addSlots(hoops);
        dirt.geometry.dispose(); dirt.geometry = dm.geometry();
        posts.geometry.dispose(); posts.geometry = pm.geometry();
        signs = made as Group[];
        for (const s of signs) root.add(s);
        built = true;
    });

    ctx.onUnmounted(() => { drop(); dirt.geometry.dispose(); posts.geometry.dispose(); postMat.dispose(); dirtMat.dispose(); });
    return () => <primitive object={root} />;
});

function disposeSign(s: Group) {
    s.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        const mat = o.material as MeshStandardMaterial;
        if (mat.map) { mat.map.dispose(); mat.dispose(); }   // (the posts' material is shared)
    });
}
