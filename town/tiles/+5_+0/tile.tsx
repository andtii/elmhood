// Hand-placed things for tile +5_+0: the car park in front of the Willys row (lamps, trolley
// shelters, billboards, parking signs), what stands along its pavement (barrels, planters,
// bollards, benches), and the yards behind it (Willys' loading bay and cooling units, Jem & Fix's
// timber yard). Everything is placed in the row's own frame (row.ts). Sources in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import {
    LocalFrame, MeshBuilder, Signs, bench, billboard, blueSign, bollard, flowerBarrel, frameBox, freightContainer, meshFence, picnicTable, planter,
    rampWall, tallLamp, timberRack, trolleyShelter, type SignStyle, type Yard,
} from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, removeLamps, type Lamp } from '../../../apps/client/src/sky/lamps.ts';
import { ENTRANCES, rowFrame } from './row.ts';
import { drawWillys } from './willysMark.ts';

const RED = '#c8262b';

/** Willys' red billboard. */
const willysBoard: SignStyle = { bg: RED, draw: (c, w, h) => {
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${h * 0.15}px Helvetica, Arial, sans-serif`; c.fillText('En bra start på dagen.', w / 2, h * 0.16, w * 0.9);
    for (const [i, x] of [0.2, 0.5, 0.8].entries()) {
        c.fillStyle = ['#efe3c8', '#d8a35c', '#f3f1ea'][i]; c.beginPath(); c.ellipse(w * x, h * 0.56, w * 0.11, h * 0.15, -0.1, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#f7d02c'; c.fillRect(w * x, h * 0.28, w * 0.13, h * 0.17);
    }
    c.fillStyle = '#ffffff'; c.fillRect(0, h * 0.84, w, h * 0.16);
    c.translate(w * 0.5 - h * 0.21, h * 0.87); drawWillys(c, h * 0.42, h * 0.1);
} };
/** The shopping centre's own. */
const centreBoard: SignStyle = { bg: '#f6f5f2', draw: (c, w, h) => {
    c.fillStyle = RED;
    for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(w * (0.06 + (i % 7) * 0.147), h * (0.14 + Math.floor(i / 7) * 0.2), h * 0.095, 0, Math.PI * 2); c.fill(); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${h * 0.22}px Helvetica, Arial, sans-serif`; c.fillText('älmhults', w / 2, h * 0.6, w * 0.9);
    c.font = `500 ${h * 0.14}px Helvetica, Arial, sans-serif`; c.fillText('handelsplats', w / 2, h * 0.8, w * 0.9);
} };
/** The wheelchair, as on the blue signs. */
const wheelchair: SignStyle = { draw: (c, w, h) => {
    c.strokeStyle = '#ffffff'; c.fillStyle = '#ffffff'; c.lineWidth = w * 0.08; c.lineCap = 'round';
    c.beginPath(); c.arc(w * 0.42, h * 0.17, w * 0.07, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(w * 0.43, h * 0.3); c.lineTo(w * 0.45, h * 0.55); c.lineTo(w * 0.66, h * 0.55); c.lineTo(w * 0.76, h * 0.82); c.stroke();
    c.beginPath(); c.arc(w * 0.46, h * 0.66, w * 0.2, 0.3, 4.1); c.stroke();
} };

export default component<TileLayerProps>((ctx) => {
    const f = rowFrame(), A = f.angle, P = (u: number, v: number): [number, number] => { const [x, , z] = f.P(u, v, 0); return [x, z]; };
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: ctx.props.topAt, month: Number(environment.date.slice(5, 7)) };
    /** the same, laid on the terrain as before: what follows the ground along a line or over an area (paving, paint, fences, rails), so a kerb doesn't step it */
    const lay: Yard = { ...b, y: ctx.props.heightAt };
    const sheet = new MeshBuilder(), signs = new Signs(), lamps: Lamp[] = [];

    // ---- the car park. Between the double rows of bays there is a strip to stand in
    for (const [u, v] of [[17.5, 13.5], [51.7, 13.5], [87.8, 13.6], [123.4, 14.2], [17.5, 38], [51.7, 38], [89.3, 33.5], [17.5, 66], [51.7, 66], [88, 55]]) tallLamp(b, ...P(u, v), A, lamps);
    trolleyShelter(b, sheet, ...P(89.1, 25.5), A + Math.PI / 2, 12, 2.6);
    trolleyShelter(b, sheet, ...P(89.1, 42), A + Math.PI / 2, 12, 2.6);
    trolleyShelter(b, sheet, ...P(17.5, 48), A + Math.PI / 2, 12, 1.8);
    trolleyShelter(b, sheet, ...P(51.7, 48), A + Math.PI / 2, 12, 2);
    for (const [u, v, style] of [[17.5, 18.2, centreBoard], [51.7, 18.2, willysBoard], [89.2, 16.6, willysBoard], [51.7, 60, willysBoard], [17.5, 60, centreBoard]] as const)
        for (const face of billboard(b, ...P(u, v), A + Math.PI / 2, 4.2, 2.1)) signs.add(face, 1.98, style);
    for (const u of [91.2, 106.5, 120.6]) signs.add(blueSign(b, ...P(u, 14.4), A + Math.PI), 0.56, wheelchair);

    // ---- along the pavement
    for (const u of [1.5, 18.5, 24.2, 29, 41, 46.5, 64, 69.4, 80.5, 91, 108.5, 113.8, 124, 136]) flowerBarrel(b, ...P(u, 5.75), u);
    for (const e of ENTRANCES) for (const d of [-1, 1]) planter(b, ...P(e.u + d * (e.porch / 2 + 0.2), 6.1), A, Math.round(e.u) + d + 1);
    for (const u of [95.6, 97.2, 101.6, 103.2]) bollard(b, ...P(u, 6.6));
    for (const u of [20, 66, 110]) bench(b, ...P(u, 0.7), A + Math.PI, 1.8);

    // ---- beside and behind
    picnicTable(b, ...P(143.2, -36), A);
    for (const [i, [a, c, ya, yb]] of ([[[94, -69.4], [84.6, -77.4], 1.2, 0.5], [[84.6, -77.4], [78.6, -80.2], 0.5, 0.1], [[118.9, -67.6], [120.4, -80], 1.2, 1]] as [[number, number], [number, number], number, number][]).entries()) { void i; rampWall(lay, P(...a), P(...c), ya, yb); }
    // Willys' cooling units behind a fence
    meshFence(lay, sheet, [P(77, -61.2), P(77, -67.4), P(88.5, -67.4), P(88.5, -61.2)]);
    for (const [u, w] of [[79.6, 2.2], [84.4, 3]]) { const [x, z] = P(u, -64.4), g = new LocalFrame(x, z, A, b.y(x, z)); frameBox(b.m, g, -w / 2, w / 2, -0.6, 0.6, 0.35, 1.15, new Color('#d9dad7')); for (const e of [-w / 2 + 0.1, w / 2 - 0.1]) frameBox(b.m, g, e - 0.05, e + 0.05, -0.5, 0.5, -0.2, 0.35, new Color('#8f9699')); }
    // Jem & Fix's yard
    const RUST = new Color('#7a2a24'), NAVY = new Color('#1f4f86');
    freightContainer(b, ...P(-13, -62.6), A, 12, RUST); freightContainer(b, ...P(-3, -62.6), A, 6, NAVY); freightContainer(b, ...P(5, -62.6), A, 6, RUST);
    // (along its south-west edge, from (-7, -19) to (-34, -53))
    for (const t of [0.14, 0.38, 0.62, 0.86]) timberRack(b, ...P(-5.2 - 27.7 * t, -19.6 - 34.4 * t), A + Math.atan2(34.4, 27.7), 8.4);
    for (const [u, v] of [[-5, -24], [-8, -30], [-13, -40], [-18, -50]]) { const [x, z] = P(u, v), g = new LocalFrame(x, z, A, b.y(x, z)); frameBox(b.m, g, -0.6, 0.6, -0.4, 0.4, 0, 0.14, new Color('#b8915f')); frameBox(b.m, g, -0.55, 0.55, -0.38, 0.38, 0.14, 1.1, new Color('#d8d6d0')); frameBox(b.solid, g, -0.6, 0.6, -0.4, 0.4, -0.2, 1.1, RUST); }

    const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const sheetGeo = sheet.geometry(), sheetMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.25, transparent: true, opacity: 0.42, side: DoubleSide, depthWrite: false });
    const mesh = new Mesh(geo, mat), clear = new Mesh(sheetGeo, sheetMat);
    mesh.castShadow = mesh.receiveShadow = true;
    const root = new Group();
    root.name = 'tile +5_+0';
    root.add(mesh, clear, ...signs.meshes);
    addLamps('handelsplatsen +5_+0', lamps);
    const col = b.solid.trimesh();
    ctx.onUnmounted(() => { removeLamps('handelsplatsen +5_+0'); geo.dispose(); mat.dispose(); sheetGeo.dispose(); sheetMat.dispose(); signs.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
