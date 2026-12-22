// Hand-placed things for tile +0_+0 (the station area): the footbridge, and the street furniture
// in props.ts (flagpoles at Kommunhuset).
//
// The footbridge over the tracks at the station (Älmhult resecentrum, glazed 2016) is built in
// footbridge.ts from OSM's ways and photos (refs.md): a galvanised truss outside full-height
// glass, a timber ceiling, three glazed lift towers (their cars run in the lift layer, lifts.ts),
// the covered island stair, the station side's steel flights and covered square stair, and the
// covered stair on the IKEA side. Everything you walk on or into is one fixed trimesh collider.
import { inParts } from '../../../apps/client/src/world/steps.ts';
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { SignSheet } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, removeLamps } from '../../../apps/client/src/sky/lamps.ts';
import { footbridgeInParts, footbridgeSolid } from './footbridge.ts';
import { LIFT_SITES, P } from './bridge-site.ts';
import { me } from '../../../apps/client/src/state.ts';
import { buildProps } from './props.ts';
import { kurragommaSign, mergeTrimesh } from './kurragomma.ts';

const LAMPS = 'footbridge +0_+0';
/** how near the bridge's middle (m) it is solid at once, where the tile is mounted */
const NEAR = 150;

export default component<TileLayerProps>((ctx) => {
    const root = new Group();
    root.name = 'footbridge';
    const metal = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 });
    const matte = new MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
    const glass = new MeshStandardMaterial({ color: '#a9c0cb', roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.22, side: DoubleSide, depthWrite: false });
    // the downlights, the strip under the deck and the call buttons: a little light by day, bright at night
    const lights = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: new Color('#ffe7bd'), emissiveIntensity: 0.2 });
    const propMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: DoubleSide });
    const ui = ctx.signal({ col: null as null | { vertices: Float32Array; indices: Uint32Array } });
    const made: { dispose(): void }[] = [];
    let lamps = false;
    // built a part a frame (world/steps.ts). Somebody within NEAR of the footbridge may stand on it: then
    // what is solid of it is made at once (where the tile is mounted, or the moment somebody comes near: a
    // jump, a reload), a sixth of the work, and what one sees in parts. Farther off its collider comes with
    // the last part: the tile is loaded long before anybody walks or rides that far. The signs and the
    // furniture after
    const [mx, mz] = P(LIFT_SITES[1]!.t, 0);
    const near = () => Math.hypot(me.position.x - mx, me.position.z - mz) < NEAR;
    void inParts(ctx, root, (function* () {
        // kurragömma's sign on Stortorget (kurragomma.ts; its board in games.json)
        const hide = kurragommaSign(ctx.props.heightAt);
        // one collider for the tile: the footbridge and the sign
        const solid = (bridge: () => ReturnType<typeof footbridgeSolid>) => { ui.col ??= mergeTrimesh(bridge(), hide.solid.trimesh()); };
        const soon = () => { if (!ui.col && near()) solid(() => footbridgeSolid(ctx.props.heightAt)); };
        soon();
        yield;
        // the commuters may have built it already (footbridge.ts): then that one
        const bridge = footbridgeInParts(ctx.props.heightAt);
        let r = bridge.next();
        for (; !r.done; r = bridge.next()) { soon(); yield; }
        const fb = r.value;
        solid(() => fb.collider);
        yield;
        const parts: [typeof fb.frame, MeshStandardMaterial, boolean][] = [[fb.frame, metal, true], [fb.matte, matte, true], [fb.glass, glass, false], [fb.glow, lights, false]];
        for (const [g, m, shadow] of parts) {
            made.push(g);
            const mesh = new Mesh(g, m);
            mesh.castShadow = shadow;
            mesh.receiveShadow = m !== glass;
            root.add(mesh);
        }
        const glowMesh = root.children[3] as Mesh;
        glowMesh.onBeforeRender = () => { lights.emissiveIntensity = 0.2 + 1.6 * (1 - environment.daylight); };
        addLamps(LAMPS, fb.lamps);
        lamps = true;
        yield;
        // the signs: one sheet, one draw call
        const sheet = new SignSheet();
        made.push(sheet);
        for (const s of fb.signs) sheet.add(s.left, s.right, s.h, { text: s.text, fg: s.fg, bg: s.bg });
        for (const s of hide.texts) sheet.add(s.left, s.right, s.h, { text: s.text, fg: s.fg, bg: s.bg, weight: '700' });
        const hideGeo = hide.m.geometry();
        made.push(hideGeo);
        const hideMesh = new Mesh(hideGeo, matte);
        hideMesh.castShadow = hideMesh.receiveShadow = true;
        root.add(hideMesh);
        const signMesh = sheet.build();
        if (signMesh) root.add(signMesh);
        yield;
        // street furniture (props.ts): flagpoles and the like, one vertex-coloured mesh
        const propGeo = buildProps(ctx.props.heightAt);
        made.push(propGeo);
        const props = new Mesh(propGeo, propMat);
        props.castShadow = props.receiveShadow = true;
        root.add(props);
    })(), 'footbridge +0_+0').catch((e) => console.warn('+0_+0: not built', e));

    ctx.onUnmounted(() => {
        if (lamps) removeLamps(LAMPS);
        for (const d of made) d.dispose();
        for (const m of [metal, matte, glass, lights, propMat]) m.dispose();
    });
    return () => (
        <group>
            <primitive object={root} />
            {ui.col && <Collider shape="trimesh" args={[ui.col.vertices, ui.col.indices]} />}
        </group>
    );
});
