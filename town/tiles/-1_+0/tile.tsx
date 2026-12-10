// Hand-placed things for tile -1_+0, the IKEA quarter west of the station: the IKEA Museum's
// square with its giant yellow clock, concrete sofas, flower tubs and banners. The pieces are in
// furniture.ts; what they are modelled on is in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder, Signs, type LocalFrame } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { bannerPost, concreteSofa, flowerTub, giantClock, standSign, type Build } from './furniture.ts';
import { ikeaLogo } from './ikea.ts';

/** The museum's front runs along this direction (radians, from east towards south); outwards is +v. */
const ALONG = 1.7809;

function museumSquare(b: Build, signs: Signs, flowers: boolean) {
    const hands = giantClock(b, -153.3, -173.8, 0.1);
    // concrete sofas, back to back in pairs, along the canopy's edge
    for (let i = 0; i < 4; i++) {
        const z = -171 + i * 3.2, x = -151.9 - (z + 171) * 0.12;
        concreteSofa(b, x - 0.46, z, ALONG + Math.PI);
        concreteSofa(b, x + 0.46, z, ALONG);
    }
    // concrete flower tubs between the footpath and the car park
    for (let i = 0; i < 6; i++) flowerTub(b, -173.2 - i * 1.05, -116 + i * 4.6, ALONG, flowers);
    // banners on their own posts, beside the tubs
    for (const [i, colour] of [['#e0368c', '#fff'], ['#f4e01c', '#26292c'], ['#1d8a4a', '#fff']].entries()) {
        const z = -113.6 + i * 9.2, x = -173.7 - i * 2.1;
        const f = bannerPost(b, x, z, 0.2);
        for (const [u0, u1, v] of [[0.08, 0.83, 0.02], [0.83, 0.08, -0.02]] as const) signs.add([f.P(u0, v, 3.15), f.P(u1, v, 3.15)], 1.78, { bg: colour[0], fg: colour[1], lines: [{ text: ' ', size: 1.6 }, { text: 'IKEA' }, { text: 'Museum', size: 0.8 }, { text: ' ', size: 1.6 }] });
    }
    const text = (f: LocalFrame, w: number, y: number, h: number, lines: string[]) => {
        for (const s of [-1, 1])
            signs.add([f.P(s * w / 2, s * -0.08, y), f.P(-s * w / 2, s * -0.08, y)], h, { bg: null, fg: '#26292c', lines: lines.map((t) => ({ text: t })) });
    };
    text(standSign(b, -156.2, -163.6, 0.3, 1.1, 1.9), 1.1, 1.0, 0.75, ['IKEA Museum', 'Butik', 'Restaurang']);
    // the sign by the road at the museum's south end
    const f = standSign(b, -166.4, -68.9, 0.2, 1.2, 2.2);
    for (const s of [-1, 1]) signs.add([f.P(s * 0.5, -s * 0.08, 1.5), f.P(-s * 0.5, -s * 0.08, 1.5)], 0.45, ikeaLogo);
    text(f, 1.1, 0.95, 0.4, ['Museum']);
    return hands;
}

export default component<TileLayerProps>((ctx) => {
    const month = Number(environment.date.slice(5, 7));
    const b: Build = { m: new MeshBuilder(), solid: new MeshBuilder(), heightAt: ctx.props.heightAt };
    const signs = new Signs();
    const hands = museumSquare(b, signs, month >= 5 && month <= 10);
    // the giant clock shows the town's time
    hands.set(environment.hour);
    const tick = setInterval(() => hands.set(environment.hour), 10_000);

    const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const root = new Group();
    root.name = 'tile -1_+0';
    root.add(mesh, hands.root, ...signs.meshes);
    const col = b.solid.trimesh();
    ctx.onUnmounted(() => { clearInterval(tick); hands.dispose(); geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
