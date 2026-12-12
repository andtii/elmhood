// Hand-placed things for tile +0_+0 (the station area): the footbridge, and the street furniture
// in props.ts (flagpoles at Kommunhuset).
//
// The footbridge over the tracks at the station (Älmhult resecentrum, glazed 2016) is built in
// footbridge.ts from OSM's ways and photos (refs.md): a galvanised truss outside full-height
// glass, a timber ceiling, three glazed lift towers (their cars run in the lift layer, lifts.ts),
// the covered island stair, the station side's steel flights and covered square stair, and the
// covered stair on the IKEA side. Everything you walk on or into is one fixed trimesh collider.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { SignSheet } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, removeLamps } from '../../../apps/client/src/sky/lamps.ts';
import { buildFootbridge } from './footbridge.ts';
import { buildProps } from './props.ts';
import { kurragommaSign, mergeTrimesh } from './kurragomma.ts';

const LAMPS = 'footbridge +0_+0';

export default component<TileLayerProps>((ctx) => {
    const fb = buildFootbridge(ctx.props.heightAt);
    const root = new Group();
    root.name = 'footbridge';
    const metal = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 });
    const matte = new MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
    const glass = new MeshStandardMaterial({ color: '#a9c0cb', roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.22, side: DoubleSide, depthWrite: false });
    // the downlights, the strip under the deck and the call buttons: a little light by day, bright at night
    const lights = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: new Color('#ffe7bd'), emissiveIntensity: 0.2 });
    const parts: [typeof fb.frame, MeshStandardMaterial, boolean][] = [[fb.frame, metal, true], [fb.matte, matte, true], [fb.glass, glass, false], [fb.glow, lights, false]];
    for (const [g, m, shadow] of parts) {
        const mesh = new Mesh(g, m);
        mesh.castShadow = shadow;
        mesh.receiveShadow = m !== glass;
        root.add(mesh);
    }
    const glowMesh = root.children[3] as Mesh;
    glowMesh.onBeforeRender = () => { lights.emissiveIntensity = 0.2 + 1.6 * (1 - environment.daylight); };
    // the signs: one sheet, one draw call
    const sheet = new SignSheet();
    for (const s of fb.signs) sheet.add(s.left, s.right, s.h, { text: s.text, fg: s.fg, bg: s.bg });
    // kurragömma's sign on Stortorget (kurragomma.ts; its board in games.json)
    const hide = kurragommaSign(ctx.props.heightAt);
    for (const s of hide.texts) sheet.add(s.left, s.right, s.h, { text: s.text, fg: s.fg, bg: s.bg, weight: '700' });
    const hideCol = hide.solid.trimesh();
    const hideGeo = hide.m.geometry();
    const hideMesh = new Mesh(hideGeo, matte);
    hideMesh.castShadow = hideMesh.receiveShadow = true;
    root.add(hideMesh);
    const signMesh = sheet.build();
    if (signMesh) root.add(signMesh);
    addLamps(LAMPS, fb.lamps);
    // one collider for the tile: the footbridge and the sign
    const col = mergeTrimesh(fb.collider, hideCol);
    // street furniture (props.ts): flagpoles and the like, one vertex-coloured mesh
    const propGeo = buildProps(ctx.props.heightAt);
    const propMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: DoubleSide });
    const props = new Mesh(propGeo, propMat);
    props.castShadow = props.receiveShadow = true;
    root.add(props);

    ctx.onUnmounted(() => {
        removeLamps(LAMPS);
        for (const [g] of parts) g.dispose();
        for (const m of [metal, matte, glass, lights, propMat]) m.dispose();
        propGeo.dispose();
        hideGeo.dispose();
        sheet.dispose();
    });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
