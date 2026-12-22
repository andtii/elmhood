// Hand-placed things for tile -2_-1: the southern half of the roundabout on Hallandsvägen by Bäckgatan
// (the island with its road signs is in tile -2_+0), and the road up to the bridge with its gantry.
// The asphalt, the islands, the banks and the lamps are the pipeline's (hallandsvagen.ts). See refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { HALLANDSBRON, axisAt, bridgeHeight, deckPoint } from '@elmhood/protocol';
import { LocalFrame, MeshBuilder, bar, cylinder, disc, frameBox, shrubs, spot, placeChance, type GenTile, type Yard } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { markingMaterial } from '../../../apps/client/src/world/ground/materials.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import type { Species } from '../../../apps/client/src/world/nature/placement.ts';
import { buildSigns, type Sign } from '../../../apps/client/src/world/props/signs.ts';
import { BoardSheet, INK, keep, lorry, plate, through, word, type Board } from '../-2_+0/boards.ts';
import { Paint, against, inside, number, pointer, signpost, slatFence, type HeightAt, type P2 } from '../-2_+0/road.ts';

export default component<TileLayerProps>((ctx) => {
    const { heightAt, topAt, tile } = ctx.props;
    const root = new Group();
    root.name = 'hallandsvagen-west';
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: raised(heightAt, tile), month: Number(environment.date.slice(5, 7)) };
    const boards = new BoardSheet();

    directions(b, boards);
    gantry(b, boards);
    slatFence(b, [[-358, 10.8], [-354.5, 10.6], [-346, 11], [-338, 12.1], [-335, 12.8]]);
    cabinet(b, -373.2, 27.4);
    yardIsland({ ...b, y: topAt });

    const signs = buildSigns({ ...tile, props: [] }, SIGNS);
    for (const p of signs?.posts ?? []) frameBox(b.solid, new LocalFrame(p.x, p.z, 0, p.y), -0.05, 0.05, -0.05, 0.05, -0.2, p.h, STEEL);
    const trees = buildTrees(tile, TREES.map(([sp, x, z, k]) => {
        const y = b.y(x, z), s = k * (0.92 + 0.16 * placeChance(x, z));
        frameBox(b.solid, new LocalFrame(x, z, 0, y), -0.25, 0.25, -0.25, 0.25, -0.2, 3, STEEL);
        return { sp, x, y: y - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s, sy: s * 1.05, hsl: [0.18 + 0.04 * placeChance(x, z, 3), 0.42, 0.72] };
    }));

    const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide });
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const faces = boards.build(), collider = b.solid.trimesh();
    root.add(mesh, ...(faces ? [faces] : []), ...(signs ? signs.objects : []), ...(trees ? [trees.object] : []));
    const lines = paint(heightAt, tile).b.geometry();
    if (lines) {
        const m = new Mesh(lines, markingMaterial);
        m.receiveShadow = true;
        root.add(m);
    }

    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); boards.dispose(); signs?.dispose(); trees?.dispose(); lines?.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[collider.vertices, collider.indices]} />
        </group>
    );
});

const STEEL = new Color('#8d9397'), CABINET = new Color('#8f988a'), CONCRETE = new Color('#a3a19b');

/** The round island in the yard behind the offices: bushes in a ring round its hard middle, with a gap here and there. */
function yardIsland(b: Yard) {
    // the middle is level, over the highest of the ground under it
    const round = Math.PI * 2, rim = Array.from({ length: 12 }, (_, k) => b.y(-342 + 3.6 * Math.cos((k * round) / 12), 156 + 3.6 * Math.sin((k * round) / 12)));
    const f = new LocalFrame(-342, 156, 0, Math.max(...rim) + 0.04);
    cylinder(b.m, f, 0, 0, 3.8, -0.6, 0, 0, round, CONCRETE, 24);
    disc(b.m, f, 0, 0, 3.8, 0, 0, round, CONCRETE, 24);
    for (const r of [4.9, 6.1, 7.5]) {
        const n = Math.round((r * Math.PI * 2) / 1.35);
        for (let k = 0; k < n; k++) {
            const t = (k * Math.PI * 2) / n, p: P2 = [-342 + Math.cos(t) * r, 156 + Math.sin(t) * r];
            if (Math.sin(t * 3 + 0.7) < 0.88) shrubs(b, p, p, 1, 0.8);
        }
    }
}

/** The ground, with the kerbed islands a kerb higher. */
function raised(heightAt: HeightAt, tile: GenTile) {
    const rings = tile.areas.filter((a) => a.kind === 'paved').map((a) => a.ring);
    return (x: number, z: number) => heightAt(x, z) + (rings.some((r) => inside(r, x, z)) ? 0.16 : 0.02);
}

// ---- signs

