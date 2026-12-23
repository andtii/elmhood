// The town's everyday things, near the player (routine.ts says when): wheelie bins by the houses
// or out by the road, boards on the pavement outside open cafés, the fish van on its day, the
// library's book return. Two draw calls, rewritten twice a second at most, when something changes.
// They are solid: their capsules go through the same feeds as people's (physics/feeds.ts).
import { standOn } from '../world/ground/standOn.ts';
import { solidLater } from '../physics/later.ts';
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import {
    BufferGeometry, type CanvasTexture, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
} from 'three';
import { REFUSE_EACH, hashString, isOpen, type TownPlace } from '@elmhood/protocol';
import { carry } from '../ambience/mix.ts';
import { synth } from '../ambience/synth.ts';
import { newFrame } from '../buses/frame.ts';
import { serverNow } from '../net/clock.ts';
import { renderTime } from '../physics/loop.ts';
import { EDGE, KNOCKS, binAt, leftAs, type Stand } from '../refuse/bins.ts';
import { truckAt, truckTime, turnOf } from '../refuse/state.ts';
import { canvasPicture, MeshBuilder, type V3 } from '@elmhood/town-kit';
import { feed, feedPush, FEED_RANGE } from '../physics/feeds.ts';
import { environment } from '../sky/environment.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { onPlaces, placeTime, PLACES_OFF } from './store.ts';
import { frontsOf, nearFronts, type Front } from './fronts.ts';
import { APART, binOut, boardOf, isFishVan, isLibrary, tileBins, type Bins, type BoardText } from './routine.ts';

const FAR = 90, MAX_BINS = 120, EVERY = 0.5, MAX_BOARDS = 10;
/** A bin is moved only when the player isn't this near (m): nobody sees it jump. */
const UNSEEN = 25;

/** For checks (probe.ts): bins drawn and how many of them are out, boards out, the van there. */
export const routineProbe = { bins: 0, out: 0, boards: 0, van: false, emptied: 0 };

// the picture: cells of 256 × 256 (boards and signs), the last one white
const CELLS = { lunch: 0, fika: 1, in: 2, fish: 3, books: 4, white: 5 };
type Cell = keyof typeof CELLS;

function picture(): CanvasTexture {
    return canvasPicture(768, 512, (g) => {
        const cell = (k: Cell, bg: string, fg: string, lines: [string, number][]) => {
            const x = (CELLS[k] % 3) * 256, y = Math.floor(CELLS[k] / 3) * 256;
            g.fillStyle = bg; g.fillRect(x, y, 256, 256);
            g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
            const total = lines.reduce((s, [, px]) => s + px * 1.15, 0);
            let at = y + 128 - total / 2;
            for (const [text, px] of lines) {
                g.font = `600 ${px}px "Gill Sans", "Trebuchet MS", system-ui, sans-serif`;
                g.fillText(text, x + 128, at + px * 0.58, 236);
                at += px * 1.15;
            }
        };
        cell('white', '#ffffff', '#ffffff', []);
        cell('lunch', '#22282a', '#f4f0e2', [['Dagens', 58], ['lunch', 84]]);
        cell('fika', '#2a2420', '#f4e6c8', [['Kaffe', 72], ['&', 40], ['bulle', 72]]);
        cell('in', '#23303a', '#f4f0e2', [['Välkommen', 50], ['in!', 84]]);
        cell('fish', '#1f5f8b', '#ffffff', [['FISK', 104], ['färsk & rökt', 40]]);
        cell('books', '#3b4a52', '#ffffff', [['Bok-', 56], ['inlämning', 52]]);
    }, 4, 'seen')!;
}

/** Quads with a picture and a colour each, in a frame standing on the ground. */
class Things {
    pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = [];
    private o: V3 = [0, 0, 0];
    private c = 1; private s = 0;

    /** From here on, (r, up, out) are from this point, `out` along (nx, nz), r to the right seen from there. */
    place(x: number, y: number, z: number, nx: number, nz: number) { this.o = [x, y, z]; this.c = nx; this.s = nz; }

