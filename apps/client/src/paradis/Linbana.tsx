// Paradisbackens linbana in the world (lift.ts): the foot and the top station with their bull
// wheels, the towers and the two ropes, the chairs going round (from the server clock, so every
// client has them at the same places), the chair under the player while they ride, a sign at the
// foot and one at the top and, in the snow, a rack of pulkor beside it. Made once the ground under it has loaded, near
// the player only; the towers and the stations' posts are solid.
import { component } from 'sigx';
import {
    BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D,
    Quaternion, TorusGeometry, Vector3, type BufferGeometry,
} from 'three';
import { bikeHoops, bikePlaces, MeshBuilder, standingBox, type BikePlace } from '@elmhood/town-kit';
import { bikeId } from '@elmhood/protocol';
import { useRapier } from '@sigx/three-rapier';
import { solidMesh } from '../physics/solidMesh.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { heightAt } from '../world/terrain.ts';
import { joined, painted, rod } from '../world/painted.ts';
import { dropPostSign, postSign } from '../world/postSign.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { serverNow } from '../net/clock.ts';
import { me } from '../state.ts';
import { sledding } from '../sledding/state.ts';
import { pulka } from '../sledding/gear.ts';
import { figureMaterial } from '../kuller/material.ts';
import { environment } from '../sky/environment.ts';
import { addHandSlots, type Slot } from '../bikes/store.ts';
import { BIKE_HOOPS, BMX_RACK, LIFT, LIFTS, chairAt, hutAt, loopLength, onLine, rideSeat, type LiftLine, type Tower } from './lift.ts';
import { linbana, towersOf } from './state.ts';

/** Made within this (m) of the lift's middle, let go beyond DROP. */
const NEAR = 450, DROP = 550;
const STEEL = '#7d858c', DARK = '#2b2f33', CONCRETE = new Color('#a7a49c'), HUT = new Color('#b5412f'), ROOF = new Color('#3b3f44');
const SEAT = '#2f6fd6', POLE = new Color('#7d858c');
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** A chair, its seat's front edge middle at the origin, facing -z: the hanger up to the rope's grip. */
function chairGeometry(): BufferGeometry {
    const h = LIFT.hang;
    return joined([
        painted(rod(v(0, h, 0.15), v(0, 0.95, 0.15), 0.03), STEEL),
        painted(rod(v(-0.55, 0.95, 0.15), v(0.55, 0.95, 0.15), 0.025), STEEL),
        painted(rod(v(-0.55, 0.95, 0.15), v(-0.55, 0.05, 0.15), 0.025), STEEL),
        painted(rod(v(0.55, 0.95, 0.15), v(0.55, 0.05, 0.15), 0.025), STEEL),
        painted(new BoxGeometry(1.1, 0.06, 0.48).translate(0, 0.02, -0.08), SEAT),
        painted(new BoxGeometry(1.1, 0.5, 0.05).translate(0, 0.3, 0.17), SEAT),
        // the bar in front, and the foot rest under it
        painted(rod(v(-0.55, 0.62, 0.15), v(-0.55, 0.62, -0.42), 0.018), DARK),
        painted(rod(v(0.55, 0.62, 0.15), v(0.55, 0.62, -0.42), 0.018), DARK),
        painted(rod(v(-0.55, 0.62, -0.42), v(0.55, 0.62, -0.42), 0.018), DARK),
        painted(rod(v(0, 0.62, -0.42), v(0, -0.35, -0.5), 0.018), DARK),
        painted(rod(v(-0.3, -0.35, -0.5), v(0.3, -0.35, -0.5), 0.02), DARK),
    ]);
}

