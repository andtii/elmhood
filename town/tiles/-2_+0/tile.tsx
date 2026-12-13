// Hand-placed things for tile -2_+0: the roundabout where Hallandsvägen meets Bäckgatan, with the road
// signs of the world on its island ("Världens hem"). Its southern half is in tile -2_-1. The asphalt,
// the islands, the stonecrop and the lamps are the pipeline's (hallandsvagen.ts). See refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, frameBox, placeChance, type GenTile, type Yard } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { markingMaterial } from '../../../apps/client/src/world/ground/materials.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import type { Species } from '../../../apps/client/src/world/nature/placement.ts';
import { buildSigns, type Sign } from '../../../apps/client/src/world/props/signs.ts';
import { BoardSheet, INK, arrow, keep, plate, word, type Board } from './boards.ts';
import { island } from './island.ts';
import { inParts } from '../../../apps/client/src/world/steps.ts';
import { Paint, against, inside, lightMast, number, pointer, signpost, slatFence, type HeightAt, type P2 } from './road.ts';

export default component<TileLayerProps>((ctx) => {
    const { heightAt, tile } = ctx.props;
    const root = new Group();
    root.name = 'varldens-hem';
    // built a part a frame (world/steps.ts): its painted boards are a lot for one
    const ui = ctx.signal({ collider: null as null | { vertices: Float32Array; indices: Uint32Array } });
    const made: { dispose(): void }[] = [];
    void inParts(ctx, root, (function* () {
        const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: raised(heightAt, tile), month: Number(environment.date.slice(5, 7)) };
        const boards = new BoardSheet();
        made.push(boards);

        island(b, boards);
        directions(b, boards);
        slatFence(b, [[-351.2, -19.2], [-347.9, -16.2], [-340.6, -12.4], [-334.3, -10], [-327.5, -7.2]]);
        lightMast(b, [-357.6, -34.3], 24, 0.9);
        lightMast(b, [-406, -1.6], 24, -0.6);
        yield;

        const signs = buildSigns({ ...tile, props: [] }, SIGNS);
        if (signs) made.push(signs);
        for (const p of signs?.posts ?? []) frameBox(b.solid, new LocalFrame(p.x, p.z, 0, p.y), -0.05, 0.05, -0.05, 0.05, -0.2, p.h, BARK);
        const trees = buildTrees(tile, TREES.map(([sp, x, z, k]) => {
            const y = b.y(x, z), s = k * (0.92 + 0.16 * placeChance(x, z));
            frameBox(b.solid, new LocalFrame(x, z, 0, y), -0.25, 0.25, -0.25, 0.25, -0.2, 3, BARK);
            const [h, l] = sp === 'birch' ? [0.18, 0.72] : [0.22, 0.66];
            return { sp, x, y: y - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s, sy: s * (0.95 + 0.15 * placeChance(x, z, 2)), hsl: [h + 0.04 * placeChance(x, z, 3), 0.42, l] };
        }));
        if (trees) made.push(trees);
        yield;

        const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide });
        made.push(geo, mat);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        const faces = yield* boards.parts();
        root.add(mesh, ...(faces ? [faces] : []), ...(signs ? signs.objects : []), ...(trees ? [trees.object] : []));
        yield;
        const lines = paint(heightAt, tile).b.geometry();
        if (lines) {
            made.push(lines);
            const m = new Mesh(lines, markingMaterial);
            m.receiveShadow = true;
            root.add(m);
        }
        ui.collider = b.solid.trimesh();
    })(), `${tile.id} tile`).catch((e) => console.warn('-2_+0: not built', e));

    ctx.onUnmounted(() => { for (const d of made) d.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            {ui.collider && <Collider shape="trimesh" args={[ui.collider.vertices, ui.collider.indices]} />}
        </group>
    );
});

const BARK = new Color('#5a4a3c');

/** The ground, with the kerbed islands a kerb higher. */
function raised(heightAt: HeightAt, tile: GenTile) {
    const rings = tile.areas.filter((a) => a.kind === 'paved').map((a) => a.ring);
    return (x: number, z: number) => heightAt(x, z) + (rings.some((r) => inside(r, x, z)) ? 0.16 : 0.02);
}

// ---- signs

/** Give way and roundabout, on the island at the left of each way in (the right one is the pipeline's). */
const SIGNS: Sign[] = [
    { p: [-355.2, -7.4], a: against(-0.9, -0.42), s: ['yield', 'roundabout'] },
    { p: [-373.2, -42.6], a: against(-0.28, 0.96), s: ['yield', 'roundabout'] },
    { p: [-400.9, -24.2], a: against(0.93, 0.36), s: ['yield', 'roundabout'] },
];