    /** Corners (r, up, out) counter-clockwise from the bottom left, seen from outside. */
    quad(p: V3[], colour: Color, cell: Cell = 'white') {
        const at = p.map(([r, u, o]): V3 => [this.o[0] + this.s * r + this.c * o, this.o[1] + u, this.o[2] - this.c * r + this.s * o]);
        const a = at[0], b = at[1], d = at[3];
        const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
        const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
        const i = CELLS[cell], m = cell === 'white' ? 0.1 : 0.004, u0 = (i % 3) / 3 + m, u1 = (i % 3 + 1) / 3 - m, v1 = 1 - Math.floor(i / 3) / 2 - m, v0 = 0.5 - Math.floor(i / 3) / 2 + m;
        const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
        for (const k of [0, 1, 2, 0, 2, 3]) {
            this.pos.push(...at[k]); this.uv.push(...uv[k]);
            this.nor.push(n[0] / l, n[1] / l, n[2] / l); this.col.push(colour.r, colour.g, colour.b);
        }
    }

    box(r0: number, r1: number, u0: number, u1: number, o0: number, o1: number, c: Color, front: Cell = 'white', side: Cell = 'white') {
        this.quad([[r0, u0, o1], [r1, u0, o1], [r1, u1, o1], [r0, u1, o1]], front === 'white' ? c : WHITE, front);
        this.quad([[r1, u0, o0], [r0, u0, o0], [r0, u1, o0], [r1, u1, o0]], side === 'white' ? c : WHITE, side);
        this.quad([[r1, u0, o1], [r1, u0, o0], [r1, u1, o0], [r1, u1, o1]], c);
        this.quad([[r0, u0, o0], [r0, u0, o1], [r0, u1, o1], [r0, u1, o0]], c);
        this.quad([[r0, u1, o1], [r1, u1, o1], [r1, u1, o0], [r0, u1, o0]], c);
        this.quad([[r0, u0, o0], [r1, u0, o0], [r1, u0, o1], [r0, u0, o1]], c);
    }

    geometry(): BufferGeometry {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
        g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
        g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
        g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
        return g;
    }
}

const WHITE = new Color('#ffffff'), WOOD = new Color('#7a5b3c'), STEEL = new Color('#59666d'), DARK = new Color('#22272a');
const VAN_WHITE = new Color('#eef1f2'), BLUE = new Color('#1f5f8b'), GLASS = new Color('#28343c'), COUNTER = new Color('#b9c2c6'), LIGHT = new Color('#fff3d6');

/** A pavement board: two leaning panels. */
function board(t: Things, text: BoardText) {
    for (const s of [1, -1]) {
        t.quad([[-0.3 * s, 0, 0.26 * s], [0.3 * s, 0, 0.26 * s], [0.3 * s, 1, 0.03 * s], [-0.3 * s, 1, 0.03 * s]], WOOD);
        t.quad([[-0.26 * s, 0.14, 0.24 * s], [0.26 * s, 0.14, 0.24 * s], [0.26 * s, 0.95, 0.055 * s], [-0.26 * s, 0.95, 0.055 * s]], WHITE, text);
    }
}

/** The fish van: its hatch side along r, facing `out`. */
function van(t: Things) {
    t.box(-2.6, 1.7, 0.45, 2.6, -1.05, 1.05, VAN_WHITE);
    t.box(1.7, 2.9, 0.45, 2.15, -1, 1, VAN_WHITE);
    t.box(2.15, 2.92, 1.35, 2.05, -1.01, 1.01, GLASS);
    t.box(-2.61, 1.71, 0.45, 0.75, -1.06, 1.06, BLUE);
    for (const w of [-1.7, 2.1]) t.box(w - 0.35, w + 0.35, 0.03, 0.7, -1.08, 1.08, DARK);
    t.quad([[-1.9, 1.15, 1.07], [1.0, 1.15, 1.07], [1.0, 2.2, 1.07], [-1.9, 2.2, 1.07]], LIGHT);      // the hatch, the light inside
    t.box(-2.0, 1.1, 1.05, 1.15, 1.0, 1.45, COUNTER);
    t.box(-2.0, 1.1, 2.25, 2.32, 1.0, 2.0, BLUE);                                                    // the flap, up
    t.quad([[-1.35, 1.2, 1.09], [-0.35, 1.2, 1.09], [-0.35, 2.15, 1.09], [-1.35, 2.15, 1.09]], WHITE, 'fish');
}

/** The library's book return: a steel box with a hatch. */
function bookReturn(t: Things) {
    t.box(-0.42, 0.42, 0, 1.35, -0.3, 0.3, STEEL);
    t.box(-0.3, 0.3, 1.02, 1.14, 0.3, 0.32, DARK);
    t.quad([[-0.36, 0.2, 0.31], [0.36, 0.2, 0.31], [0.36, 0.92, 0.31], [-0.36, 0.92, 0.31]], WHITE, 'books');
}

/** How far its lid is open (radians). */
const LIDS = { shut: 0, ajar: 0.17, open: 2 } as const;

