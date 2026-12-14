// Hand-placed things for tile +0_+1: Köpmantunneln, the street and the cycle path under the railway
// just west of Eriksgatan (its ends reach into +0_+0 and -1_+0). See refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { LocalFrame, MeshBuilder, frameBox, placeChance, type Yard } from '@elmhood/town-kit';
import { tunnelPath } from '@elmhood/protocol';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, lampHalos, removeLamps } from '../../../apps/client/src/sky/lamps.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { BoardSheet } from '../-2_+0/boards.ts';
import { PICTURE, PICTURES, TREES, kopmantunneln, onNorthWall, treeFoot } from './kopmantunneln.ts';
import { PAINTED } from './tunnelSigns.ts';
import { inParts } from '../../../apps/client/src/world/steps.ts';

const BARK = new Color('#5a4a3c');
/** how many vertex coordinates the tunnel's builder takes before it is closed into a geometry */
const PIECE = 150_000;

export default component<TileLayerProps>((ctx) => {
    const { heightAt, tile } = ctx.props;
    const root = new Group();
    root.name = 'kopmantunneln';
    // built a part a frame (world/steps.ts): the tunnel, its banks and plantings are a lot for one
    const ui = ctx.signal({ collider: null as null | { vertices: Float32Array; indices: Uint32Array } });
    const made: { dispose(): void }[] = [];
    let lamps = false;
    void inParts(ctx, root, (function* () {
        const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: (x, z) => heightAt(x, z) + 0.01, month: Number(environment.date.slice(5, 7)) };
        const boards = new BoardSheet(), glass = new MeshBuilder(), screens = new MeshBuilder();
        made.push(boards);
        // the tunnel's one builder is closed into a geometry of its own once it is large, at one of
        // its yields, and a new one started: one geometry() of all of it was a stall of its own
        const pieces: BufferGeometry[] = [];
        const close = () => { const g = b.m.geometry(); made.push(g); pieces.push(g); b.m = new MeshBuilder(); };
        const tunnel = kopmantunneln(b, boards, glass, screens);
        let step = tunnel.next();
        while (!step.done) {
            yield;
            if (b.m.pos.length > PIECE) { close(); yield; }
            step = tunnel.next();
        }
        const { posts, walls } = step.value;

        const trees = buildTrees(tile, TREES.map((t) => {
            const [x, y, z] = treeFoot(b, t), s = t[2] * (0.92 + 0.16 * placeChance(x, z));
            frameBox(b.solid, new LocalFrame(x, z, 0, y), -0.18, 0.18, -0.18, 0.18, -0.2, 2.5, BARK);
            return { sp: 'linden' as const, x, y: y - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s, sy: s * (0.95 + 0.15 * placeChance(x, z, 2)), hsl: [0.23 + 0.03 * placeChance(x, z, 3), 0.24, 0.72] as [number, number, number] };
        }));
        if (trees) made.push(trees);
        yield;

        close();
        const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide });
        const meshes = pieces.map((g) => { const mesh = new Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; return mesh; });
        // lit by day too: it is dark in there
        const glassGeo = glass.geometry(), glassMat = new MeshBasicMaterial({ color: '#fff3d6', side: DoubleSide });
        const paneGeo = screens.geometry(), paneMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.25, transparent: true, opacity: 0.55, side: DoubleSide, depthWrite: false });
        made.push(mat, glassGeo, glassMat, paneGeo, paneMat);
        yield;
        const faces = boards.build(), pictures = paintings(), halos = lampHalos(posts);
        made.push(halos.geometry);
        if (pictures) made.push(pictures);
        root.add(...meshes, new Mesh(glassGeo, glassMat), new Mesh(paneGeo, paneMat), halos, ...(faces ? [faces] : []), ...(pictures ? [pictures.mesh] : []), ...(trees ? [trees.object] : []));
        addLamps('kopmantunneln', [...posts, ...walls]);
        lamps = true;
        ui.collider = b.solid.trimesh();
    })(), `${tile.id} tile`).catch((e) => console.warn('kopmantunneln: not built', e));

    ctx.onUnmounted(() => {
        if (lamps) removeLamps('kopmantunneln');
        for (const d of made) d.dispose();
    });
    return () => (
        <group>
            <primitive object={root} />
            {ui.collider && <Collider shape="trimesh" args={[ui.collider.vertices, ui.collider.indices]} />}
        </group>
    );
});

/** The pictures on the tunnel's north wall: one texture, one mesh. */
function paintings() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'), W = 256, H = Math.round((W * PICTURE.h) / PICTURE.w);
    c.width = W * PAINTED.length; c.height = H;
    const g = c.getContext('2d');
    if (!g) return null;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    PAINTED.forEach((paint, i) => {
        g.save(); g.beginPath(); g.rect(i * W, 0, W, H); g.clip(); g.translate(i * W, 0);
        paint(g, W, H);
        g.restore();
        // seen from the street: its left is the wall's west
        const x = PICTURES[i], y = tunnelPath(x) + 0.35, o = pos.length / 3, n = PAINTED.length;
        for (const [k, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(...onNorthWall(x + (k - 0.5) * PICTURE.w, y + v * PICTURE.h, 0.03)); uv.push((i + k) / n, v); }
        idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    // a little light of their own, from the lamps between them
    const mat = new MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new Color('#ffffff'), emissiveIntensity: 0.25, roughness: 0.9, side: DoubleSide });
    const mesh = new Mesh(geo, mat);
    mesh.name = 'pictures';
    return { mesh, dispose: () => { geo.dispose(); mat.dispose(); tex.dispose(); } };
}