const SIGNS: Sign[] = [
    { p: [-388.2, 8.4], a: against(0.35, -0.94), s: ['yield', 'roundabout'] },
    { p: [-380.2, 38.9], a: against(0.6, -0.8), s: ['shared'] },      // by the path to the tunnel
    { p: [-272.6, 14.3], a: against(-0.93, -0.36), s: ['shared'] },   // where the path leaves the road
];

/** The big sign on Bäckgatan for who comes from the south: straight on, Traryd, Tingsryd. */
const FROM_SOUTH: Board = {
    w: 2.1, h: 2.05, paint: (g, w, h) => {
        plate(g, w, h, INK.blue, INK.white);
        g.fillStyle = INK.white; g.fillRect(w * 0.015, h * 0.015, w * 0.97, h * 0.22); g.fillRect(0, h * 0.56, w, h * 0.012);
        through(g, w * 0.11, h * 0.125, h * 0.17, 'ahead', INK.black);
        g.strokeStyle = INK.black; g.lineWidth = h * 0.012; g.strokeRect(w * 0.23, h * 0.09, w * 0.09, h * 0.08);
        word(g, 'STENA', w * 0.5, h * 0.13, h * 0.09, INK.black, w * 0.3, 700);
        through(g, w * 0.12, h * 0.41, h * 0.2, 'left', INK.white);
        number(g, '120', w * 0.23, h * 0.3, w * 0.22, h * 0.09);
        word(g, 'TRARYD', w * 0.68, h * 0.345, h * 0.09, INK.white, w * 0.4, 700);
        g.fillStyle = INK.white; g.fillRect(w * 0.23, h * 0.43, w * 0.37, h * 0.1);
        lorry(g, w * 0.25, h * 0.445, w * 0.12, INK.black);
        word(g, 'IoS 1', w * 0.49, h * 0.48, h * 0.075, INK.black, w * 0.2, 700);
        through(g, w * 0.08, h * 0.79, h * 0.2, 'right', INK.white);
        number(g, '120', w * 0.23, h * 0.61, w * 0.22, h * 0.09);
        word(g, 'TINGSRYD', w * 0.72, h * 0.655, h * 0.09, INK.white, w * 0.48, 700);
        number(g, '23', w * 0.23, h * 0.74, w * 0.17, h * 0.09, true);
        g.fillStyle = INK.white; g.fillRect(w * 0.23, h * 0.865, w * 0.42, h * 0.1);
        word(g, 'CENTRUM', w * 0.44, h * 0.915, h * 0.08, INK.black, w * 0.38, 700);
    },
};

/** Over the lanes in from the bridge. */
const GANTRY: Board = {
    w: 10, h: 1.9, paint: (g, w, h) => {
        plate(g, w, h, INK.blue, INK.white);
        const panel = (x: number, wide: number, rows: string[]) => {
            g.fillStyle = INK.white; g.fillRect(x, h * 0.24, wide, h * 0.6);
            rows.forEach((s, i) => {
                const y = h * (0.24 + (0.6 * (i + 0.5)) / rows.length), px = (h * 0.6 * 0.66) / Math.max(rows.length, 2.4);
                lorry(g, x + wide * 0.05, y - px * 0.5, px * 1.9, INK.blue);
                word(g, s, x + wide * 0.6, y, px, INK.black, wide * 0.66, 600);
            });
        };
        panel(w * 0.02, w * 0.28, ['IKEA DC', 'Kombiterminal', 'IoS 2']);
        through(g, w * 0.35, h * 0.5, h * 0.72, 'left', INK.white);
        number(g, '120', w * 0.43, h * 0.1, w * 0.07, h * 0.24);
        word(g, 'TRARYD', w * 0.58, h * 0.22, h * 0.24, INK.white, w * 0.14, 700);
        g.fillStyle = INK.white; g.fillRect(w * 0.46, h * 0.42, w * 0.19, h * 0.44);
        g.fillStyle = INK.black;
        for (const k of [0, 1, 2, 3]) g.fillRect(w * (0.475 + k * 0.043), h * 0.47, w * 0.034, h * 0.13);
        lorry(g, w * 0.475, h * 0.65, w * 0.05, INK.black);
        word(g, 'IoS 1', w * 0.595, h * 0.72, h * 0.17, INK.black, w * 0.08, 600);
        through(g, w * 0.71, h * 0.5, h * 0.72, 'right', INK.white);
        panel(w * 0.78, w * 0.2, ['STENA', 'IKEA Museum']);
    },
};