/** A wheelie bin at the origin, facing +z, its hinge and its wheels behind. */
function binGeometry(open: number): BufferGeometry {
    const m = new MeshBuilder(), body = new Color('#3c4247'), lid = new Color('#2f6b45'), tyre = new Color('#1b1d1f');
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color, taper = 0, turn = 0) => {
        const s = Math.sin(turn), k = Math.cos(turn), by = ([x, y, z]: V3): V3 => (turn ? [x, 1 + (y - 1) * k + (z + 0.4) * s, -0.4 + (z + 0.4) * k - (y - 1) * s] : [x, y, z]);
        const t = taper, lo: V3[] = [[x0 + t, y0, z0], [x1 - t, y0, z0], [x1 - t, y0, z1 - t], [x0 + t, y0, z1 - t]].map((p) => by(p as V3)), hi: V3[] = [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].map((p) => by(p as V3)), way = (n: V3): V3 => [n[0], n[1] * k + n[2] * s, n[2] * k - n[1] * s];
        const out: V3[] = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.quad(lo[i], lo[j], hi[j], hi[i], c, way(out[i])); }
        m.quad(hi[0], hi[1], hi[2], hi[3], c, way([0, 1, 0]));
        if (turn) m.quad(lo[0], lo[1], lo[2], lo[3], c, way([0, -1, 0]));
    };
    // (it stands on its body's front edge and its wheels, a hair into the ground)
    box(-0.31, 0.31, -0.03, 1.0, -0.36, 0.36, body, 0.06);
    box(-0.33, 0.33, 1.0, 1.07, -0.4, 0.39, lid, 0, open);
    if (open) m.quad([-0.28, 1.002, -0.32], [0.28, 1.002, -0.32], [0.28, 1.002, 0.32], [-0.28, 1.002, 0.32], tyre, [0, 1, 0]);      // (what one sees down into)
    box(-0.3, 0.3, 0.93, 0.99, -0.44, -0.36, lid);                   // the handle
    for (const s of [-1, 1]) box(s * 0.3 - 0.03, s * 0.3 + 0.03, 0, 0.24, -0.42, -0.2, tyre);
    return m.geometry();
}

type Bin = Bins & { y: number | null; out: [boolean, boolean] | null };
const tipped = new Matrix4(), truck = newFrame();
const { tone, hiss } = synth({ tone: 0.003, hiss: 0.004 }, true);
/** A bin against the lift, `d` metres off. */
function knock(d: number) {
    const g = carry(d, 60);
    if (g > 0.02) { hiss(0.16, 0.16 * g, 420, 0.8); tone(95, 0.12, 0.14 * g, 'triangle', 0, 0.6); }
}
type Solid = { key: string; x: number; y: number; z: number; r: number; h: number };

