// Hand-placed things for tile +4_+0, round Haganässkolan: the paved fronts to the west and the
// south-east, the fence, benches, bike racks and lamps before the school, the stone walls by the
// sports hall, and the willow, benches and signs before the swimming hall. Sources in refs.md.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, Stamps, bar, bench, blueSign, frameBox, hedge, lathe, litterBin, placeChance, type V3, type Yard } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { addLamps, removeLamps, type Lamp } from '../../../apps/client/src/sky/lamps.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { useRoom } from '../../../apps/client/src/hall/room.ts';
import { doorway } from './badhus.ts';
import { roomShown } from '../../../apps/client/src/hall/shown.ts';
import { useTimedFrame } from '../../../apps/client/src/meter/timing.ts';
import { lid, panes, roomSteps } from './badhus-inside.ts';
import { noSmoking } from './marks.ts';
import { schoolFrame } from './school.ts';
import * as hall from './sporthall-inside.ts';
import { doorway as hallDoor } from './sporthall.ts';

type XZ = [number, number];
const GALV = new Color('#a3a9ac'), BLACK = new Color('#26282a'), SETTS = new Color('#a09a92'), ASPHALT = new Color('#6f6a6c'), GRAVEL = new Color('#5c5b5e'), LINE = new Color('#e4e4e0'), STONE = new Color('#8f8b84'), TOP = new Color('#4c4a48'), WARM = new Color('#c07f3f'), LIGHT = new Color('#e9e7da'), TYRE = new Color('#2a2b2d'), BARK = new Color('#6f5a45'), BOULDER = new Color('#8d8a83'), BUSH = new Color('#5f7a3c');
const BIKES = ['#b8423a', '#3d5f8f', '#2f3234', '#7d8a8c', '#4f7a55', '#d9d6cc'].map((c) => new Color(c));

/** A bicycle standing along u. */
function bike(b: Yard, x: number, z: number, angle: number, colour: Color) {
    const f = new LocalFrame(x, z, angle, b.y(x, z)), ring = (u: number) => { for (let i = 0; i < 10; i++) { const t = (k: number): V3 => f.P(u + Math.cos((k * Math.PI) / 5) * 0.33, 0, 0.34 + Math.sin((k * Math.PI) / 5) * 0.33); bar(b.m, t(i), t(i + 1), 0.02, TYRE); } };
    ring(-0.52); ring(0.52);
    for (const [u0, y0, u1, y1] of [[-0.52, 0.34, -0.15, 0.8], [-0.15, 0.8, 0.36, 0.78], [-0.1, 0.32, 0.36, 0.78], [-0.1, 0.32, -0.2, 0.9], [-0.52, 0.34, -0.1, 0.32], [0.52, 0.34, 0.34, 1]]) bar(b.m, f.P(u0, 0, y0), f.P(u1, 0, y1), 0.02, colour);
    bar(b.m, f.P(0.32, -0.28, 1), f.P(0.32, 0.28, 1), 0.016, TYRE); frameBox(b.m, f, -0.34, -0.08, -0.07, 0.07, 0.9, 0.96, TYRE);
    frameBox(b.solid, f, -0.8, 0.8, -0.1, 0.1, -0.1, 0.9, TYRE);
}