function directions(b: Yard, boards: BoardSheet) {
    signpost(b, boards, [-382.2, 33], against(0.2, -0.98), 1.8, [FROM_SOUTH], { r: 0.08 });
    // seen from the ring: the way out to the south
    signpost(b, boards, [-389.8, 10.4], Math.PI - 0.1, 1.3, [pointer('LILLSJÖN', INK.white, INK.black, 1), pointer('IKEA Distribution', INK.white, INK.black, 1)], { feet: 3 });
    // keep to the right of the island; either side of the lane for those who turn right
    signpost(b, boards, [-392.2, 24.2], against(0.2, -0.98), 1.75, [keep(false)]);
    signpost(b, boards, [-385.2, 18.6], against(0.35, -0.94), 1.6, [keep(true)], { striped: true });
}

/** The gantry over the road, a board over the lanes to the roundabout. */
function gantry(b: Yard, boards: BoardSheet) {
    const X = -290, N = deckPoint(HALLANDSBRON, X, -11.6), S = deckPoint(HALLANDSBRON, X, 11.4), L = Math.hypot(S[0] - N[0], S[1] - N[1]);
    const road = bridgeHeight(HALLANDSBRON, X), f = new LocalFrame(N[0], N[1], Math.atan2(S[1] - N[1], S[0] - N[0]), road), lo = 6.6, hi = 7.3;
    for (const u of [0, L]) {
        const [x, , z] = f.P(u, 0, 0), g = b.y(x, z) - road - 0.3;
        for (const [du, v] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) frameBox(b.m, f, u + du - 0.04, u + du + 0.04, v - 0.04, v + 0.04, g, hi, STEEL);
        for (let y = g + 0.4, i = 0; y < hi - 0.8; y += 0.8, i++) for (const v of [-0.2, 0.2]) bar(b.m, f.P(u + (i % 2 ? 0.2 : -0.2), v, y), f.P(u + (i % 2 ? -0.2 : 0.2), v, y + 0.8), 0.018, STEEL);
        frameBox(b.solid, f, u - 0.25, u + 0.25, -0.25, 0.25, g, hi, STEEL);
    }
    for (const y of [lo, hi]) for (const v of [-0.2, 0.2]) frameBox(b.m, f, 0, L, v - 0.035, v + 0.035, y - 0.035, y + 0.035, STEEL);
    for (let i = 0, n = Math.round(L / 0.9); i < n; i++) for (const v of [-0.2, 0.2]) bar(b.m, f.P((i * L) / n, v, i % 2 ? hi : lo), f.P(((i + 1) * L) / n, v, i % 2 ? lo : hi), 0.018, STEEL);
    const { t } = axisAt(HALLANDSBRON, X), [x, z] = deckPoint(HALLANDSBRON, X, -3.9);
    boards.hang(b.m, new LocalFrame(x, z, -against(-t[0], -t[1]), road), GANTRY, 5.55, 0.32);
}

/** A cabinet for the street lights on its slab. */
function cabinet(b: Yard, x: number, z: number) {
    const f = spot(b, x, z, 0.35);
    frameBox(b.m, f, -0.7, 0.7, -0.45, 0.45, -0.3, 0.08, CONCRETE);
    frameBox(b.m, f, -0.45, 0.45, -0.22, 0.22, 0.08, 1.5, CABINET);
    frameBox(b.m, f, -0.5, 0.5, -0.27, 0.27, 1.5, 1.56, CABINET);
    frameBox(b.solid, f, -0.5, 0.5, -0.27, 0.27, -0.3, 1.56, CABINET);
}

const TREES: [Species, number, number, number][] = [['birch', -404, 9.5, 1], ['birch', -406.5, 14.5, 0.6]];

// ---- paint

function paint(heightAt: HeightAt, tile: GenTile): Paint {
    const p = new Paint(heightAt), rings = (re: RegExp) => tile.areas.filter((a) => re.test(a.id)).map((a) => a.ring as P2[]);
    p.round(rings(/^fix:hallandsvagen-(s|s-tip|s-right|s-right-tip|median-w2)$/), 0.3, 0.13, (x) => x < -350 || (x > -337.4 && x < -316));   // the tile to the north has the strip's end
    // in from Bäckgatan: the middle of the street, and between its two lanes
    p.path([[-392.7, 27.3], [-394.6, 36.5]], 0.13);
    p.path([[-394.6, 36.5], [-398, 47]], 0.13, 3, 3);
    p.path([[-386.3, 21.6], [-388.6, 30.4], [-391.6, 41]], 0.13, 3, 3);
    // where the lane for those who turn right joins
    p.path([[-365.2, 5.9], [-356, 5.2], [-345, 5.4], [-335, 7.2]], 0.25, 1.5, 1.5);
    // in from the bridge: which lane for where
    const west: P2 = [-0.93, -0.37];
    p.path([[-328.2, -0.7], [-321, 2.1]], 0.15);
    p.arrow('left', [-323.4, 2.1], west);
    p.arrow('straight-right', [-297, 9.6], west);
    p.arrow('left', [-298, 12.2], west);
    return p;
}
