// The beach on Menorca behind the secret portal (docs/agents/87-strand.md), a chunk of its own: loaded when one has found the
// portal, made as one goes through, gone when one has left. Its ground, sea level and trunks are the town's own kind
// (terrain.ts, light/state.ts, physics/), so walking, swimming, the camera and the others work there as anywhere.
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { tileId } from '@elmhood/protocol';
import { placeChance, type GenTile } from '@elmhood/town-kit';
import { VIEW } from '../config.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { solidMesh } from '../physics/solidMesh.ts';
import { trunkTrimesh } from '../physics/trunks.ts';
import { measuredTree, trunkColliders } from '../world/nature/placement.ts';
import { buildBushes, buildTrees } from '../world/nature/trees.ts';
import { dropPostSign, postSign } from '../world/postSign.ts';
import { registerTerrain, sampleGrid, unregisterTerrain } from '../world/terrain.ts';
import { setLake } from '../world/light/state.ts';
import { LAKE_N } from '../world/light/size.ts';
import { offerSeats, withdrawSeats } from '../seats/state.ts';
import { arch } from './arch.ts';
import { makeBodega } from './bodega.ts';
import { foundLines } from './found.ts';
import { KeysMan } from './keysMan.ts';
import { PLAYER, strandSeats } from './lido.ts';
import { makeSea, NET, seaTime, seaLift, tickSea } from './sea.ts';
import { Singer } from './singer.ts';
import { Surf } from './surf.ts';
import { cliffFoot, cliffTop, edge, heights, MID, N, rise, SEA, SHORE, SHORE_OUT, SIZE, STEP, TILE, TIP } from './place.ts';

const ID = tileId(TILE.tx, TILE.ty), X0 = MID.x - SIZE / 2, Z0 = MID.z - SIZE / 2;
/** 0..1, the same every time. */
const chance = (a: number, b: number, k: number) => placeChance(a, b, k);

/** The sand: pale, wet at the water's edge, with the sea's net of light on the bed. */
function sandMaterial() {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
    m.defines = { ...m.defines, NO_WEATHER: '' };
    m.customProgramCacheKey = () => 'elmhood-strand-sand';
    m.onBeforeCompile = (s) => {
        s.uniforms.uSea = seaTime; s.uniforms.uLift = seaLift;
        s.vertexShader = `varying vec3 vSand;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSand = position;');
        s.fragmentShader = `uniform float uSea, uLift; varying vec3 vSand;${NET}
            float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); }\n${s.fragmentShader}`
            .replace('#include <color_fragment>', `#include <color_fragment>
                float over = vSand.y - ${SEA.toFixed(1)}, dist = length(vViewPosition);
                diffuseColor.rgb *= 1. + (grain(vSand.xz * 38.) - .5) * .13 * (1. - smoothstep(4., 22., dist));
                diffuseColor.rgb *= 1. + .035 * sin(vSand.x * 1.1 + 2. * sin(vSand.z * .7)) * sin(vSand.z * 1.3);
                float wet = 1. - smoothstep(.10, .19, over + .015 * sin(vSand.x * 1.7));
                diffuseColor.rgb *= mix(vec3(1.), vec3(.74, .69, .62), wet * step(-.02, over) + .35 * step(over, -.02));
                diffuseColor.rgb += vec3(.22, .28, .24) * seaNet(vSand.xz * 1.7, uSea) * smoothstep(.0, -.5, over) * exp(over * .28) * (1. - smoothstep(25., 70., dist));`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
                {
                    // ripples the wind has drawn in the dry sand, and the waves in the sand under water
                    vec2 q = vSand.xz; float k = .07 * (1. - smoothstep(6., 30., dist));
                    normal = normalize(normal + (viewMatrix * vec4(k * .5 * cos(q.x * 9. + 3. * sin(q.y * 1.1)), 0., k * cos(q.y * 17. + 2.4 * sin(q.x * 1.3) + sin(q.x * 3.7)), 0.)).xyz);
                }`)
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .32, wet * step(0., over));');
    };
    return m;
}

const SAND = new Color('#fff0d2').multiplyScalar(1.5), NEEDLES = new Color('#b39a69'), SCRUB = new Color('#8f9560'), SOIL = new Color('#cdb285'), BED = new Color('#f1e8cf'), GRASS = new Color('#3f6353');

