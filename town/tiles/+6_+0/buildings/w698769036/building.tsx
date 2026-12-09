// Live! Älmhult (OSM w698769036, in Älmhults Handelsplats): the event hall. Its south-west front
// is grey horizontal sheet metal with big yellow "Live!" letters and a dark entrance block with
// glass doors; the other walls are light panels with roll-up doors and a steel stair to a door
// upstairs. See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder, addFlatRoof, type XZ } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, floorOf, letters, sides } from '../../shop.ts';

const METAL = new Color('#666b71'), GROOVE = new Color('#54585d'), PANEL = new Color('#e2e3e0'), SEAM = new Color('#c9cac7');
const DARK = new Color('#3b3e42'), FRAME = new Color('#2b2e31'), PLINTH = new Color('#77797b'), ROOF = new Color('#9a9da0');
const DOOR = new Color('#b9bcbf'), STEEL = new Color('#d8d9d6');

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const ring = g.footprint as XZ[];
    const F = floorOf(ring, ctx.props.heightAt), LOW = F - 0.8, H = 9.5;
    const body = new MeshBuilder(), glass = new MeshBuilder();
    const signs = new Signs();
    const S = sides(ring);
    // the front: the longest wall facing south-west (towards IKEA and the parking)
    const front = S.filter((s) => s.o[0] < 0 && s.o[1] > 0).reduce((b, s) => (s.len > b.len ? s : b));
    const back = S.reduce((b, s) => (s.o[0] + -s.o[1] > b.o[0] + -b.o[1] ? s : b));   // faces north-east

    for (const s of S) {
        const metal = s.o[0] < 0 && s.o[1] > 0;                // the south-west walls are sheet metal
        s.rect(body, 0, s.len, LOW, F + H, 0, metal ? METAL : PANEL);
        s.rect(body, 0, s.len, LOW, F + 0.4, 0.03, PLINTH);
        s.block(body, 0, s.len, F + H - 0.25, F + H + 0.1, 0, 0.08, metal ? DARK : SEAM);
        if (metal) for (let y = F + 0.9; y < F + H - 0.3; y += 0.6) s.rect(body, 0, s.len, y - 0.04, y, 0.015, GROOVE);
        else for (let t = 3; t < s.len - 0.5; t += 3) s.rect(body, t - 0.03, t + 0.03, F + 0.4, F + H - 0.25, 0.015, SEAM);
    }
    addFlatRoof(body, ring, [], F + H, ROOF);

    // the entrance: a dark block standing out from the front, glass doors, a glass strip above
    {
        const s = front, c = s.len * 0.62, w = 10;
        s.block(body, c - w / 2, c + w / 2, LOW, F + H + 0.4, 0, 0.45, DARK);
        s.rect(glass, c - 3.6, c + 3.6, F, F + 2.7, 0.47, FRAME);
        for (let t = c - 3.6; t <= c + 3.61; t += 1.8) s.block(body, t - 0.05, t + 0.05, F, F + 2.7, 0.45, 0.55, FRAME);
        s.block(body, c - 3.7, c + 3.7, F + 2.7, F + 2.85, 0.45, 0.55, FRAME);
        s.rect(glass, c - 3.6, c + 3.6, F + 3.4, F + 4.4, 0.47, FRAME);
        s.block(body, c - 4.2, c + 4.2, F + 2.95, F + 3.15, 0.45, 2.0, FRAME);   // canopy over the doors
        // the big letters on the sheet metal, left of the entrance block as you face it
        signs.add(s, 2, c - w / 2 - 1, F + 4.2, F + 8.8, 0.06, letters('Live!', '#f0c400', 'Helvetica, Arial, sans-serif', 800), 0.15);
        signs.add(s, c - w / 2 + 0.6, c + w / 2 - 0.6, F + 6.2, F + 8.2, 0.47, letters('Live!', '#f0c400', 'Helvetica, Arial, sans-serif', 800), 0.2);
    }

    // the back (north-east): roll-up doors, and a steel stair to a door on the upper level
    {
        const s = back;
        for (let k = 0; k < 3; k++) {
            const t = 6 + k * 6;
            if (t + 4 > s.len - 14) break;
            s.block(body, t - 0.2, t + 4.2, F - 0.1, F + 4.6, 0, 0.12, SEAM);
            s.rect(body, t, t + 4, F, F + 4.4, 0.13, DOOR);
            for (let y = F + 0.4; y < F + 4.4; y += 0.4) s.rect(body, t, t + 4, y - 0.025, y, 0.14, SEAM);
        }
        const t0 = s.len - 13, run = 8, rise = 4.2, steps = 24;
        for (let k = 0; k < steps; k++) {
            const t = t0 + (run * k) / steps, y = F + (rise * (k + 1)) / steps;
            s.block(body, t, t + run / steps + 0.02, y - 0.05, y, 0.2, 1.4, STEEL);
        }
        s.block(body, t0 + run, t0 + run + 2.4, F + rise - 0.1, F + rise, 0.2, 1.6, STEEL);       // landing
        for (const t of [t0 + run + 0.1, t0 + run + 2.3]) s.block(body, t - 0.05, t + 0.05, F, F + rise, 1.45, 1.55, STEEL);
        s.block(body, t0 + run, t0 + run + 2.4, F + rise + 1.0, F + rise + 1.06, 1.5, 1.6, STEEL);  // railing
        s.rect(body, t0 + run + 0.6, t0 + run + 1.7, F + rise, F + rise + 2.1, 0.03, DOOR);
    }

    const bodyGeo = body.geometry(), glassGeo = glass.geometry();
    const bodyMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 });
    const glassMat = new MeshStandardMaterial({ color: '#2e3c48', roughness: 0.1, metalness: 0.7 });
    const bodyMesh = new Mesh(bodyGeo, bodyMat), glassMesh = new Mesh(glassGeo, glassMat);
    bodyMesh.castShadow = bodyMesh.receiveShadow = true;
    const group = new Group();
    group.name = 'Live! Älmhult';
    group.add(bodyMesh, glassMesh, ...signs.meshes);
    ctx.onUnmounted(() => { bodyGeo.dispose(); glassGeo.dispose(); bodyMat.dispose(); glassMat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});
