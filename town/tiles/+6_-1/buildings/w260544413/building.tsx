// IKEA Älmhult, Handelsvägen 4 (OSM w260544413): the store's big blue box with yellow IKEA letters,
// and the yellow entrance block at its north-west corner with glass bands and the
// "Ingång" entrance under a canopy. A steel stair up the north-west face, loading doors on the
// south side, flags by the entrance.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder, addFlatRoof, type XZ } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Side, Signs, floorOf, letters, post, sides } from '../../shop.ts';

const BLUE = new Color('#0b4f9a'), SEAM = new Color('#09437f'), YELLOW = new Color('#f2c200');
const PLINTH = new Color('#7c7f82'), COPING = new Color('#c9cccf'), ROOF = new Color('#b7babd');
const FRAME = new Color('#3a3f45'), DOOR = new Color('#8a8f94'), WHITE = new Color('#f2f2f0');
const FLAG_BLUE = new Color('#1f5fae'), FLAG_YELLOW = new Color('#f6c90e');

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const ring = g.footprint as XZ[];
    const idx = (x: number, z: number) => ring.reduce((b, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(ring[b][0] - x, ring[b][1] - z) ? i : b), 0);
    const F = floorOf(ring, ctx.props.heightAt), LOW = F - 0.8, H = 13, HY = 14;
    const body = new MeshBuilder(), glass = new MeshBuilder();
    const signs = new Signs();

    // the yellow entrance block: the stepped corner p9..p12 plus 12 m along the walls on each side
    const p8 = idx(1502.92, 102.91), p9 = idx(1486.39, 85.37), p12 = idx(1514.02, 69.01), p0 = idx(1589.95, -2.25);
    const along = (from: number, to: number, t: number): XZ => {
        const a = ring[from], b = ring[to], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [a[0] + ((b[0] - a[0]) / L) * t, a[1] + ((b[1] - a[1]) / L) * t];
    };
    const q1 = along(p9, p8, 12), q2 = along(p12, p0, 12);
    const q3: XZ = [q2[0] + q1[0] - ring[p9][0], q2[1] + q1[1] - ring[p9][1]];
    const front: XZ[] = [];
    for (let i = p9; i !== p12; i = (i + 1) % ring.length) front.push(ring[i]);
    const yRing: XZ[] = [...front, ring[p12], q2, q3, q1];

    // ---- the blue box -----------------------------------------------------------------
    const main = sides(ring);
    main.forEach((s, i) => {
        let t0 = 0, t1 = s.len;
        if (front.includes(ring[i])) return;                   // inside the yellow block's front
        if (i === p8) t1 = s.len - 12;                         // p8 -> p9: up to q1
        if (i === p12) t0 = 12;                                // p12 -> p0: from q2
        if (t1 <= t0) return;
        s.rect(body, t0, t1, LOW, F + H, 0, BLUE);
        s.rect(body, t0, t1, LOW, F + 0.5, 0.03, PLINTH);
        s.block(body, t0, t1, F + H - 0.35, F + H + 0.12, 0, 0.08, COPING);
        for (let t = t0 + 6; t < t1 - 1; t += 6) s.rect(body, t - 0.05, t + 0.05, F + 0.5, F + H - 0.35, 0.02, SEAM);
    });
    addFlatRoof(body, ring, [], F + H, ROOF);

    // the IKEA letters: over the parking (north-west face), the west face by the entrance, and towards road 23
    const sign = (s: Side, tc: number, w: number, y0: number, y1: number) =>
        signs.add(s, tc - w / 2, tc + w / 2, y0, y1, 0.12, letters('IKEA', '#ffd21f', 'Futura, "Century Gothic", Verdana, sans-serif', 800), 0.35);
    const nw = main[idx(1473.65, 130.37)], sw = main[idx(1548.71, 210.03)], east = main[idx(1673, 99)];
    sign(nw, nw.len / 2, 20, F + 6, F + 11.8);
    // the grey steel stair up the north-west face (emergency exit from the upper floor)
    {
        const t0 = nw.len * 0.12, run = 7, rise = 4.4, steps = 22, STAIR = new Color('#8b9095');
        for (let k = 0; k < steps; k++) {
            const t = t0 + (run * k) / steps, y = F + (rise * (k + 1)) / steps;
            nw.block(body, t, t + run / steps + 0.02, y - 0.05, y, 0.2, 1.4, STAIR);
        }
        nw.block(body, t0 + run, t0 + run + 2.2, F + rise - 0.12, F + rise, 0.2, 1.6, STAIR);
        for (const t of [t0 + run + 0.1, t0 + run + 2.1]) nw.block(body, t - 0.05, t + 0.05, F, F + rise, 1.45, 1.55, STAIR);
        for (let k = 0; k <= 6; k++) { const t = t0 + (run * k) / 6; nw.block(body, t - 0.03, t + 0.03, F + (rise * k) / 6, F + (rise * k) / 6 + 1.0, 1.35, 1.41, STAIR); }
        nw.block(body, t0 + run, t0 + run + 2.2, F + rise + 1.0, F + rise + 1.06, 1.5, 1.6, STAIR);
        nw.rect(body, t0 + run + 0.6, t0 + run + 1.6, F + rise, F + rise + 2.1, 0.03, FRAME);
    }
    sign(sw, sw.len - 24, 20, F + 6, F + 11.8);
    sign(east, east.len / 2, 24, F + 5.5, F + 12);

    // loading doors on the south side (towards road 23)
    const south = main[idx(1597.89, 163.88)];
    for (let k = 0; k < 7; k++) {
        const t = 8 + k * 7;
        if (t + 3.2 > south.len - 2) break;
        south.block(body, t - 0.3, t + 3.5, F - 0.1, F + 4.1, 0, 0.15, FRAME);
        south.rect(body, t, t + 3.2, F, F + 3.8, 0.16, DOOR);
        for (let y = F + 0.5; y < F + 3.8; y += 0.5) south.rect(body, t, t + 3.2, y - 0.03, y, 0.17, FRAME);
    }

    // ---- the yellow entrance block --------------------------------------------------------
    const ys = sides(yRing), back = ys.length - 3;            // q2 -> q3 and q3 -> q1 are on the roof
    ys.forEach((s, j) => {
        const roofOnly = j === back || j === back + 1;
        s.rect(body, 0, s.len, roofOnly ? F + H - 0.2 : LOW, F + HY, 0, YELLOW);
        if (!roofOnly) s.rect(body, 0, s.len, LOW, F + 0.5, 0.03, PLINTH);
        s.block(body, 0, s.len, F + HY - 0.3, F + HY + 0.1, 0, 0.08, YELLOW);
        if (roofOnly || s.len < 4) return;
        // the glass band, with mullions and transoms
        const a = 0.8, b = s.len - 0.8;
        const n = Math.max(1, Math.round((b - a) / 1.6));
        // the upper glass band and the dark glazed ground floor (Street View, May 2026)
        for (const [y0, y1] of [[F + 7.6, F + 12.2], [F + 0.4, F + 3.4]]) {
            s.rect(glass, a, b, y0, y1, 0.04, FRAME);
            for (const y of [y0, y1]) s.block(body, a, b, y - 0.08, y + 0.08, 0, 0.14, FRAME);
            for (let k = 0; k <= n; k++) { const t = a + ((b - a) * k) / n; s.block(body, t - 0.06, t + 0.06, y0, y1, 0, 0.14, FRAME); }
        }
        s.block(body, a, b, F + 9.85, F + 9.97, 0, 0.14, FRAME);
    });
    addFlatRoof(body, yRing, [], F + HY, ROOF);

    // the entrance, facing the parking: glass doors under a canopy, "Ingång" above it
    const ent = ys[0], e0 = ent.len * 0.4, e1 = e0 + 7.5;
    ent.rect(glass, e0, e1, F, F + 3.4, 0.05, FRAME);
    for (let t = e0; t <= e1 + 0.01; t += 1.875) ent.block(body, t - 0.06, t + 0.06, F, F + 3.4, 0, 0.12, FRAME);
    ent.block(body, e0, e1, F + 3.3, F + 3.5, 0, 0.12, FRAME);
    ent.block(body, e0 - 1, e1 + 1, F + 3.7, F + 4.0, 0, 2.4, FRAME);
    signs.add(ent, e0 + 1, e1 - 1, F + 4.4, F + 5.6, 0.05, letters('Ingång', '#d0201b', 'Helvetica, Arial, sans-serif', 700), 0.2);
    // three flag poles in front of the block
    for (let k = 0; k < 3; k++) {
        const [x, z] = ent.xz(1.5 + k * 2.2, 6);
        const y = ctx.props.heightAt(x, z);
        post(body, x, z, 0.12, 0.12, y - 0.2, y + 12, WHITE);
        // the flag hangs from the top along the wall: blue with the yellow cross
        const fl = (u0: number, u1: number, v0: number, v1: number, c: Color) => {
            const P = (u: number, v: number): [number, number, number] => [x + ent.d[0] * u + ent.o[0] * 0.02, y + 12 - v, z + ent.d[1] * u + ent.o[1] * 0.02];
            body.quad(P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), c, ent.n);
            body.quad(P(u0, v1), P(u1, v1), P(u1, v0), P(u0, v0), c, [-ent.n[0], 0, -ent.n[2]]);
        };
        fl(0.1, 1.9, 0.1, 1.3, FLAG_BLUE);
        fl(0.62, 0.84, 0.1, 1.3, FLAG_YELLOW);
        fl(0.1, 1.9, 0.6, 0.8, FLAG_YELLOW);
    }

    const bodyGeo = body.geometry(), glassGeo = glass.geometry();
    const bodyMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 });
    const glassMat = new MeshStandardMaterial({ color: '#2d4256', roughness: 0.12, metalness: 0.7 });
    const bodyMesh = new Mesh(bodyGeo, bodyMat), glassMesh = new Mesh(glassGeo, glassMat);
    bodyMesh.castShadow = bodyMesh.receiveShadow = true;
    const group = new Group();
    group.name = 'IKEA Älmhult';
    group.add(bodyMesh, glassMesh, ...signs.meshes);
    ctx.onUnmounted(() => { bodyGeo.dispose(); glassGeo.dispose(); bodyMat.dispose(); glassMat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});
