// Shop fronts, near the player: on generated buildings a whole front (windows, a door, a sign with
// the shop's name), on hand-made ones, which have their own, an ÖPPET or STÄNGT plate by the door.
// An open shop's windows show its shelves, lit in the dark, and light falls on the pavement
// outside; a closed one has its blinds down.
//
// Three draw calls: the frames (lit by the scene), the pictures (plates, names, windows: one atlas,
// unlit, brightness per vertex) and the pools of light. They are rewritten only when the shops near
// the player, their open/closed or the light change.
import { allThere, lookAgain, type Seen } from './handWall.ts';
import { handBuilt } from '../world/steps.ts';
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import {
    AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Group, Mesh, MeshBasicMaterial,
    MeshStandardMaterial, Raycaster, Vector3, type Intersection,
} from 'three';
import { isOpen } from '@elmhood/protocol';
import { handDoors, MeshBuilder, MAX_SHOPS, shopUniforms, type V3 } from '@elmhood/town-kit';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { detailLoaders, tileData, tileLayerLoaders } from '../world/tileIndex.ts';
import { environment } from '../sky/environment.ts';
import { onPlaces, placeTime, PLACES_OFF } from './store.ts';
import { frontsOf, nearFronts, shopSize, type Front, type ShopSize } from './fronts.ts';
import { NAMES, ShopAtlas, UV, type Uv } from './atlas.ts';
import { doorFor, wayOpen } from './doors.ts';
import { DoorSet, type Doorway } from './DoorSet.ts';

const FAR = 85, MAX = NAMES;             // metres, shops
const EVERY = 0.5;                       // seconds between looks
const PLATE_W = 0.4, PLATE_H = 0.2, PLATE_Y = 1.55, ASIDE = 1.1;   // beside a hand-made door
const KICK = 0.45, GLASS_TOP = 2.3, DOOR_HW = 0.55, DOOR_TOP = 2.15, THICK = 0.06;
const POOL_D = 3.2, REACH = 4;            // metres: light out from the wall; a hand-made shop's windows either side of its door
const QUADS = MAX * 5;                   // a name, two windows, the door's glass, a plate
const BOARD = ['#23404f', '#5a2a2c', '#2e4632', '#3b3350', '#5a4620', '#2b2d30'];
const FRAME = ['#2d3133', '#3a2c22', '#e6e2d6', '#26332b'];

/** Kinds you sit down in: lamps and tables behind the glass instead of shelves. */
const ROOM = new Set(['cafe', 'restaurant', 'fastfood', 'hair', 'bank', 'office']);

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

const frameOf = (p: Front) => FRAME[(hash(p.id) >>> 8) % FRAME.length];

/** Where a front is: the wall at its door, the ground there, its drawn shop front (generated
 *  buildings). `sure`: the wall is found (a hand-made one loads later than its tile); `seen`: how
 *  many of the tile's hand-made buildings had loaded when we last looked for it. */
type Spot = { x: number; y: number; z: number; shop: ShopSize | null; sure: boolean; seen: Seen };

/** For checks (probe.ts): the fronts drawn. */
export const shopProbe: { near: { id: string; name: string; open: boolean }[]; door: (id: string) => number } = { near: [], door: () => 0 };

