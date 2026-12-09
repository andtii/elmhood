// McDonald's Älmhult, Handelsvägen 2B (OSM w1413571652): a low restaurant in today's McDonald's
// style. Light panel walls, a big glass front, a dark green fascia with the golden M and
// "McDonald's", wooden slat panels at the corners, a white awning over the windows, a terrace
// under a wooden pergola with picnic tables, and a tall M pylon. See refs.md. The generated
// massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder, addFlatRoof, type XZ } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, floorOf, letters, post, sides } from '../../shop.ts';

const WALL = new Color('#e7e3d9'), GREEN = new Color('#1e4a37'), GREY = new Color('#3b3e40');
const WOOD = new Color('#b0602f'), WOOD_DARK = new Color('#7d4322'), WHITE = new Color('#f3f3f1');
const FRAME = new Color('#2f3336'), PLINTH = new Color('#6f7275'), ROOF = new Color('#8f9295');
const RED = new Color('#c8261b'), POLE = new Color('#d9dadb');
const M_FONT = '"Arial Rounded MT Bold", "Helvetica Rounded", Arial, sans-serif';

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const ring = g.footprint as XZ[];
    const F = floorOf(ring, ctx.props.heightAt), LOW = F - 0.8, H = 5.2;
    const body = new MeshBuilder(), glass = new MeshBuilder();
    const signs = new Signs();
    const S = sides(ring);
    // the faces by the way they look: north-west (the front, to Handelsvägen) and north-east (to IKEA)
    const facing = (dx: number, dz: number) => S.reduce((b, s) => (s.o[0] * dx + s.o[1] * dz > b.o[0] * dx + b.o[1] * dz ? s : b));
    const front = facing(-1, -1), side = facing(1, -1);

    for (const s of S) {
        const show = s === front || s === side;
        s.rect(body, 0, s.len, LOW, F + H, 0, WALL);
        s.rect(body, 0, s.len, LOW, F + 0.35, 0.03, PLINTH);
        // the fascia round the top: green with the name on the two show faces, dark grey elsewhere
        s.block(body, -0.25, s.len + 0.25, F + (show ? 4.0 : 4.5), F + 6.0, 0, 0.25, show ? GREEN : GREY);
        if (!show) {
            // a few small windows and a service door at the back
            for (let t = 4; t < s.len - 6; t += 7) s.rect(glass, t, t + 2.2, F + 1.2, F + 2.6, 0.04, FRAME);
            s.rect(body, s.len - 4.5, s.len - 3.4, F, F + 2.2, 0.04, GREY);
            continue;
        }
        // glass from corner panel to corner panel, mullions every ~2.4 m, a white awning above
        const a = 3, b = s.len - 3;
        s.rect(glass, a, b, F + 0.25, F + 3.6, 0.04, FRAME);
        const n = Math.round((b - a) / 2.4);
        for (let k = 0; k <= n; k++) { const t = a + ((b - a) * k) / n; s.block(body, t - 0.06, t + 0.06, F + 0.25, F + 3.6, 0, 0.1, FRAME); }
        s.block(body, a, b, F + 3.55, F + 3.75, 0, 0.12, FRAME);
        s.block(body, a - 0.2, b + 0.2, F + 3.75, F + 3.95, 0, 1.3, WHITE);
        // wooden slat panels at both ends, standing above the fascia
        for (const [t0, t1] of [[0.0, a], [b, s.len]] as const) {
            s.block(body, t0, t1, LOW, F + 6.6, 0, 0.05, WOOD_DARK);
            for (let t = t0 + 0.12; t < t1 - 0.05; t += 0.28) s.block(body, t - 0.05, t + 0.05, F, F + 6.6, 0.05, 0.3, WOOD);
        }
        // the golden M and the name on the fascia
        // the M left of the name as you face it: t grows to the right or to the left of a viewer
        const mid = s.len / 2, r = s.d[0] * s.o[1] - s.d[1] * s.o[0] > 0 ? 1 : -1, L = (x: number) => mid + r * x;
        signs.add(s, L(-9.2), L(-6.2), F + 4.05, F + 5.95, 0.27, letters('M', '#ffbc0d', M_FONT, 900), 0.45);
        signs.add(s, L(-5.8), L(8.5), F + 4.35, F + 5.65, 0.27, letters("McDonald's", '#ffffff', 'Helvetica, Arial, sans-serif', 700), 0.45);
    }
    // doors in the middle of the front
    {
        const m = front.len / 2;
        front.rect(body, m - 1.9, m + 1.9, F, F + 2.5, 0.07, FRAME);
        front.rect(glass, m - 1.8, m + 1.8, F + 0.05, F + 2.4, 0.08, FRAME);
        front.block(body, m - 0.04, m + 0.04, F, F + 2.5, 0.07, 0.14, FRAME);
    }
    addFlatRoof(body, ring, [], F + H, ROOF);
    // the parapet: the fascia's top seen from above
    for (const s of S) s.block(body, 0, s.len, F + H, F + 6.0, -0.3, 0, GREY);

    // ---- the terrace in front: wooden pergola on posts, picnic tables, a low railing ------------
    {
        const s = front, D = 6.5, y = (t: number, o: number) => ctx.props.heightAt(...s.xz(t, o));
        for (let t = 3.5; t <= s.len - 3.5 + 0.01; t += (s.len - 7) / 5) {
            const [x, z] = s.xz(t, D - 0.4), yy = y(t, D - 0.4);
            post(body, x, z, 0.22, 0.22, yy - 0.2, F + 3.3, WOOD);
        }
        s.block(body, 3.3, s.len - 3.3, F + 3.1, F + 3.35, D - 0.55, D - 0.25, WOOD);
        for (let t = 4; t < s.len - 3.5; t += 0.9) s.block(body, t - 0.06, t + 0.06, F + 3.35, F + 3.5, 1.2, D - 0.25, WOOD_DARK);
        s.block(body, 3.3, s.len - 3.3, F + 0.85, F + 0.95, D + 0.1, D + 0.16, GREY);
        for (let t = 3.4; t < s.len - 3.3; t += 2.2) s.block(body, t - 0.03, t + 0.03, F, F + 0.95, D + 0.1, D + 0.16, GREY);
        // picnic tables: top and two benches each
        for (let t = 5; t < s.len - 5; t += 4.2) {
            if (Math.abs(t - s.len / 2) < 2.5) continue;           // keep the way to the doors clear
            s.block(body, t - 0.9, t + 0.9, F + 0.72, F + 0.78, 2.6, 3.4, WOOD);
            for (const o of [2.25, 3.75]) s.block(body, t - 0.9, t + 0.9, F + 0.42, F + 0.47, o - 0.15, o + 0.15, WOOD);
            for (const tt of [t - 0.7, t + 0.7]) s.block(body, tt - 0.04, tt + 0.04, F, F + 0.72, 2.2, 3.8, GREY);
        }
    }

    // ---- the pylon at the north corner: a grey mast with a red box and the golden M ---------
    {
        const corner = front.xz(front.len + 4, 7), [x, z] = corner, y = ctx.props.heightAt(x, z);
        post(body, x, z, 0.7, 0.7, y - 0.3, y + 11, POLE);
        const top = y + 11, half = 1.7;
        const box: XZ[] = [[x - half, z - 0.35], [x + half, z - 0.35], [x + half, z + 0.35], [x - half, z + 0.35]];
        // turn the box to face along the front's normal
        const rot = (p: XZ): XZ => {
            const dx = p[0] - x, dz = p[1] - z, c = front.d[0], s2 = front.d[1];
            return [x + dx * c - dz * s2, z + dx * s2 + dz * c];
        };
        const rb = box.map(rot);
        for (const s of sides(rb)) {
            s.rect(body, 0, s.len, top, top + 3.4, 0, RED);
            if (s.len > 2) signs.add(s, 0.25, s.len - 0.25, top + 0.25, top + 3.15, 0.02, letters('M', '#ffbc0d', M_FONT, 900), 0.6);
        }
        addFlatRoof(body, rb, [], top + 3.4, RED);
        addFlatRoof(body, [...rb].reverse(), [], top, RED);
    }

    const bodyGeo = body.geometry(), glassGeo = glass.geometry();
    const bodyMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    const glassMat = new MeshStandardMaterial({ color: '#30404c', roughness: 0.1, metalness: 0.7 });
    const bodyMesh = new Mesh(bodyGeo, bodyMat), glassMesh = new Mesh(glassGeo, glassMat);
    bodyMesh.castShadow = bodyMesh.receiveShadow = true;
    const group = new Group();
    group.name = "McDonald's Älmhult";
    group.add(bodyMesh, glassMesh, ...signs.meshes);
    ctx.onUnmounted(() => { bodyGeo.dispose(); glassGeo.dispose(); bodyMat.dispose(); glassMat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