export const Routine = component((ctx) => {
    if (PLACES_OFF) return () => null;
    const root = new Group();
    root.name = 'routine';
    const texture = picture();
    const mat = new MeshStandardMaterial({ map: texture, vertexColors: true, roughness: 0.75 });
    const things = new Mesh(new BufferGeometry(), mat);
    const binMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    const bins = new InstancedMesh(binGeometry(LIDS.shut), binMat, MAX_BINS);
    // those the refuse truck has emptied, and the one or two at its lift, their lids open: made when there are any (refuse/)
    let ajar: InstancedMesh | null = null, open: InstancedMesh | null = null;
    const show = (q: InstancedMesh, n: number) => { q.count = n; q.visible = n > 0; q.instanceMatrix.needsUpdate = true; };
    const another = (lid: keyof typeof LIDS, most: number) => { const q = new InstancedMesh(binGeometry(LIDS[lid]), binMat, most); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; root.add(q); return q; };
    for (const m of [things, bins]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; root.add(m); }

    let fronts: Front[] = [], fishVans: TownPlace[] = [], libraries: TownPlace[] = [];
    // Älmhult's places, and a town's when its tiles come (store.ts)
    const unPlaces = onPlaces((list) => {
        fronts = frontsOf(list);
        fishVans = list.filter(isFishVan);
        libraries = list.filter(isLibrary);
    });
    const byTile = new Map<string, { from: Bins[]; bins: Bin[] }>(), near: Front[] = [];
    const solids: Solid[] = [], binSolids: Solid[] = [], body = feed('routine');
    const m = new Matrix4();
    let clock = 0, built = '', binsBuilt = '', shut = 0, emptied = 0;
    /** the bins in their turn at the truck now, and which knock of it was last heard */
    const turning: { id: string; at: Stand; side: number; chance: number; heard: number }[] = [];

    /** The bins near the player: where each stands now. */
    function drawBins() {
        const px = me.position.x, pz = me.position.z;
        for (const [id, from] of tileBins) if (byTile.get(id)?.from !== from) byTile.set(id, { from, bins: from.map((b) => ({ ...b, y: null, out: null })) });
        let state = '';
        const list: Bin[] = [], tau = truckTime(renderTime() ?? serverNow());
        /** 1: its turn at the truck is now (or in a moment), 2: it is emptied */
        const turn = (b: Bin) => { const s = tau === null ? null : turnOf(b.id, tau); return s === null || s < -EVERY - 0.2 ? 0 : s < REFUSE_EACH ? 1 : 2; };
        for (const [id, { bins: here }] of byTile) {
            if (!tileBins.has(id)) { byTile.delete(id); continue; }
            for (const b of here) {
                const d = Math.hypot(b.road[0] - px, b.road[1] - pz);
                if (d > FAR) { b.out = null; continue; }
                if (!b.out || d > UNSEEN) b.out = [binOut(b, 0, environment.date, environment.hour), binOut(b, 1, environment.date, environment.hour)];
                list.push(b);
                state += `${b.id}${b.out[0] ? 1 : 0}${b.out[1] ? 1 : 0}${turn(b)}`;
            }
        }
        if (state === binsBuilt) return;
        binsBuilt = state;
        list.sort((a, b) => Math.hypot(a.road[0] - px, a.road[1] - pz) - Math.hypot(b.road[0] - px, b.road[1] - pz));
        shut = emptied = 0;
        const before = turning.splice(0);
        binSolids.length = routineProbe.out = 0;
        for (const b of list) for (const k of [0, 1] as const) {
            if (shut + emptied >= MAX_BINS) break;
            const out = b.out![k], [x, z] = out ? b.road : b.home, yaw = out ? b.yaw : b.homeYaw, side = (k ? 1 : -1) * APART;
            const bx = x + Math.cos(yaw) * side, bz = z - Math.sin(yaw) * side, y = heightAt(bx, bz);
            if (y === null) { binsBuilt = ''; continue; }            // its ground isn't there yet: look again
            const at: Stand = { x: bx, y: y + 0.02, z: bz, yaw: yaw + (out ? 0.12 * (b.early - 0.5) : 0) }, now = out ? turn(b) : 0;
            if (out) routineProbe.out++;
            if (now === 1) { turning.push(before.find((q) => q.id === b.id) ?? { id: b.id, at, side: hashString(b.id) % 2 ? 1 : -1, chance: b.early, heard: 0 }); continue; }     // (not solid meanwhile)
            if (now === 2) (ajar ??= another('ajar', MAX_BINS)).setMatrixAt(emptied++, m.makeRotationY(leftAs(at, b.early).yaw).setPosition(at.x, at.y, at.z));
            else bins.setMatrixAt(shut++, m.makeRotationY(at.yaw).setPosition(at.x, at.y, at.z));
            binSolids.push({ key: `${b.id}${k}`, x: bx, y, z: bz, r: 0.34, h: 1.07 });
        }
        routineProbe.bins = shut + emptied + turning.length; routineProbe.emptied = emptied;
        drawTurning();
    }

    /** The bins at the truck's lift, where they are in this picture. */
    function drawTurning() {
        let a = shut, b = emptied, c = 0;
        const t = renderTime() ?? serverNow(), tau = turning.length ? truckTime(t) : null;
        if (tau !== null && truckAt(t, truck)) for (const q of turning) {
            const s = turnOf(q.id, tau)!, p = binAt(s, q.at, truck, q.side, q.chance);
            m.makeRotationY(p.yaw);
            if (p.tip) m.multiply(tipped.makeTranslation(0, EDGE.y, EDGE.z)).multiply(tipped.makeRotationX(p.tip)).multiply(tipped.makeTranslation(0, -EDGE.y, -EDGE.z));
            m.elements[12]! += p.x; m.elements[13]! += p.y; m.elements[14]! += p.z;
            if (p.lid === 'shut') bins.setMatrixAt(a++, m);
            else if (p.lid === 'ajar') (ajar ??= another('ajar', MAX_BINS)).setMatrixAt(b++, m);
            else if (c < 4) (open ??= another('open', 4)).setMatrixAt(c++, m);
            while (q.heard < KNOCKS.length && s >= KNOCKS[q.heard]!) if (s < KNOCKS[q.heard++]! + 0.3) knock(Math.hypot(p.x - me.position.x, p.z - me.position.z));
        }
        show(bins, a);
        if (ajar) show(ajar, b);
        if (open) show(open, c);
    }

    /** The boards, the van and the book return near the player. */
    function drawThings() {
        const t = placeTime(), px = me.position.x, pz = me.position.z;
        const here = (p: TownPlace | undefined) => !!p && Math.hypot(p.x - px, p.z - pz) < FAR * 1.5 && heightAt(p.x, p.z) !== null;
        nearFronts(fronts, px, pz, FAR * 0.7, 24, near).sort((a, b) => (a.id < b.id ? -1 : 1));
        const boards: { p: Front; text: BoardText; x: number; y: number; z: number }[] = [];
        for (const p of near) {
            const text = boards.length < MAX_BOARDS ? boardOf(p, t) : null;
            if (!text) continue;
            const { nx, nz } = p.door, x = p.door.x + nx * 1.5 - nz * 1.6, z = p.door.z + nz * 1.5 + nx * 1.6, y = heightAt(x, z);
            if (y !== null) boards.push({ p, text, x, y, z });
        }
        const vans = fishVans.filter((p) => here(p) && isOpen(p, t)), libs = libraries.filter(here);
        const state = boards.map((b) => b.p.id + b.text).join() + vans.map((p) => p.id).join() + libs.map((p) => p.id).join();
        if (state === built) return;
        // riding through a town, the ground they would stand on may wait (physics/later.ts): until it comes, nothing
        // is put down (else they would be put down again and again, every round, for as long as it waits)
        if (boards.some((b) => solidLater.waitsAt(b.x, b.z, true)) || [...vans, ...libs].some((p) => solidLater.waitsAt(p.x, p.z, true))) return;
        built = state;
        const g = new Things();
        solids.length = 0;
        // on the pavement or the frontage's paving where they stand on it (world/ground/standOn.ts)
        let sure = true;
        const on = (x: number, z: number, terrain: number) => { const s = standOn(x, z); if (!s?.sure) sure = false; return s?.y ?? terrain; };
        for (const { p, text, x, y: ty, z } of boards) {
            const y = on(x, z, ty);
            g.place(x, y + 0.02, z, p.door.nx, p.door.nz);
            board(g, text);
            solids.push({ key: `board ${p.id}`, x, y, z, r: 0.28, h: 1 });
        }
        for (const p of vans) {
            const { x, z } = p, d = p.door ?? { nx: 0.681, nz: 0.732 }, y = on(x, z, heightAt(x, z)!);
            g.place(x, y, z, d.nx, d.nz);
            van(g);
            for (const r of [-1.7, -0.4, 0.9, 2]) solids.push({ key: `van ${p.id} ${r}`, x: x + d.nz * r, y, z: z - d.nx * r, r: 1.05, h: 2.4 });
        }
        for (const p of libs) {
            const d = p.door!, x = d.x + d.nx * 0.4 - d.nz * 1.8, z = d.z + d.nz * 0.4 + d.nx * 1.8, y = on(x, z, heightAt(x, z)!);
            g.place(x, y, z, d.nx, d.nz);
            bookReturn(g);
            solids.push({ key: `books ${p.id}`, x, y, z, r: 0.42, h: 1.35 });
        }
        things.geometry.dispose();
        things.geometry = g.geometry();
        things.visible = g.pos.length > 0;
        routineProbe.boards = boards.length;
        routineProbe.van = vans.length > 0;
        // (a tile's ground that wasn't solid yet: put them down again the next time)
        if (!sure) built = '';
    }

    useTimedFrame('butiker', (_, dt) => {
        clock += dt;
        if (clock > EVERY) { clock = 0; drawBins(); drawThings(); }
        else if (turning.length) drawTurning();
        body.n = 0; body.t = performance.now();
        for (const list of [solids, binSolids]) for (const s of list) {
            if (Math.abs(s.x - me.position.x) < FEED_RANGE / 2 && Math.abs(s.z - me.position.z) < FEED_RANGE / 2) feedPush(body, s.key, s.x, s.y, s.z, s.r, s.h);
        }
    });

    ctx.onUnmounted(() => {
        unPlaces();
        body.n = 0;
        things.geometry.dispose(); mat.dispose(); texture.dispose();
        for (const q of [bins, ajar, open]) { q?.geometry.dispose(); q?.dispose(); }
        binMat.dispose();
    });
    return () => <primitive object={root} />;
});
