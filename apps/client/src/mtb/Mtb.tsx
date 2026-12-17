// The MTB trails in the world (trails.ts): the ridden dirt down the hill, a marker post in the
// trail's colour every 25 m, and a sign at the foot of each. In the snow the dirt is under it and
// the hill is for sledding (sledding/); the posts and signs stand all year. Made once the ground
// under a trail has loaded, near the player only: one mesh of dirt, one of posts (solid), and a
// sign each; and a row of bicycle hoops with bicycles to ride (bikes/) at the red trail's foot, the one nearest Paradisskolan.
import { component } from 'sigx';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { bikeHoops, bikePlaces, MeshBuilder, standingBox, type BikePlace, type V3 } from '@elmhood/town-kit';
import { bikeId } from '@elmhood/protocol';
import { useRapier } from '@sigx/three-rapier';
import { useTimedFrame } from '../meter/timing.ts';
import { heightAt } from '../world/terrain.ts';
import { alongLine } from '../world/alongLine.ts';
import { dropPostSign, postSign } from '../world/postSign.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { me } from '../state.ts';
import { sledding } from '../sledding/state.ts';
import { environment } from '../sky/environment.ts';
import { addHandSlots, type Slot } from '../bikes/store.ts';
import { HOOPS, JUMPS, MTB_TRAILS, type Jump, type MtbTrail } from './trails.ts';

/** Drawn within this (m) of a trail's foot, let go beyond DROP. */
const NEAR = 450, DROP = 550;
/** A marker post this often (m), this far beside the trail's middle. */
const MARK = 25, SIDE = 1.4;
/** The dirt lies this far (m) over the ground. */
const UP = 0.035;

const DIRT = new Color('#7a5b3c'), DIRT_EDGE = new Color('#6a6a3e'), WOOD = new Color('#6b4a2f');

/** Points along a trail every `step` m with the way it runs there. */
const walk = (t: MtbTrail, step: number, from = 0) => alongLine(t.pts.flat(), step, from);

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
        standingBox(m, x, z, g - 0.3, g + 0.85, 0.06, 0.06, 1, 0, WOOD);
        standingBox(m, x, z, g + 0.85, g + 1.1, 0.065, 0.065, 1, 0, top);
    }
    return true;
}

/** The sign at a trail's foot: its name, colour and length on a board on two posts. */
function footSign(t: MtbTrail, posts: MeshStandardMaterial): Group | null {
    const end = walk(t, 1e9, Math.max(0, t.len - 6))[0];
    if (!end) return null;
    const x = end.x + end.uz * 2.4, z = end.z - end.ux * 2.4, g = heightAt(x, z);
    if (g == null) return null;
    const group = postSign({ w: 1.4, y: 1.6, at: 0.62, top: 2 }, posts, (d) => {
        d.fillStyle = '#f4efe2'; d.fillRect(0, 0, 512, 256);
        d.fillStyle = t.colour; d.fillRect(0, 0, 512, 70);
        d.fillStyle = '#ffffff'; d.textAlign = 'center';
        d.font = '800 50px system-ui, sans-serif'; d.fillText('MTB', 256, 54);
        d.fillStyle = '#2a2a2a';
        d.font = '700 54px system-ui, sans-serif'; d.fillText(t.name, 256, 142, 470);
        d.font = '600 40px system-ui, sans-serif'; d.fillText(`Paradisbacken · ${Math.round(t.len / 10) * 10} m`, 256, 214, 480);
    });
    group.position.set(x, g, z);
    // facing back up the trail, towards whoever comes down it (and whoever stands at its foot)
    group.rotation.y = Math.atan2(end.ux, end.uz);
    return group;
}

/** A dirt kicker on the trail for the BMXes (into `m`, and solid into `solid`): a wedge from the
 *  ground at its foot up to its lip, and straight down behind; false without ground. */
function buildJump(m: MeshBuilder, solid: MeshBuilder, j: Jump): boolean {
    const rx = -j.uz, rz = j.ux, hw = j.w / 2;
    const at = (along: number, across: number, up: number): V3 | null => {
        const x = j.x + j.ux * along + rx * across, z = j.z + j.uz * along + rz * across, g = heightAt(x, z);
        return g == null ? null : [x, g + up, z];
    };
    const fl = at(0, -hw, -0.05), fr = at(0, hw, -0.05), ll = at(j.len, -hw, j.h), lr = at(j.len, hw, j.h);
    const bl = at(j.len, -hw, -0.3), br = at(j.len, hw, -0.3);
    if (!fl || !fr || !ll || !lr || !bl || !br) return false;
    const slope = j.h / j.len, up: V3 = [-j.ux * slope, 1, -j.uz * slope];
    for (const b of [m, solid]) {
        b.quad(fl, fr, lr, ll, DIRT, up);
        b.quad(ll, lr, br, bl, DIRT_EDGE, [j.ux, 0, j.uz]);
        b.quad(fl, ll, bl, fl, DIRT_EDGE, [-rx, 0, -rz]);
        b.quad(fr, br, lr, fr, DIRT_EDGE, [rx, 0, rz]);
    }
    return true;
}

/** The bicycle hoops beside the red trail's foot (into `m`, their block into `solid`): the places
 *  of their bicycles, or null without ground. */
function buildHoops(m: MeshBuilder, solid: MeshBuilder): Slot[] | null {
    const s = HOOPS[0]!, { x, z } = s;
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
    let colliders: number[] = [], built = false, lookIn = 0;
    let signs: Group[] = [];
    const foot = MTB_TRAILS.map((t) => t.pts.at(-1)!);

    const drop = () => {
        for (const h of colliders) dropCollider(rapier.world, h);
        colliders = [];
        dirt.geometry.dispose(); dirt.geometry = new MeshBuilder().geometry();
        posts.geometry.dispose(); posts.geometry = new MeshBuilder().geometry();
        for (const s of signs) dropPostSign(s);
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
        if (built || d > NEAR) return;
        const R = rapier.rapier, world = rapier.world;
        if (!R || !world) return;
        const dm = new MeshBuilder(), pm = new MeshBuilder(), sm = new MeshBuilder();
        if (!MTB_TRAILS.every((t) => buildDirt(dm, t) && buildPosts(pm, t))) return;
        if (!JUMPS.every((j) => buildJump(pm, sm, j))) return;
        const places = buildHoops(pm, sm);
        if (!places) return;
        const made = MTB_TRAILS.map((t) => footSign(t, postMat));
        if (made.some((s) => !s)) { for (const s of made) if (s) dropPostSign(s); return; }
        for (const b of [pm, sm]) {
            const col = b.trimesh();
            if (col) colliders.push(world.createCollider(R.ColliderDesc.trimesh(col.vertices, col.indices)).handle);
        }
        addHandSlots(places);
        dirt.geometry.dispose(); dirt.geometry = dm.geometry();
        posts.geometry.dispose(); posts.geometry = pm.geometry();
        signs = made as Group[];
        for (const s of signs) root.add(s);
        built = true;
    });

    ctx.onUnmounted(() => { drop(); dirt.geometry.dispose(); posts.geometry.dispose(); postMat.dispose(); dirtMat.dispose(); });
    return () => <primitive object={root} />;
});
