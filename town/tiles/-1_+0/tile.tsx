// Hand-placed things for tile -1_+0, the IKEA quarter west of the station: the IKEA Museum's
// square with its giant yellow clock, concrete sofas, flower tubs and banners; the bikes at the
// goods shed and the crossing on Västergatan; the trees OSM doesn't have (trees.ts). The pieces are
// in furniture.ts; what they are modelled on is in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder, Signs, type LocalFrame } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { bannerPost, bikeRack, bollard, concreteSofa, fingerPost, flowerTub, giantClock, hoopRail, standSign, type Build } from './furniture.ts';
import { ikeagatan } from './ikeagatan.ts';
import { kopmangatan } from './kopmangatan.ts';
import { treesOf } from './trees.ts';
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

const BIKES = ['#1d1f22', '#7a1f1c', '#2f4a6b', '#8f9497', '#3b5a41', '#d8d4c8'].map((c) => new Color(c));

/** The goods shed's bike racks and the crossing where Västergatan meets the footbridge's path. */
function vastergatan(b: Build, signs: Signs) {
    // racks under the shed's eave, along its Västergatan side
    const SHED = 1.7539, [ux, uz] = [Math.cos(SHED), Math.sin(SHED)];
    for (let r = 0; r < 4; r++) {
        const u = -18 + r * 9.5, x = -49.26 + u * ux - 7.9 * uz, z = -6.07 + u * uz + 7.9 * ux;
        bikeRack(b, x, z, SHED, 9, (i) => ((i * 7 + r * 5) % 10 < 6 ? BIKES[(i * 5 + r) % BIKES.length] : null));
    }
    hoopRail(b, -64.7, -46.6, 1.74, 2.4);
    hoopRail(b, -65.3, -43.6, 1.74, 2.4);
    for (let i = 0; i < 4; i++) bollard(b, -65.6 - i * 0.22, -37.6 + i * 1.35);
    const blades = fingerPost(b, -64.6, -35.2, [0.1, 0.1, 0.1, -1.35, -1.35]);
    const words = ['CENTRUM', 'TURISTINFORMATION', 'BIBLIOTEK', 'IKEA MUSEUM', 'HANDELSPLATS'];
    for (const [i, f] of blades.entries()) {
        const text = { bg: null, fg: '#e8e6df', weight: '600', lines: [{ text: words[i] }] };
        signs.add([f.P(0.1, 0.03, 0.02), f.P(1.12, 0.03, 0.02)], 0.15, text);
        signs.add([f.P(1.12, -0.03, 0.02), f.P(0.1, -0.03, 0.02)], 0.15, text);
    }
}

export default component<TileLayerProps>((ctx) => {
    const month = Number(environment.date.slice(5, 7));
    const b: Build = { m: new MeshBuilder(), solid: new MeshBuilder(), heightAt: ctx.props.heightAt };
    const signs = new Signs();
    const hands = museumSquare(b, signs, month >= 5 && month <= 10);
    vastergatan(b, signs);
    ikeagatan(b, signs, BIKES);
    kopmangatan(b, month, BIKES);
    const trees = buildTrees(ctx.props.tile, treesOf(ctx.props.tile, b));
    // the giant clock shows the town's time
    hands.set(environment.hour);
    const tick = setInterval(() => hands.set(environment.hour), 10_000);

    const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const root = new Group();
    root.name = 'tile -1_+0';
    root.add(mesh, hands.root, ...signs.meshes);
    if (trees) root.add(trees.object);
    const col = b.solid.trimesh();
    ctx.onUnmounted(() => { clearInterval(tick); hands.dispose(); trees?.dispose(); geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