/** The towers, the ropes, the stations (into `m`), what is solid of them (into `solid`). */
function buildLine(l: LiftLine, ts: readonly Tower[], parts: BufferGeometry[], m: MeshBuilder, solid: MeshBuilder) {
    const half = LIFT.gauge / 2;
    // the ropes: straight from tower to tower, up on the right, down on the left
    for (const side of [half, -half]) for (let i = 1; i < ts.length; i++) {
        const a = ts[i - 1]!, b = ts[i]!, pa = onLine(l, a.s, side), pb = onLine(l, b.s, side);
        parts.push(painted(rod(v(pa.x, a.top, pa.z), v(pb.x, b.top, pb.z), 0.028), DARK));
    }
    // round the bull wheels at both ends
    for (const t of [ts[0]!, ts[ts.length - 1]!]) {
        const c = onLine(l, t.s, 0);
        parts.push(painted(new TorusGeometry(half, 0.05, 6, 28).rotateX(Math.PI / 2).translate(c.x, t.top, c.z), STEEL));
        parts.push(painted(new CylinderGeometry(0.35, 0.35, 0.5, 12).translate(c.x, t.top + 0.25, c.z), DARK));
    }
    for (let i = 0; i < ts.length; i++) {
        const t = ts[i]!, station = i === 0 || i === ts.length - 1;
        if (station) {
            // the wheel's frame: two legs either side, a beam over the wheel
            const back = i === 0 ? -1 : 1, mid = onLine(l, t.s + back * 0.4, 0);
            for (const s of [-1.1, 1.1]) {
                const p = onLine(l, t.s + back * 0.4, s);
                const g = heightAt(p.x, p.z) ?? t.ground;
                standingBox(m, p.x, p.z, g - 0.3, t.top + 0.7, 0.12, 0.12, l.ux, l.uz, POLE);
                standingBox(solid, p.x, p.z, g - 0.3, t.top + 0.7, 0.14, 0.14, l.ux, l.uz, POLE);
            }
            standingBox(m, mid.x, mid.z, t.top + 0.6, t.top + 0.8, 0.15, 1.3, l.ux, l.uz, POLE);
            // a concrete pad where one gets on and off, and the attendant's hut on the left
            const pad = onLine(l, t.s + (i === 0 ? -1.5 : 2), half);
            standingBox(m, pad.x, pad.z, t.ground - 0.4, t.ground + 0.04, 2.2, 1.6, l.ux, l.uz, CONCRETE);
            const hut = hutAt(l, i > 0);
            const hg = heightAt(hut.x, hut.z) ?? t.ground;
            standingBox(m, hut.x, hut.z, hg - 0.3, hg + 2.3, 1.2, 1.2, l.ux, l.uz, HUT);
            standingBox(m, hut.x, hut.z, hg + 2.3, hg + 2.5, 1.45, 1.45, l.ux, l.uz, ROOF);
            standingBox(solid, hut.x, hut.z, hg - 0.3, hg + 2.5, 1.2, 1.2, l.ux, l.uz, HUT);
            continue;
        }
        // a tower: the pole, the cross arm, a sheave train under each rope
        standingBox(m, t.x, t.z, t.ground - 0.5, t.top + 0.35, 0.18, 0.18, l.ux, l.uz, POLE);
        standingBox(solid, t.x, t.z, t.ground - 0.5, t.top + 0.35, 0.2, 0.2, l.ux, l.uz, POLE);
        const arm = onLine(l, t.s, 0);
        standingBox(m, arm.x, arm.z, t.top + 0.25, t.top + 0.42, 0.1, half + 0.4, l.ux, l.uz, POLE);
        for (const side of [half, -half]) {
            const p = onLine(l, t.s, side);
            standingBox(m, p.x, p.z, t.top + 0.02, t.top + 0.26, 0.6, 0.06, l.ux, l.uz, new Color(DARK));
        }
    }
}

/** The sign at the foot, facing whoever comes to get on, or the one at the `top`, beside where the chairs go down. */
function sign(l: LiftLine, ts: readonly Tower[], posts: MeshStandardMaterial, top = false): Group {
    const g = postSign({ w: 1.6, y: 1.7, at: 0.7, top: 2.1 }, posts, (d) => {
        d.fillStyle = '#f4efe2'; d.fillRect(0, 0, 512, 256);
        d.fillStyle = '#1d3f5e'; d.fillRect(0, 0, 512, 76);
        d.fillStyle = '#ffffff'; d.textAlign = 'center';
        d.font = '800 52px system-ui, sans-serif'; d.fillText('LINBANAN', 256, 58);
        d.fillStyle = '#2a2a2a';
        d.font = '700 46px system-ui, sans-serif'; d.fillText(top ? 'Ner till foten' : 'Upp till toppen', 256, 140, 470);
        d.font = '600 36px system-ui, sans-serif'; d.fillText('Cykel, BMX och pulka hängs på', 256, 206, 480);
    });
    const p = top ? onLine(l, l.len - 2.2, -LIFT.gauge / 2 - 2.6) : onLine(l, -2.4, LIFT.gauge / 2 + 8);   // (out of the way from the BMXes to the lift)
    g.position.set(p.x, heightAt(p.x, p.z) ?? ts[top ? ts.length - 1 : 0]!.ground, p.z);
    g.rotation.y = top ? l.yaw : l.yaw + Math.PI;
    return g;
}

/** Six pulkor in a rack beside where one gets on (seen only in the snow). */
function pulkaRack(l: LiftLine, ts: readonly Tower[]): BufferGeometry {
    const parts: BufferGeometry[] = [], q = new Quaternion(), mtx = new Matrix4(), one = pulka(1);
    const yaw = l.yaw + Math.PI / 2;
    for (let i = 0; i < 6; i++) {
        const p = onLine(l, -3.2 + i * 0.6, LIFT.gauge / 2 + 2.2);
        const g = heightAt(p.x, p.z) ?? ts[0]!.ground;
        // standing on their back ends against the rail, leaning back
        q.setFromEuler(new Object3D().rotation.set(-1.2, yaw, 0, 'YXZ'));
        mtx.compose(v(p.x, g + 0.05, p.z), q, v(1, 1, 1));
        parts.push(one.clone().applyMatrix4(mtx));
    }
    const a = onLine(l, -3.6, LIFT.gauge / 2 + 2.75), b = onLine(l, 0, LIFT.gauge / 2 + 2.75);
    const ga = heightAt(a.x, a.z) ?? ts[0]!.ground, gb = heightAt(b.x, b.z) ?? ts[0]!.ground;
    parts.push(painted(rod(v(a.x, ga + 0.75, a.z), v(b.x, gb + 0.75, b.z), 0.04), '#6b4a2f'));
    for (const p of [a, b]) parts.push(painted(rod(v(p.x, (heightAt(p.x, p.z) ?? ga) - 0.2, p.z), v(p.x, ga + 0.8, p.z), 0.05), '#6b4a2f'));
    return joined(parts);
}

