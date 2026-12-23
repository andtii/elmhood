// Only a diver sees the local patch. Keep the stones, plants and finds fixed while the fish move.
import { placeChance } from '@elmhood/town-kit';
import { BatchedMesh, Color, Frustum, Sphere, type Camera, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import { instanceView } from '../world/few.ts';
import { thingModel } from '../world/gardens/models.ts';
import { heightAt } from '../world/terrain.ts';
import { waterAt } from '../world/light/state.ts';
import { BATHS } from './places.ts';
import { findsBy } from './finds.ts';
import { lostPaddle, plant, stripedStone, sunkenLog, toyBoat } from './lakeModels.ts';
import { shoal } from './fish.ts';

/** Metre grid, with little groups and bare sand between. */
export function stoneSize(x: number, z: number) {
    const patch = Math.sin(x * 0.63 + z * 0.31) + Math.cos(z * 0.78);
    const v = placeChance(x, z, 17);
    return v < 0.43 - patch * 0.22 ? 0 : 0.055 + 0.42 * placeChance(x, z, 5) ** 3;
}

export function bed() {
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    mat.defines = { NO_WEATHER: '' };
    const radius = 12;
    const mesh = new Group();
    const stone = new InstancedMesh(thingModel('stone', 0.42).rest.geometry(), mat, (2 * radius + 1) ** 2);
    const lily = new InstancedMesh(plant(true), mat, 36), reeds = new InstancedMesh(plant(false), mat, 48);
    stone.name = 'boulders'; lily.name = 'lilies'; reeds.name = 'reeds';
    stone.setColorAt(0, new Color());
    const scenery = [stone, lily, reeds];
    const frustum = new Frustum(), sphere = new Sphere();
    let looking = false;
    function sees(x: number, y: number, z: number, r: number) {
        sphere.center.set(x, y, z); sphere.radius = r;
        return !looking || frustum.intersectsSphere(sphere);
    }
    const views = scenery.map((part) => instanceView(part, sees));
    const perch = shoal(false, sees), pike = shoal(true, sees);
    mesh.add(perch.mesh, pike.mesh);
    for (const part of scenery) { part.frustumCulled = false; mesh.add(part); }
    // A single batch for the sparse, different shapes. Reserve all slots once per dive.
    const models = [stripedStone().toNonIndexed(), lostPaddle(), toyBoat(), sunkenLog()];
    const logs = 8, batch = new BatchedMesh(logs + 3, models.reduce((n, g) => n + g.attributes.position.count, 0), 0, mat);
    batch.name = 'logs and finds';
    batch.frustumCulled = batch.perObjectFrustumCulled = batch.sortObjects = false;
    const balls = Array.from({ length: logs + 3 }, () => new Sphere());
    for (const g of models) {
        const id = batch.addGeometry(g);
        for (let i = 0; i < (g === models[3] ? logs : 1); i++) batch.addInstance(id);
        g.dispose();
    }
    mesh.add(batch);
    const slot = { stone: 0, paddle: 1, boat: 2 };
    const finds = BATHS.flatMap(({ decks }) => findsBy(decks.at(-1)!));
    function nearFind(x: number, z: number, margin: number) {
        for (let i = 0; i < finds.length; i++) {
            const f = finds[i]!;
            if (Math.abs(f.x - x) < margin && Math.abs(f.z - z) < margin) return true;
        }
        return false;
    }
    const m = new Matrix4(), scale = new Vector3(), color = new Color();
    function put(part: InstancedMesh, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number) {
        if (part.count < part.instanceMatrix.count) part.setMatrixAt(part.count++, m.makeRotationY(yaw).scale(scale.set(sx, sy, sz)).setPosition(x, y, z));
    }
    function place(id: number, x: number, y: number, z: number, yaw: number) {
        batch.setMatrixAt(id, m.makeRotationY(yaw).setPosition(x, y, z));
        batch.getBoundingSphereAt(batch.getGeometryIdAt(id), balls[id]!);
        balls[id]!.applyMatrix4(m);
    }
    let cx = Infinity, cz = Infinity;
    function populate(x: number, z: number, level: number) {
        let next = 3;
        for (const ball of balls) ball.makeEmpty();
        cx = Math.round(x); cz = Math.round(z);
        for (const part of scenery) part.count = 0;
        for (let i = cx - radius; i <= cx + radius; i++) for (let j = cz - radius; j <= cz + radius; j++) {
            const r = stoneSize(i, j);
            const chance = placeChance(i, j, 19);
            if ((!r && chance >= 0.2) || (i - cx) ** 2 + (j - cz) ** 2 > radius * radius) continue;
            const px = i + placeChance(i, j, 2), pz = j + placeChance(i, j, 3);
            if (nearFind(px, pz, chance < 0.006 ? 2.3 : 1.3)) continue;
            const l = waterAt(px, pz);
            if (l == null || Math.abs(l - level) > 0.3) continue;
            const g = heightAt(px, pz);
            if (g == null || g > l - 0.4) continue;
            const a = placeChance(i, j, 8), depth = l - g;
            if (chance < 0.2 && depth < 1.35) put(reeds, px, g, pz, 6.28 * a, 1, depth, 1);
            else if (chance < 0.052 && depth < 2.45) put(lily, px, g, pz, 6.28 * a, 1, depth, 1);
            else if (chance < 0.006 && depth > 1.5 && next < balls.length) place(next++, px, g, pz, 6.28 * a);
            else if (r && depth >= 0.75) {
                stone.setColorAt(stone.count, color.setRGB(0.73, 0.69, 0.55).multiplyScalar(0.55 + a));
                put(stone, px, g, pz, 6.28 * a, 1.45 * r, r * (0.46 + 0.5 * a), r);
            }
        }
        for (const f of finds) {
            if (Math.hypot(f.x - x, f.z - z) > radius) continue;
            const g = heightAt(f.x, f.z);
            if (g != null && g < level - 1) place(slot[f.kind], f.x, g, f.z, f.yaw);
        }
        for (const view of views) view.capture();
    }
    function frame(x: number, y: number, z: number, level: number, dt: number, t: number, camera?: Camera, far = Infinity) {
        // Three's fog ends at a depth along the view axis. Bring the far clip plane in to match.
        looking = !!camera;
        if (camera) {
            frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
            const end = frustum.planes[4]!;
            end.constant -= Math.max(0, end.distanceToPoint(camera.position) - far);
        }
        perch.frame(x, y, z, level, dt, t);
        pike.frame(x, y, z, level, dt, t);
        if (Math.abs(cx - x) >= 1.8 || Math.abs(cz - z) >= 1.8) populate(x, z, level);
        for (let i = 0; i < views.length; i++) views[i]!.show();
        batch.visible = false;
        for (let i = 0; i < balls.length; i++) {
            const b = balls[i]!;
            const visible = !b.isEmpty() && (!looking || frustum.intersectsSphere(b));
            batch.setVisibleAt(i, visible);
            if (visible) batch.visible = true;
        }
    }
    return { mesh, frame, dispose() {
        for (const part of scenery) { part.dispose(); part.geometry.dispose(); }
        batch.dispose(); mat.dispose(); perch.dispose(); pike.dispose();
    } };
}