function poolTexture(): CanvasTexture {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(32, 10, 2, 32, 10, 46);      // brightest by the wall (the top)
    r.addColorStop(0, '#ffffff'); r.addColorStop(0.35, '#8a8a8a'); r.addColorStop(1, '#000000');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const side = g.createLinearGradient(0, 0, 64, 0);             // no edge at the sides
    side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(0.25, 'rgba(0,0,0,0)');
    side.addColorStop(0.75, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = side; g.fillRect(0, 0, 64, 64);
    return new CanvasTexture(c);
}

export const Shops = component((ctx) => {
    if (PLACES_OFF) return () => null;
    const three = useThree();
    const root = new Group();
    root.name = 'shops';
    const atlas = new ShopAtlas();

    const dynamic = (n: number, size: number) => new BufferAttribute(new Float32Array(n * 4 * size), size).setUsage(DynamicDrawUsage);
    const quads = (n: number) => {
        const index = new Uint16Array(n * 6), geo = new BufferGeometry();
        for (let i = 0; i < n; i++) index.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6);
        geo.setAttribute('position', dynamic(n, 3));
        geo.setAttribute('uv', dynamic(n, 2));
        geo.setAttribute('color', dynamic(n, 3));
        geo.setIndex(new BufferAttribute(index, 1));
        geo.setDrawRange(0, 0);
        return geo;
    };
    const add = (geo: BufferGeometry, mat: MeshBasicMaterial | MeshStandardMaterial, name: string) => {
        const m = new Mesh(geo, mat);
        m.frustumCulled = false;
        m.name = name;
        root.add(m);
        return m;
    };
    const frameMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    const frames = add(new BufferGeometry(), frameMat, 'shop-frames');
    frames.receiveShadow = true;
    frames.visible = false;
    const geo = quads(QUADS), mat = new MeshBasicMaterial({ map: atlas.texture, vertexColors: true });
    add(geo, mat, 'shop-pictures');
    const poolGeo = quads(MAX), poolTex = poolTexture();
    const poolMat = new MeshBasicMaterial({ map: poolTex, vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    add(poolGeo, poolMat, 'shop-light').renderOrder = 2;

    const doorSet = new DoorSet(root, atlas.texture), doorways: Doorway[] = [];
    let doorsNew = false, doorsKnown = 0;
    shopProbe.door = (id) => doorSet.openOf(id);

    let fronts: Front[] = [];
    // Älmhult's places, and a town's when its tiles come (store.ts)
    const unPlaces = onPlaces((list) => { fronts = frontsOf(list); });
    const near: Front[] = [];
    const spots = new Map<string, Spot>();
    let built = '', drawn = '', clock = EVERY;

    const ray = new Raycaster(), from = new Vector3(), dir = new Vector3(), normal = new Vector3(), hits: Intersection[] = [];

    /** The wall by a front's door, or null while its tile isn't loaded. */
    function spotOf(p: Front): Spot | null {
        let s = spots.get(p.id);
        if (s?.sure) return s;
        const { x, z, nx, nz } = p.door;
        const y = heightAt(x + nx * 0.8, z + nz * 0.8), tile = tileData.get(p.tile);
        if (y === null || !tile) return s ?? null;
        const own = p.b ? detailLoaders.get(p.tile) : undefined, handMade = !!own?.has(p.b!);
        if (!s) {
            const b = tile.buildings.find((q) => q.id === p.b);
            const shop = !handMade && b ? shopSize(p, b.footprint, b.base + b.height - y, fronts) : null;
            s = { x, y, z, shop, sure: !handMade, seen: { mounted: 0, built: -1 } };
            spots.set(p.id, s);
        }
        if (s.sure) return s;
        // A hand-made building: its wall may stand in or out of the footprint, so look for it, and
        // again whenever more of the tile's hand-made content is mounted or built (handWall.ts)
        const g = three.scene?.getObjectByName(`tile-${p.tile}`)?.getObjectByName('hand-made');
        const mounted = g?.children.length ?? 0;
        if (!g || !lookAgain(s.seen, mounted, handBuilt.n)) return s;
        s.seen = { mounted, built: handBuilt.n };
        const back = 2.2, px = x + nz * ASIDE, pz = z - nx * ASIDE;     // where the plate hangs
        ray.far = 4;
        ray.set(from.set(px + nx * back, y + PLATE_Y, pz + nz * back), dir.set(-nx, 0, -nz));
        hits.length = 0;
        ray.intersectObjects(g.children, true, hits);
        let d = Infinity;
        for (const h of hits) {
            if (!h.face) continue;
            normal.copy(h.face.normal).transformDirection(h.object.matrixWorld);
            if (normal.x * nx + normal.z * nz > 0.8 && h.distance < d) d = h.distance;
        }
        if (d < Infinity) { s.x = x + nx * (back - d); s.z = z + nz * (back - d); s.sure = true; }
        else if (allThere(mounted, own!.size, tileLayerLoaders.has(p.tile), handBuilt.pending)) s.sure = true;   // all there: the footprint will do
        return s;
    }

    /** A point of a front: r metres right of its door (seen from the street), h above the ground, o out from the wall. */
    const at = (p: Front, s: Spot, r: number, h: number, o: number): V3 =>
        [s.x + p.door.nz * r + p.door.nx * o, s.y + h, s.z - p.door.nx * r + p.door.nz * o];

    /** The frames of the shop fronts near the player (rebuilt when those change). */
    function build() {
        const m = new MeshBuilder(), board = new Color(), frame = new Color(), stone = new Color('#8a8781');
        let n = 0;
        for (const p of near) {
            const s = spots.get(p.id);
            if (!s?.sure || !s.shop) continue;
            const h = hash(p.id), { hw, top } = s.shop;
            atlas.name(n++, p.name, BOARD[h % BOARD.length], hw * 4);
            board.set(BOARD[h % BOARD.length]);
            frame.set(frameOf(p));
            const box = (r0: number, r1: number, h0: number, h1: number, o1: number, c: Color) => {
                const P = (r: number, y: number, o: number) => at(p, s, r, y, o), { nx, nz } = p.door;
                m.quad(P(r0, h0, o1), P(r1, h0, o1), P(r1, h1, o1), P(r0, h1, o1), c, [nx, 0, nz]);
                m.quad(P(r0, h1, 0), P(r1, h1, 0), P(r1, h1, o1), P(r0, h1, o1), c, [0, 1, 0]);
                m.quad(P(r0, h0, 0), P(r1, h0, 0), P(r1, h0, o1), P(r0, h0, o1), c, [0, -1, 0]);
                m.quad(P(r0, h0, 0), P(r0, h0, o1), P(r0, h1, o1), P(r0, h1, 0), c, [-nz, 0, nx]);
                m.quad(P(r1, h0, 0), P(r1, h0, o1), P(r1, h1, o1), P(r1, h1, 0), c, [nz, 0, -nx]);
            };
            const f = THICK + 0.06;
            box(-hw, hw, -0.5, top, THICK, frame);                          // the back board
            box(-hw - 0.04, hw + 0.04, top - 0.6, top, f + 0.04, board);    // the sign over it
            for (const side of hw > DOOR_HW + 0.4 ? [-1, 1] : []) {
                const lo = Math.min(side * DOOR_HW, side * hw), hi = Math.max(side * DOOR_HW, side * hw);
                box(lo, hi, -0.5, KICK, f, stone);
                box(lo, hi, KICK, KICK + 0.06, f + 0.04, frame);
                const post = side * (DOOR_HW + 0.05), end = side * (hw - 0.05);
                box(post - 0.05, post + 0.05, 0, top - 0.6, f + 0.01, frame);
                box(end - 0.05, end + 0.05, 0, top - 0.6, f + 0.01, frame);
            }
            box(-hw, hw, GLASS_TOP, top - 0.6, f, frame);
            box(-DOOR_HW, DOOR_HW, DOOR_TOP, GLASS_TOP, f, frame);
            box(-DOOR_HW, DOOR_HW, -0.5, 0.06, f, stone);                   // the threshold
            box(DOOR_HW - 0.18, DOOR_HW - 0.14, 0.95, 1.3, f, frame);       // the handle
        }
        frames.geometry.dispose();
        frames.geometry = m.geometry();
        frames.visible = n > 0;
        if (n) atlas.texture.needsUpdate = true;
    }

    let q = 0;
    /** One picture: corners counter-clockwise seen from its front, part of the atlas, colour. */
    function put(b: BufferGeometry, i: number, a0: V3, a1: V3, a2: V3, a3: V3, [u0, v0, u1, v1]: Uv, r: number, g: number, bl: number) {
        const pos = b.attributes.position.array, uv = b.attributes.uv.array, col = b.attributes.color.array;
        let k = i * 12;
        for (const a of [a0, a1, a2, a3]) { pos[k] = a[0]; pos[k + 1] = a[1]; pos[k + 2] = a[2]; col[k] = r; col[k + 1] = g; col[k + 2] = bl; k += 3; }
        (uv as Float32Array).set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8);
    }

    /** A shop's door, to open: its drawn front's, or the hand-made building's own (none found: none). */
    function doorway(p: Front, s: Spot, open: boolean, uv: Uv, light: number) {
        const { nx, nz } = p.door, f = { id: p.id, px: p.door.x, pz: p.door.z, uv, light, open };
        if (s.shop) {
            const [x, y, z] = at(p, s, 0, 0.06, THICK + 0.07);
            doorways.push({ ...f, x, y, z, nx, nz, w: DOOR_HW * 2, h: DOOR_TOP - 0.06, double: false, colour: new Color(frameOf(p)).getHex(), way: false });
            return;
        }
        const d = doorFor(handDoors.values(), s.x, s.y, s.z, nx, nz);
        if (!d) return;
        const same = doorways.findIndex((q) => q.x === d.x && q.z === d.z && q.y === d.y);
        if (same < 0) doorways.push({ ...f, ...d, double: d.double || d.w > 1.4 });
        else if (open && !doorways[same].open) doorways[same] = { ...doorways[same], ...f, id: doorways[same].id };    // two shops' door: it opens while either is open
    }

    /** The doors into rooms one can walk into that are no front's own (a pub's second door, to its stairs). */
    function ways() {
        const t = placeTime(), by = near.flatMap((p) => { const s = spots.get(p.id); return s?.sure ? [{ x: s.x, z: s.z, nx: p.door.nx, nz: p.door.nz, open: isOpen(p, t) }] : []; });
        for (const d of handDoors.values()) {
            if (!d.way || Math.hypot(d.x - me.position.x, d.z - me.position.z) > FAR || doorways.some((q) => q.x === d.x && q.z === d.z && q.y === d.y)) continue;
            doorways.push({ ...d, id: `way ${d.x.toFixed(1)} ${d.z.toFixed(1)}`, px: d.x, pz: d.z, uv: UV.blind, light: 0, double: d.double || d.w > 1.4, open: wayOpen(d, by) });
        }
    }

    function draw(dark: number) {
        const t = placeTime(), day = 0.95 - 0.75 * dark;
        let pools = 0, n = 0, lights = 0;
        q = 0;
        shopProbe.near.length = doorways.length = 0;
        doorsNew = true;
        for (const p of near) {
            const s = spots.get(p.id);
            if (!s?.sure) continue;
            const open = isOpen(p, t);
            shopProbe.near.push({ id: p.id, name: p.name, open });
            const pic = (r0: number, r1: number, h0: number, h1: number, o: number, uv: Uv, k: number) =>
                put(geo, q++, at(p, s, r0, h0, o), at(p, s, r1, h0, o), at(p, s, r1, h1, o), at(p, s, r0, h1, o), uv, k, k, k);
            const glass = open ? 0.42 + 0.5 * dark : 0.5 * day, inside = !open ? UV.blind : ROOM.has(p.kind) ? UV.room : UV.inside;
            doorway(p, s, open, inside, glass);
            const plateK = Math.max(day, open ? 0.75 : 0.3), plate = open ? UV.open : UV.closed;
            if (s.shop) {
                const { hw, top } = s.shop, f = THICK + 0.12;
                pic(-hw, hw, top - 0.55, top - 0.05, f, UV.name(n++), open ? Math.max(day, 0.9) : day * 0.8);
                // the glass: by day darker than the street, in the dark the shop's own light
                if (hw > DOOR_HW + 0.4) {
                    pic(-hw + 0.1, -DOOR_HW - 0.1, KICK + 0.06, GLASS_TOP, THICK + 0.01, inside, glass);
                    pic(DOOR_HW + 0.1, hw - 0.1, KICK + 0.06, GLASS_TOP, THICK + 0.01, inside, glass);
                }
                pic(-DOOR_HW, DOOR_HW, 0.06, DOOR_TOP, THICK + 0.01, inside, glass * 0.85);
                pic(-PLATE_W / 2, PLATE_W / 2, PLATE_Y - PLATE_H / 2, PLATE_Y + PLATE_H / 2, THICK + 0.03, plate, plateK);
            } else {
                // a hand-made building's own windows (the building material lights them)
                if (lights < MAX_SHOPS) shopUniforms.uShops.value[lights++].set(s.x, s.y, s.z, open ? REACH : -REACH);
                const way = doorFor(handDoors.values(), s.x, s.y, s.z, p.door.nx, p.door.nz);
                if (way?.way) {
                    // over a door one can walk in through (windows and other doors beside it)
                    const { x, y, z, nx, nz, h } = way, on = (r: number, up: number): V3 => [x + nz * r + nx * 0.12, y + h + 0.05 + up, z - nx * r + nz * 0.12];
                    put(geo, q++, on(-PLATE_W / 2, 0), on(PLATE_W / 2, 0), on(PLATE_W / 2, PLATE_H), on(-PLATE_W / 2, PLATE_H), plate, plateK, plateK, plateK);
                } else pic(ASIDE - PLATE_W / 2, ASIDE + PLATE_W / 2, PLATE_Y - PLATE_H / 2, PLATE_Y + PLATE_H / 2, 0.04, plate, plateK);
            }
            if (open && dark > 0.05) {
                const w = s.shop ? s.shop.hw + 1 : 2;
                const on = (r: number, o: number): V3 => { const v = at(p, s, r, 0, o); v[1] = (heightAt(v[0], v[2]) ?? s.y) + 0.2; return v; };
                put(poolGeo, pools++, on(-w, POOL_D), on(w, POOL_D), on(w, 0.05), on(-w, 0.05), [0, 0, 1, 1], 0.42 * dark, 0.33 * dark, 0.21 * dark);
            }
        }
        ways();
        shopUniforms.uShopCount.value = lights;
        geo.setDrawRange(0, q * 6);
        poolGeo.setDrawRange(0, pools * 6);
        for (const b of [geo, poolGeo]) for (const a of ['position', 'uv', 'color']) b.attributes[a].needsUpdate = true;
    }

    useTimedFrame('butiker', (_, dt) => {
        doorSet.update(Math.min(dt, 0.1), doorways, doorsNew);
        doorsNew = false;
        clock += dt;
        if (clock < EVERY || !fronts.length) return;
        clock = 0;
        nearFronts(fronts, me.position.x, me.position.z, FAR, MAX, near).sort((a, b) => (a.id < b.id ? -1 : 1));    // the same order wherever you stand
        const dark = Math.round((1 - environment.daylight) * 20) / 20, t = placeTime();
        let set = '', state = `${dark}`;
        for (const p of near) if (spotOf(p)?.sure) { set += `|${p.id}`; state += isOpen(p, t) ? '+' : '-'; }
        if (set !== built) build();
        if (set !== built || state !== drawn || handDoors.size !== doorsKnown) draw(dark);
        doorsKnown = handDoors.size;
        built = set; drawn = state;
    });

    ctx.onUnmounted(() => {
        unPlaces();
        shopUniforms.uShopCount.value = 0;
        doorSet.dispose();
        frames.geometry.dispose(); frameMat.dispose(); geo.dispose(); mat.dispose(); atlas.texture.dispose();
        poolGeo.dispose(); poolMat.dispose(); poolTex.dispose();
    });
    return () => <primitive object={root} />;
});