/** The bicycle hoops beside the foot station (into `m`, their block into `solid`): the places of
 *  their bicycles (bikes/), handed to the bicycles' store. */
function buildHoops(i: number, m: MeshBuilder, solid: MeshBuilder): Slot[] {
    const h = BIKE_HOOPS[i]!, got: BikePlace[] = [], take = bikePlaces.take;
    // the hoops hand their places to the bicycles' store (bikes/store.ts): here, to us first
    bikePlaces.take = (p) => { got.push(p); };
    try { bikeHoops({ m, solid, y: (px, pz) => heightAt(px, pz) ?? 0, month: Number(environment.date.slice(5, 7)) }, h.x, h.z, Math.atan2(h.ux, h.uz), 5, 1); }
    finally { bikePlaces.take = take; }
    return got.map((p) => ({ ...p, id: bikeId(p.x, p.z) }));
}

export const Linbana = component((ctx) => {
    const root = new Group();
    root.name = 'linbana';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.15 });
    const postMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const chairGeo = chairGeometry();
    const rapier = useRapier();
    const l = LIFTS[0];
    type Made = { line: Mesh; frame: Mesh; chairs: InstancedMesh; rack: Mesh; signs: Group[]; colliders: number[]; ts: Tower[] };
    let made: Made | null = null, lookIn = 0;
    const n = l ? Math.floor(loopLength(l) / LIFT.spacing) : 0;
    const mtx = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), at = new Vector3(), one = new Vector3(1, 1, 1);

    const drop = () => {
        if (!made) return;
        for (const h of made.colliders) dropCollider(rapier.world, h);
        made.line.geometry.dispose(); made.frame.geometry.dispose(); made.rack.geometry.dispose();
        made.signs.forEach(dropPostSign);
        root.clear();
        made = null;
    };

    function make(l: LiftLine, ts: Tower[]): Made | null {
        const R = rapier.rapier, world = rapier.world;
        if (!R || !world) return null;
        const parts: BufferGeometry[] = [], m = new MeshBuilder(), solid = new MeshBuilder();
        buildLine(l, ts, parts, m, solid);
        addHandSlots(buildHoops(0, m, solid));
        const line = new Mesh(joined(parts), mat), frame = new Mesh(m.geometry(), postMat);
        line.castShadow = true; frame.castShadow = true; frame.receiveShadow = true;
        const chairs = new InstancedMesh(chairGeo, mat, n + 1);
        chairs.castShadow = true;
        chairs.frustumCulled = false;
        const rack = new Mesh(pulkaRack(l, ts), figureMaterial);
        rack.castShadow = true;
        const signs = [sign(l, ts, postMat), sign(l, ts, postMat, true)];
        const colliders: number[] = [];
        const col = solid.trimesh();
        if (col) colliders.push(solidMesh(world, R, col));
        root.add(line, frame, chairs, rack, ...signs);
        return { line, frame, chairs, rack, signs, colliders, ts };
    }

    useTimedFrame('linbana', (_s, dt) => {
        if (!l) return;
        lookIn -= dt;
        if (lookIn <= 0) {
            lookIn = 0.5;
            const mid = onLine(l, l.len / 2, 0), d = Math.hypot(mid.x - me.position.x, mid.z - me.position.z);
            if (d > DROP) { drop(); return; }
            // (the towers are kept, their ground may have gone since: what stands at the foot waits for it)
            const h = BIKE_HOOPS[0]!, ground = [h, BMX_RACK].every((p) => heightAt(p.x, p.z) != null);
            if (!made && d < NEAR && ground) { const ts = towersOf(0); if (ts) made = make(l, ts); }
            if (made) made.rack.visible = sledding.snow;
        }
        if (!made) return;
        // the chairs round the loop, where the rope has them now
        const p0 = (serverNow() / 1000) * LIFT.v;
        for (let i = 0; i < n; i++) {
            const c = chairAt(l, made.ts, p0 + i * LIFT.spacing);
            q.setFromAxisAngle(up, c.yaw);
            made.chairs.setMatrixAt(i, mtx.compose(at.set(c.x, c.y, c.z), q, one));
        }
        // and ours, under us while we ride
        const r = linbana.ride;
        if (r) {
            const c = rideSeat(r, made.ts);
            q.setFromAxisAngle(up, c.yaw);
            made.chairs.setMatrixAt(n, mtx.compose(at.set(c.x, c.y, c.z), q, one));
        }
        made.chairs.count = r ? n + 1 : n;
        made.chairs.instanceMatrix.needsUpdate = true;
    });

    ctx.onUnmounted(() => { drop(); chairGeo.dispose(); mat.dispose(); postMat.dispose(); });
    return () => <primitive object={root} />;
});