/** The ground's colour at (u, v), `y` over the sea. */
function groundColour(u: number, v: number, y: number, out: Color): Color {
    const s = v - edge(u), mix = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
    const patch = 0.5 + 0.25 * Math.sin(u * 0.21 + 2 * Math.sin(v * 0.13)) + 0.25 * Math.sin(v * 0.27 + 1.7 * Math.sin(u * 0.17));
    out.copy(y < 0 ? BED : SAND);
    // meadows of sea grass on the bed, dark from above
    if (y < 0) return out.lerp(GRASS, 0.85 * mix(2.2, 3.6, -y) * mix(0.42, 0.6, patch));
    out.lerp(NEEDLES, mix(34, 44, s + 5 * patch) * 0.9);
    const land = Math.abs(u) - cliffFoot(v, Math.sign(u) || 1);
    if (land > 1 && y > 3) out.copy(SOIL).lerp(SCRUB, mix(0.25, 0.75, patch));
    return out;
}

function groundMesh(h: number[]) {
    const pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), index = new Uint32Array((N - 1) * (N - 1) * 6), c = new Color();
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
        const u = i * STEP - SIZE / 2, v = j * STEP - SIZE / 2, rim = i === 0 || j === 0 || i === N - 1 || j === N - 1;
        // (its outer edge goes down into the sea: an island, from above)
        pos.set([X0 + i * STEP, rim ? Math.min(h[k]!, SEA - 7) : h[k]!, Z0 + j * STEP], k * 3);
        groundColour(u, v, h[k]! - SEA, c).toArray(col, k * 3);
    }
    let o = 0;
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i; index.set([a, a + N, a + N + 1, a, a + N + 1, a + 1], o); o += 6; }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('color', new BufferAttribute(col, 3));
    geo.setIndex(new BufferAttribute(index, 1));
    geo.computeVertexNormals();
    return geo;
}

const LAYERS = ['#efe5cd', '#dcc8a0', '#e9dabb', '#cfb486', '#f1e9d6', '#d8c196'].map((c) => new Color(c)), DAMP = new Color('#8d8263');
/** The limestone in its layers, some standing out over the ones that have worn away, on the side `s`: along the sand, round the headland and off. */
function cliff(s: number) {
    const way: { u: number; v: number; nu: number; nv: number }[] = [];
    for (let v = 47; v > TIP + 4; v -= 1.7) way.push({ u: s * cliffFoot(v, s), v, nu: -s, nv: 0 });
    const last = cliffFoot(TIP, s);
    for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; way.push({ u: s * (last + 4 * Math.sin(a) + 0.2), v: TIP + 4 - 4 * (1 - Math.cos(a)) - 0.8 * i, nu: -s * Math.cos(a), nv: -Math.sin(a) }); }
    for (let u = last + 6; u < 119; u += 2.2) way.push({ u: s * u, v: TIP - 3 + 2.2 * Math.sin(u * 0.23) + 1.1 * Math.sin(u * 0.6), nu: 0, nv: -1 });
    const ROWS = 13, w = way.length, p: Vector3[] = [], pos: number[] = [], col: number[] = [], c = new Color();
    way.forEach((q, i) => {
        const low = Math.min(-0.6, rise(q.u, q.v) - 0.8), top = Math.max(cliffTop(q.u - q.nu * 5, q.v - q.nv * 5), rise(q.u - q.nu * 5, q.v - q.nv * 5));
        for (let r = 0; r < ROWS; r++) {
            const f = r / (ROWS - 2), cap = r === ROWS - 1, y = cap ? top + 0.12 : low + (top - low) * Math.min(1, f) + 0.12 * (chance(i, r, 3) - 0.5);
            // each layer in or out by itself, a notch worn by the waves at the bottom, and the whole leaning back
            const layer = 0.55 * Math.sin(r * 2.4 + 0.12 * i) + 0.7 * (chance(i, r, 1) - 0.5) + 0.35 * Math.sin(i * 0.9 + r * 0.4), notch = y > 0 && y < 1.1 ? 0.45 : 0;
            const back = cap ? 6.5 : 1.7 * f + notch - 0.8 * layer * (0.35 + 0.65 * f);
            p.push(new Vector3(MID.x + q.u - q.nu * back + (cap ? 0 : 0.5 * (chance(i, r, 2) - 0.5) * Math.abs(q.nv)), SEA + y, MID.z + q.v - q.nv * back + (cap ? 0 : 0.5 * (chance(i, r, 2) - 0.5) * Math.abs(q.nu))));
        }
    });
    const tri = (a: number, b: number, d: number, r: number, i: number) => {
        const t = s > 0 ? [a, d, b] : [a, b, d];
        for (const k of t) { const q = p[k]!; pos.push(q.x, q.y, q.z); }
        c.copy(LAYERS[(r + (chance(i >> 2, r, 5) > 0.8 ? 1 : 0)) % LAYERS.length]!).multiplyScalar(0.94 + 0.1 * chance(i, r, 4));
        const y = p[a]!.y - SEA;
        if (y < 0.55 && way[i]!.v < edge(way[i]!.u) + 2) c.lerp(DAMP, 0.6);
        if (r === ROWS - 2) c.copy(SOIL).lerp(SCRUB, 0.35 + 0.4 * chance(i, r, 6));
        for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
    };
    for (let i = 0; i < w - 1; i++) for (let r = 0; r < ROWS - 1; r++) {
        const a = i * ROWS + r, b = a + ROWS;
        tri(a, b, b + 1, r, i); tri(a, b + 1, a + 1, r, i);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    geo.computeVertexNormals();
    return geo;
}