export default component<TileLayerProps>((ctx) => {
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: ctx.props.heightAt, month: Number(environment.date.slice(5, 7)) };
    const ground = new MeshBuilder(), signs = new Stamps(), lamps: Lamp[] = [];
    const F = schoolFrame(), A = F.angle, P = (u: number, v: number): XZ => { const [x, , z] = F.P(u, v, 0); return [x, z]; };
    const at = (u: number, v: number, turn = 0) => { const [x, z] = P(u, v); return new LocalFrame(x, z, A + turn, b.y(x, z)); };
    /** A patch of paving following the terrain. */
    const patch = (u0: number, u1: number, v0: number, v1: number, c: Color, up = 0.06) => {
        const nu = Math.max(1, Math.ceil((u1 - u0) / 1.5)), nv = Math.max(1, Math.ceil((v1 - v0) / 1.5));
        const g = (i: number, j: number): V3 => { const [x, z] = P(u0 + ((u1 - u0) * i) / nu, v0 + ((v1 - v0) * j) / nv); return [x, b.y(x, z) + up, z]; };
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) ground.quad(g(i, j), g(i + 1, j), g(i + 1, j + 1), g(i, j + 1), c, [0, 1, 0]);
    };
    /** A lamp with a round head on a post. */
    const lamp = (u: number, v: number, h = 4.2, colour = BLACK) => {
        const g = at(u, v);
        bar(b.m, g.P(0, 0, -0.2), g.P(0, 0, h - 0.5), 0.055, colour, 6);
        lathe(b.m, g, 0, 0, [[0.1, h - 0.55], [0.13, h - 0.05]], LIGHT, 8); lathe(b.m, g, 0, 0, [[0.42, h - 0.05], [0.4, h], [0.06, h + 0.14]], colour, 10);
        frameBox(b.solid, g, -0.09, 0.09, -0.09, 0.09, -0.2, 3, colour);
        const [x, y, z] = g.P(0, 0, h - 0.3); lamps.push({ x, y, z, r: 9, k: 0.7 });
    };
    /** A low dry-stone wall along u, `l` long. */
    const stoneWall = (u: number, v: number, l: number, w: number, h: number, turn = 0) => {
        const g = at(u, v, turn);
        for (let y = 0, r = 0; y < h - 0.01; y += h / 3, r++) for (let x = -l / 2 - (r % 2) * 0.3; x < l / 2; x += 0.62) { const k = placeChance(u + x, v + y * 3); frameBox(b.m, g, Math.max(-l / 2, x), Math.min(l / 2, x + 0.6), -w / 2 - k * 0.04, w / 2 + k * 0.04, y - (r ? 0 : 0.6), y + h / 3 - 0.015, r % 2 === (k > 0.5 ? 1 : 0) ? STONE : BOULDER); }
        frameBox(b.solid, g, -l / 2, l / 2, -w / 2, w / 2, -0.6, h, STONE);
    };
    /** A black iron rail along v from v0 to v1. */
    const rail = (u: number, v0: number, v1: number) => {
        const n = Math.round((v1 - v0) / 2.4);
        for (let i = 0; i < n; i++) {
            const p = at(u, v0 + ((v1 - v0) * i) / n), q = at(u, v0 + ((v1 - v0) * (i + 1)) / n), m = (t: number, y: number): V3 => { const [x, z] = P(u, v0 + ((v1 - v0) * (i + t)) / n); return [x, p.base + (q.base - p.base) * t + y, z]; };
            frameBox(b.m, p, -0.03, 0.03, -0.03, 0.03, -0.2, 1.1, BLACK); if (i + 1 === n) frameBox(b.m, q, -0.03, 0.03, -0.03, 0.03, -0.2, 1.1, BLACK);
            for (const y of [0.15, 1]) bar(b.m, m(0, y), m(1, y), 0.02, BLACK, 4);
            for (let t = 0.07; t < 1; t += 0.07) bar(b.m, m(t, 0.15), m(t, 1), 0.009, BLACK, 3);
            b.solid.quad(m(0, -0.3), m(1, -0.3), m(1, 1.1), m(0, 1.1), BLACK, F.N(1, 0, 0));
        }
    };

    // ---- the front to the west: setts up to the school, asphalt along the sports hall
    patch(-104.9, -89.6, -69, 34.6, SETTS); patch(-111.2, -107.2, -62, 18, SETTS);
    patch(-104.9, -72.7, 34.6, 42.6, ASPHALT);
    rail(-93.4, -58, -42); rail(-93.4, -39.6, -27.4); rail(-93.4, -25.2, -8);   // the gap: the way to bangolf's door (minigolf.ts)
    for (const v of [-50, -33, -24]) { const [x, z] = P(-94.6, v); bench(b, x, z, A - Math.PI / 2, 2, WARM); }
    for (const v of [-46, -28]) { const [x, z] = P(-94.4, v); litterBin(b, x, z, A); }
    for (const [u, v] of [[-103.8, -52], [-103.8, -30], [-103.8, -8], [-103.8, 20], [-98, 32]]) lamp(u, v);
    // bike racks and their bikes
    for (const [u, v0, n] of [[-98.6, -7, 22], [-101.6, -7, 22]]) for (let i = 0; i < n; i++) {
        const v = v0 + i * 0.75, g = at(u, v);
        bar(b.m, g.P(-0.4, 0, 0), g.P(-0.4, 0, 0.4), 0.016, GALV); bar(b.m, g.P(0.1, 0, 0), g.P(0.1, 0, 0.4), 0.016, GALV); bar(b.m, g.P(-0.4, 0, 0.4), g.P(0.1, 0, 0.4), 0.016, GALV);
        const k = placeChance(u + v, v);
        if (k < 0.55) { const [x, z] = P(u - 0.3, v + 0.2); bike(b, x, z, A + (k - 0.27) * 0.3, BIKES[Math.floor(k * 10.9) % 6]); }
    }
    // the beds at the sports hall's corner, the bench between them, shrubs (none before the hall's door, sporthall.ts)
    stoneWall(-106.5, 39.1, 16, 0.5, 0.7); stoneWall(-114.6, 40.9, 4, 0.5, 0.7, Math.PI / 2);
    for (const [u, v] of [[-104.7, 41], [-107.5, 40.9], [-110.5, 41], [-113, 41]]) { const g = at(u, v); lathe(b.m, g, 0, 0, [[0.55, 0.1], [0.8, 0.5], [0.6, 0.95], [0.05, 1.15]], BUSH, 8); }
    for (const [u, v] of [[-88, 37.4], [-80.5, 38]]) { stoneWall(u, v, 3.4, 1.4, 0.6); const g = at(u, v); lathe(b.m, g, 0, 0, [[0.4, 0.6], [1.1, 1.2], [0.9, 1.9], [0.06, 2.4]], BUSH, 9); }
    { const [x, z] = P(-92.5, 37.5); bench(b, x, z, A, 2, WARM); }

    // ---- the front to the south-east: asphalt round the swimming hall, down to the pavilion
    patch(6.5, 36, 35.6, 48, ASPHALT); patch(6.5, 41, 48, 84, ASPHALT); patch(41, 55, 48, 60, ASPHALT); patch(-26, 6.5, 69.4, 84, ASPHALT); patch(25, 41, 84, 99, GRAVEL);
    for (let u = 38; u < 54; u += 2.7) patch(u, u + 0.12, 49, 53.8, LINE, 0.09);
    patch(38, 54, 53.8, 53.92, LINE, 0.09);
    for (const [u, v] of [[11, 66], [11, 60.5]]) { stoneWall(u, v, 4, 1.1, 0.45, Math.PI / 2); const g = at(u, v, Math.PI / 2); frameBox(b.m, g, -2.1, 2.1, -0.62, 0.62, 0.44, 0.56, TOP); }
    for (const v of [46.6, 43.4]) { const g = at(8.4, v); for (const d of [-0.9, 0, 0.9]) { bar(b.m, g.P(0, d - 0.3, 0), g.P(0, d - 0.3, 0.85), 0.02, GALV, 4); bar(b.m, g.P(0, d + 0.3, 0), g.P(0, d + 0.3, 0.85), 0.02, GALV, 4); bar(b.m, g.P(0, d - 0.3, 0.85), g.P(0, d + 0.3, 0.85), 0.02, GALV, 4); } frameBox(b.solid, g, -0.05, 0.05, -1.2, 1.2, -0.1, 0.85, GALV); }
    for (const [u, v, t] of [[34.6, 40.6, 0.2], [37.4, 37.8, 0.1]]) { const [x, z] = P(u, v); bench(b, x, z, A + t, 1.8, WARM); }
    for (const [u, v, r] of [[39.4, 37.2, 0.5], [40.6, 37.6, 0.38], [31, 92.6, 0.7], [32.4, 93.4, 0.5]]) { const g = at(u, v, u); lathe(b.m, g, 0, 0, [[r * 1.1, -0.1], [r * 1.2, r * 0.4], [r * 0.8, r * 0.8], [0.02, r]], BOULDER, 7); frameBox(b.solid, g, -r, r, -r, r, -0.2, r * 0.9, BOULDER); }
    lamp(33, 42, 4.2); lamp(43.5, 47.4, 5, GALV); lamp(25.5, 70, 6.5, GALV); lamp(12, 52, 4.2, GALV);
    { const [x, z] = P(30, 73); blueSign(b, x, z, A + 0.6); }
    {
        const g = at(27.4, 72, 0.6);
        for (const u of [-0.42, 0.42]) { bar(b.m, g.P(u, 0, -0.1), g.P(u, 0, 1.75), 0.045, BLACK, 5); frameBox(b.solid, g, u - 0.06, u + 0.06, -0.06, 0.06, -0.1, 1.8, BLACK); }
        bar(b.m, g.P(-0.42, 0, 1.75), g.P(-0.2, 0, 1.95), 0.045, BLACK, 5); bar(b.m, g.P(-0.2, 0, 1.95), g.P(0.2, 0, 1.95), 0.045, BLACK, 5); bar(b.m, g.P(0.2, 0, 1.95), g.P(0.42, 0, 1.75), 0.045, BLACK, 5);
        frameBox(b.m, g, -0.38, 0.38, -0.02, 0.02, 0.75, 1.8, BLACK);
        signs.add([[g.P(-0.37, 0.03, 0.78), g.P(0.37, 0.03, 0.78)], [g.P(0.37, -0.03, 0.78), g.P(-0.37, -0.03, 0.78)]], 1, noSmoking);
    }
    hedge(b, [P(44, 46.4), P(56, 46.4)], 0.8, 0.7);

    // ---- the willow on the square, trees on the lawn and by the front
    const trees = buildTrees(ctx.props.tile, ([[27.5, 50, 'linden', 0.36, 0.23], [50, 39, 'linden', 0.34, 0.25], [53.5, 43, 'birch', 0.36, 0.2], [-96.5, -62, 'birch', 0.4, 0.22]] as [number, number, 'linden' | 'birch', number, number][]).map(([u, v, sp, s, hue]) => {
        const [x, z] = P(u, v), y = b.y(x, z);
        frameBox(b.solid, new LocalFrame(x, z, 0, y), -0.15, 0.15, -0.15, 0.15, -0.2, 2, BARK);
        return { sp, x, y: y - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s, sy: s, hsl: [hue, 0.5, 0.7] as [number, number, number] };
    }));

    const geo = b.m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    // (6 cm over the ground, so a small constant offset does; one that grows with the slope drew it through the walls of the room it lies along: badhus.ts)
    const groundGeo = ground.geometry(), groundMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 });
    const mesh = new Mesh(geo, mat), floor = new Mesh(groundGeo, groundMat);
    mesh.castShadow = mesh.receiveShadow = floor.receiveShadow = true;
    const root = new Group();
    root.name = 'tile +4_+0';
    root.add(mesh, floor, ...signs.meshes, ...(trees ? [trees.object] : []));
    addLamps('handelsplatsen +4_+0', lamps);
    // the swimming hall inside (its walls and door are the school's: buildings/w260626004)
    const pool = useRoom({ name: 'Haganäsbadet', ...doorway(), reach: 14, place: 'n13104225967', lid: lid(), steps: roomSteps });
    root.add(pool.group);
    // its frosted windows: as light as it is outside
    const paneGeo = panes(), paneMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), windows = new Mesh(paneGeo, paneMat);
    root.add(windows);
    useTimedFrame('hallar', () => { windows.visible = roomShown('Haganäsbadet'); if (windows.visible) paneMat.color.setRGB(0.07 + 0.93 * environment.daylight, 0.09 + 0.93 * environment.daylight, 0.16 + 0.88 * environment.daylight); });
    // and the sports hall's (sporthall.ts)
    const sports = useRoom({ name: 'Sporthallen', ...hallDoor(), reach: 14, place: '', lid: hall.lid(), steps: hall.roomSteps });
    root.add(sports.group);
    const col = b.solid.trimesh();
    ctx.onUnmounted(() => { removeLamps('handelsplatsen +4_+0'); pool.dispose(); paneGeo.dispose(); paneMat.dispose(); sports.dispose(); trees?.dispose(); for (const x of [geo, mat, groundGeo, groundMat]) x.dispose(); signs.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