/** The big sign on Bäckgatan for who comes from the north: straight on, Tingsryd, Traryd. */
const FROM_NORTH: Board = {
    w: 2.1, h: 1.8, paint: (g, w, h) => {
        plate(g, w, h, INK.blue, INK.white);
        g.fillStyle = INK.white; g.fillRect(w * 0.015, h * 0.015, w * 0.97, h * 0.27);
        g.fillRect(0, h * 0.775, w, h * 0.012);
        arrow(g, [[w * 0.13, h * 0.26], [w * 0.13, h * 0.2], [w * 0.1, h * 0.15], [w * 0.13, h * 0.1], [w * 0.13, h * 0.04]], w * 0.025, INK.black);
        arrow(g, [[w * 0.16, h * 0.68], [w * 0.16, h * 0.5], [w * 0.12, h * 0.46], [w * 0.04, h * 0.46]], w * 0.025, INK.white);
        arrow(g, [[w * 0.06, h * 0.94], [w * 0.06, h * 0.88], [w * 0.18, h * 0.88]], w * 0.025, INK.white);
        number(g, '120', w * 0.24, h * 0.33, w * 0.22, h * 0.1);
        word(g, 'TINGSRYD', w * 0.73, h * 0.38, h * 0.1, INK.white, w * 0.48, 700);
        number(g, '23', w * 0.24, h * 0.48, w * 0.17, h * 0.1, true);
        g.fillStyle = INK.white; g.fillRect(w * 0.24, h * 0.63, w * 0.42, h * 0.11);
        word(g, 'CENTRUM', w * 0.45, h * 0.685, h * 0.09, INK.black, w * 0.38, 700);
        number(g, '120', w * 0.24, h * 0.83, w * 0.22, h * 0.1);
        word(g, 'TRARYD', w * 0.69, h * 0.88, h * 0.1, INK.white, w * 0.4, 700);
    },
};

/** White, to a works straight on. */
const STENA: Board = {
    w: 1.5, h: 0.5, paint: (g, w, h) => {
        plate(g, w, h, INK.white, INK.black);
        arrow(g, [[w * 0.1, h * 0.85], [w * 0.1, h * 0.14]], h * 0.12, INK.black);
        word(g, 'STENA', w * 0.58, h * 0.5, h * 0.5, INK.black, w * 0.7, 700);
    },
};

function directions(b: Yard, boards: BoardSheet) {
    signpost(b, boards, [-377.6, -68.5], against(-0.1, 1), 1.75, [FROM_NORTH], { r: 0.08 });
    signpost(b, boards, [-359.4, -39.6], against(0.1, -1), 1.9, [STENA], { feet: 2 });
    signpost(b, boards, [-357.6, -3.9], against(0.9, -0.25), 2.1, [pointer('CENTRUM', INK.white, INK.black, 1), pointer('TINGSRYD', INK.blue, INK.white, 1, '120')]);
    signpost(b, boards, [-399.8, -28.6], against(-0.65, -0.76), 2.1, [pointer('TRARYD', INK.blue, INK.white, -1, '120')]);
    // keep to the right of the islands
    signpost(b, boards, [-371.6, -49.2], against(-0.25, 0.97), 1.6, [keep(false)], { striped: true });
    signpost(b, boards, [-426.6, -34.2], against(0.92, 0.39), 1.6, [keep(false)], { striped: true });
}

// ---- trees

/** The birches by Bäckgatan and Hallandsvägen, and the trees over the tunnel: kind, x, z, size. */
const TREES: [Species, number, number, number][] = [
    ['birch', -451, -58, 1.05], ['birch', -445.5, -55, 1.1], ['birch', -441, -59, 0.95], ['birch', -436, -56, 1.1], ['birch', -430, -50.5, 1.15], ['birch', -425.5, -52, 1], ['linden', -433.5, -62, 0.95],
    ['birch', -416, -49.5, 0.8], ['linden', -404.5, -50.5, 1], ['birch', -402.5, -60.5, 1.15], ['birch', -398, -54.5, 1.1], ['linden', -393, -51, 0.8], ['birch', -391, -58, 1.1], ['birch', -386.5, -56.5, 1], ['birch', -384.5, -68.5, 1.15], ['birch', -391, -67, 1],
    ['birch', -344.5, -41, 0.95], ['birch', -341, -37.5, 1.05], ['birch', -337, -39, 1], ['birch', -327, -27, 1], ['birch', -323, -25, 0.9], ['birch', -318.5, -28, 0.85],
    ['birch', -408.5, -10, 0.95], ['birch', -412, -13.5, 0.7],
];

// ---- paint

function paint(heightAt: HeightAt, tile: GenTile): Paint {
    const p = new Paint(heightAt), rings = (re: RegExp) => tile.areas.filter((a) => re.test(a.id)).map((a) => a.ring as P2[]);
    const near = (x: number) => x < -337.4;   // the tile to the south goes on with the strip in the middle from here
    p.round(rings(/^fix:hallandsvagen-(e|n|w|n-tip|w-tip|median-w3)$/), 0.3, 0.13, near);
    p.round(rings(/^fix:hallandsvagen-middle$/), 0.5, 0.24);
    // from the islands' ends on, between the directions
    p.path([[-371.7, -57.2], [-369.6, -66], [-368.6, -76]], 0.13);
    p.path([[-445.5, -42.2], [-456, -46.2], [-470, -50.6]], 0.13);
    // the two lanes out to the west, until they are one
    p.path([[-399.5, -35.4], [-410, -36.6], [-424, -39.3], [-440, -43.8]], 0.15, 3, 3);
    p.arrow('merge-right', [-424.5, -37.6], [-0.965, -0.26]);
    // in from the bridge: which lane for where
    p.path([[-353.6, -13.3], [-349, -10.2], [-346, -8.3], [-342.6, -6.5], [-338.5, -4.8], [-335, -3.4], [-328.2, -0.7]], 0.15);
    const west: P2 = [-0.93, -0.37];
    p.arrow('straight-right', [-338.4, -6.4], west);
    p.arrow('left', [-339.6, -4], west);
    p.arrow('straight-right', [-322.5, -0.5], west);
    return p;
}
