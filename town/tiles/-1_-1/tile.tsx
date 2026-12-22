// Hand-placed things for tile -1_-1: what stands along IKEAgatan (ikeagatan.ts), and on Hallandsvägen's
// bridge the screens over the railway and the signs that warn of the roundabout where it comes down. The bridge is the client's (world/ground/
// deck.ts). See refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { HALLANDSBRON, axisAt, bridgeHeight, deckPoint, onBridge } from '@elmhood/protocol';
import { LocalFrame, MeshBuilder, bar, frameBox, type V3, type Yard } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { against } from '../-2_+0/road.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { ikeagatan } from './ikeagatan.ts';
import { bridgeScreens } from './screens.ts';

export default component<TileLayerProps>((ctx) => {
    const { heightAt, topAt, tile } = ctx.props;
    const root = new Group();
    root.name = 'hallandsbron';
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: heightAt, month: Number(environment.date.slice(5, 7)) };

    const screens = bridgeScreens(tile.bounds.minX, tile.bounds.maxX);
    // ahead, the roundabout: in the middle of the road, and on the lamp post to the right of it
    roundaboutAhead(b, deckPoint(HALLANDSBRON, -233.5, 0));
    const lamp = tile.props.find((p) => p.id === 'lamp-w5667991:0-0');
    if (lamp) roundaboutAhead(b, lamp.p, true);
    const trees = buildTrees(tile, ikeagatan({ ...b, y: topAt }));
    const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: DoubleSide });
    const mesh = new Mesh(geo, mat), collider = b.solid.trimesh();
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh, screens.object, ...(trees ? [trees.object] : []));

    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); screens.dispose(); trees?.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[collider.vertices, collider.indices]} />
        </group>
    );
});

const RED = new Color('#c4122f'), YELLOW = new Color('#f7cf1d'), BLACK = new Color('#1b1b1b'), POST = new Color('#8d9397'), BACK = new Color('#8a8d8e');

/** The warning sign for a roundabout ahead, for who drives west: on a post of its own, or on a lamp's. */
function roundaboutAhead(b: Yard, [px, pz]: readonly [number, number], lamp = false) {
    const { x } = onBridge(HALLANDSBRON, px, pz), { t } = axisAt(HALLANDSBRON, x), y = bridgeHeight(HALLANDSBRON, x) + 0.14;
    const f = new LocalFrame(px + (lamp ? t[0] * 0.06 : 0), pz + (lamp ? t[1] * 0.06 : 0), -against(-t[0], -t[1]), y);
    if (!lamp) {
        bar(b.m, f.P(0, 0, -0.2), f.P(0, 0, 3), 0.035, POST, 8);
        frameBox(b.solid, f, -0.06, 0.06, -0.06, 0.06, -0.2, 3, POST);
    }
    // the triangle: point up, its sides 0.9 m
    const cy = 2.5, tri = (r: number, v: number, col: Color) => {
        const p = (k: number): V3 => { const a = Math.PI / 2 + (k * Math.PI * 2) / 3; return f.P(Math.cos(a) * r, v, cy + Math.sin(a) * r); };
        b.m.tri(p(0), p(1), p(2), col);
    };
    tri(0.52, 0.04, BACK);
    tri(0.52, 0.05, RED);
    tri(0.37, 0.056, YELLOW);
    // three arrows that chase each other
    const at = (a: number, r: number): V3 => f.P(Math.cos(a) * r, 0.062, cy + Math.sin(a) * r);
    for (let k = 0; k < 3; k++) {
        const a0 = Math.PI / 2 - 0.35 + (k * Math.PI * 2) / 3;
        for (let i = 0; i < 4; i++) {
            const p = a0 + i * 0.28, q = p + 0.28;
            b.m.quad(at(p, 0.095), at(p, 0.14), at(q, 0.14), at(q, 0.095), BLACK);
        }
        const e = a0 + 4 * 0.28;
        b.m.tri(at(e, 0.065), at(e, 0.17), at(e + 0.55, 0.118), BLACK);
    }
}