/** The dry-stone wall behind the sand, as they stand all over the island: where one's way ends. */
function wall(mat: MeshStandardMaterial) {
    const at: { x: number; y: number; z: number; w: number; h: number; k: number }[] = [];
    for (let r = 0; r < 4; r++) for (let u = -56, k = 0; u < 56; k++) {
        const w = (r === 3 ? 0.42 : 0.3) + 0.3 * chance(k, r, 7), h = r === 3 ? 0.26 : 0.29, v = 40.2 + 1.2 * Math.sin(u * 0.05);
        at.push({ x: MID.x + u + w / 2, y: SEA + rise(u + w / 2, v) + 0.1 + r * 0.27, z: MID.z + v, w, h, k: k * 5 + r });
        u += w - 0.02;
    }
    const geo = new BoxGeometry(1, 1, 1), mesh = new InstancedMesh(geo, mat, at.length), m = new Matrix4(), q = new Quaternion(), ax = new Vector3(), c = new Color();
    at.forEach((s, i) => {
        q.setFromAxisAngle(ax.set(chance(s.k, 1, 8) - 0.5, 1, chance(s.k, 2, 8) - 0.5).normalize(), 0.22 * (chance(s.k, 3, 8) - 0.5));
        mesh.setMatrixAt(i, m.compose(new Vector3(s.x, s.y, s.z), q, new Vector3(s.w, s.h, 0.52 + 0.14 * chance(s.k, 4, 8))));
        mesh.setColorAt(i, c.copy(LAYERS[s.k % LAYERS.length]!).multiplyScalar(0.8 + 0.18 * chance(s.k, 5, 8)));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    return { mesh, dispose() { mesh.dispose(); geo.dispose(); } };
}

/** "Flygplatsen": white on blue, a plane, and where it goes. */
function airportSign(d: CanvasRenderingContext2D) {
    d.fillStyle = '#1f4d73'; d.fillRect(0, 0, 512, 256);
    d.strokeStyle = d.fillStyle = '#f4f2ea'; d.lineWidth = 7; d.strokeRect(10, 10, 492, 236);
    d.textAlign = 'center'; d.textBaseline = 'middle';
    d.font = '800 68px Nunito, system-ui, sans-serif'; d.fillText('Flygplatsen', 256, 88);
    d.fillStyle = '#ffd166'; d.font = '700 46px Nunito, system-ui, sans-serif'; d.fillText('Hem · Möcklanda', 256, 180);
}

/** The sign one sees straight ahead as one comes out, for good (a player's wish), so high that one walks under it. */
const WELCOME_AT = { u: SHORE_OUT.x - MID.x, v: 17 };
function welcomeSign(d: CanvasRenderingContext2D) {
    d.fillStyle = '#0f5c66'; d.fillRect(0, 0, 512, 256);
    d.strokeStyle = '#ffd166'; d.lineWidth = 9; d.strokeRect(13, 13, 486, 230);
    d.textAlign = 'center'; d.textBaseline = 'middle';
    d.fillStyle = '#fffaf0'; d.font = '700 48px Nunito, system-ui, sans-serif'; d.fillText('Välkommen till', 256, 70);
    d.fillStyle = '#ffd166'; d.font = '800 104px Nunito, system-ui, sans-serif'; d.fillText('Menorca', 256, 156, 450);
}

/** The sign that says how many have found the way here. */
const foundSign = (lines: readonly [string, string, string]) => (d: CanvasRenderingContext2D) => {
    d.fillStyle = '#0f5c66'; d.fillRect(0, 0, 512, 256);
    d.strokeStyle = '#ffd166'; d.lineWidth = 8; d.strokeRect(12, 12, 488, 232);
    d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillStyle = '#fff';
    d.font = '700 38px Nunito, system-ui, sans-serif'; d.fillText(lines[0], 256, 48);
    d.font = '700 32px Nunito, system-ui, sans-serif'; d.fillText(lines[2], 256, 210, 440);
    d.fillStyle = '#ffd166'; d.font = '800 112px Nunito, system-ui, sans-serif'; d.fillText(lines[1], 256, 132, 470);
};
/** Where it stands: to the left as one comes out, turned to who does. */
const FOUND_AT = { u: -10.8, v: 19.8, yaw: 0.76 };

export type Beach = { object: Group; /** how many have found the way here, and which the player was (found.ts); 0: no sign */ tell(count: number, mine: number): void; tick(dt: number, x: number, z: number, yaw: number): void; dispose(): void };

export function makeBeach(world: RAPIER.World, R: typeof RAPIER): Beach {
    const object = new Group(), parts: { dispose(): void }[] = [], solids: number[] = [], h = heights();
    object.name = 'strand';
    // the song first of all: it plays while one is still in the light
    const singer = new Singer(), hear = (x: number, z: number, yaw: number) => singer.from(MID.x + PLAYER.u - x, MID.z + PLAYER.v - z, yaw);
    parts.push(singer);
    hear(SHORE_OUT.x, SHORE_OUT.z, SHORE_OUT.yaw);
    singer.tick(0);
    const bounds = { minX: X0, maxX: X0 + SIZE, minZ: Z0, maxZ: Z0 + SIZE };
    const tile = { id: ID, tx: TILE.tx, ty: TILE.ty, bounds, terrain: [{ step: STEP, n: N, origin: [X0, Z0], heights: h }], areas: [], roads: [], rails: [], buildings: [], trees: [], props: [], homes: [] } as unknown as GenTile;
    const add = (geo: BufferGeometry, mat: MeshStandardMaterial, casts: boolean) => {
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = casts; mesh.receiveShadow = true;
        object.add(mesh); parts.push(geo);
        const p = geo.attributes.position!.array as Float32Array;
        solids.push(solidMesh(world, R, { vertices: p, indices: geo.index ? Uint32Array.from(geo.index.array) : Uint32Array.from({ length: p.length / 3 }, (_, i) => i) }));
    };
    const sand = sandMaterial(), rock = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), stone = new MeshStandardMaterial({ roughness: 0.95 });
    for (const m of [rock, stone]) m.defines = { ...m.defines, NO_WEATHER: '' };
    parts.push(sand, rock, stone);
    add(groundMesh(h), sand, false);
    for (const s of [-1, 1]) add(cliff(s), rock, true);
    const sea = makeSea(MID.x, MID.z, (u, v) => sampleGrid(tile.terrain[0]!, MID.x + u, MID.z + v), VIEW);
    object.add(sea.mesh); parts.push(sea);
    const stones = wall(stone);
    object.add(stones.mesh); parts.push(stones);

    // Aleppo pines behind the wall and up on the cliffs, a few in over the sand; rosemary and mastic between them
    const pines = [[-31, 33, 7.5, 6.5], [27, 34.5, 8.5, 7.5], [38, 29, 6, 5.5], [-19, 37.5, 6.5, 6]] as [number, number, number, number][];
    const shrubs: { u: number; v: number }[] = [];
    for (let i = 0; i < 24; i++) for (let j = 0; j < 23; j++) {
        const u = -115 + i * 10 + 7 * (chance(i, j, 11) - 0.5), v = -60 + j * 7.5 + 6 * (chance(i, j, 12) - 0.5), over = Math.abs(u) - cliffFoot(v, Math.sign(u) || 1);
        const up = over > 7 && v > TIP + 6 && Math.abs(u) < 104, behind = v > 43 && Math.abs(u) < 104;
        if (!up && !behind) continue;
        const f = chance(i, j, 13);
        if (behind ? f < 0.85 : f < 0.42) pines.push([u, v, 5.5 + 4.5 * chance(i, j, 14), 5 + 3 * chance(i, j, 15)]);
        else shrubs.push({ u, v });
        if (chance(i, j, 16) > 0.4) shrubs.push({ u: u + 3.5, v: v + 2 });
    }
    for (let i = 0; i < 26; i++) shrubs.push({ u: -46 + i * 3.7 + 2 * (chance(i, 0, 17) - 0.5), v: 36 + 3 * chance(i, 1, 17) });
    const placed = pines.map(([u, v, high, crown]) => ({ ...measuredTree(tile, MID.x + u, MID.z + v, high, crown, 'pine'), hsl: [0.2 + 0.03 * chance(u, v, 19), 0.5, 0.86 + 0.14 * chance(u, v, 20)] as [number, number, number] })), woods = buildTrees(tile, placed);
    if (woods) { object.add(woods.object); parts.push(woods); }
    const bushes = buildBushes(tile, shrubs.map(({ u, v }, i) => ({ x: MID.x + u, y: SEA + rise(u, v) - 0.05, z: MID.z + v, yaw: chance(i, 2, 18) * 6.28, s: 0.7 + 0.6 * chance(i, 3, 18), v: Math.floor(chance(i, 4, 18) * 1000) })));
    if (bushes) { object.add(bushes.object); parts.push(bushes); }

    const home = arch(SHORE, SEA + rise(SHORE.x - MID.x, SHORE.z - MID.z) - 0.02, false);
    object.add(home.object); parts.push(home);
    // the sign beside it, on the side one comes from
    const sx = SHORE.x + 2.75 * Math.cos(SHORE.yaw), sz = SHORE.z - 2.75 * Math.sin(SHORE.yaw), sy = SEA + rise(sx - MID.x, sz - MID.z);
    const sign = postSign({ w: 1.7, y: 1.6, at: 0.82, top: 2.03 }, stone, airportSign);
    sign.position.set(sx, sy, sz); sign.rotation.y = SHORE.yaw;
    object.add(sign); parts.push({ dispose: () => dropPostSign(sign) });
    const welcome = postSign({ w: 4.2, y: 4, at: 2, top: 5.15, thick: 0.09 }, stone, welcomeSign);
    welcome.position.set(MID.x + WELCOME_AT.u, SEA + rise(WELCOME_AT.u, WELCOME_AT.v), MID.z + WELCOME_AT.v);
    object.add(welcome); parts.push({ dispose: () => dropPostSign(welcome) });
    for (const t of [trunkTrimesh(trunkColliders(placed)), trunkTrimesh(home.sides)]) solids.push(solidMesh(world, R, t));

    registerTerrain(tile);
    const water = new Float32Array(LAKE_N * LAKE_N), px = SIZE / LAKE_N;
    // (the level over the water and the lowest sand beside it: what is dry there is over it)
    for (let j = 0, k = 0; j < LAKE_N; j++) for (let i = 0; i < LAKE_N; i++, k++) { const u = (i + 0.5) * px - SIZE / 2, v = (j + 0.5) * px - SIZE / 2; water[k] = v < edge(u) + px ? SEA : NaN; }
    setLake(ID, water);

    // the bodega, the loungers and the man who plays
    const ground = (x: number, z: number) => sampleGrid(tile.terrain[0]!, x, z), bodega = makeBodega(ground), man = new KeysMan(ground);
    object.add(bodega.object, man.object); parts.push(bodega, man);
    solids.push(solidMesh(world, R, bodega.solid));
    offerSeats('strand', strandSeats(ground));

    const surf = new Surf();
    let t = 0, tally: Group | null = null, told = '';
    parts.push({ dispose() { if (tally) dropPostSign(tally); } });
    tickSea(0);
    return {
        object,
        tell(count, mine) {
            const key = count ? `${count} ${mine}` : '';
            if (key === told) return;
            told = key;
            if (tally) { dropPostSign(tally); tally = null; }
            if (!key) return;
            tally = postSign({ w: 1.9, y: 1.55, at: 0.9, top: 2.05 }, stone, foundSign(foundLines(count, mine)));
            tally.position.set(MID.x + FOUND_AT.u, SEA + rise(FOUND_AT.u, FOUND_AT.v), MID.z + FOUND_AT.v); tally.rotation.y = FOUND_AT.yaw;
            object.add(tally);
        },
        tick(dt, x, z, yaw) {
            t += dt;
            tickSea(t);
            home.tick(dt, t);
            singer.tick(t);
            hear(x, z, yaw);
            man.tick(dt, singer.song);
            surf.tick(t, z - MID.z - edge(x - MID.x));
        },
        dispose() {
            for (const s of solids) dropCollider(world, s);
            for (const p of parts) p.dispose();
            withdrawSeats('strand');
            unregisterTerrain(ID); setLake(ID, null);
            object.clear();
        },
    };
}
