// The skateparks in the world (park.ts, every tile's skate.ts): a concrete slab laid on the ground's
// slope with its edge banked down, quarterpipes with steel copings and decks, funboxes, kickers,
// rails and ledges, lamp posts that light it at night, and the rack with the boards to borrow. Made
// once a park's ground has loaded and the player is near, let go when far; all of it is solid (one
// trimesh a park) and its rails are known to the riding (parks.ts `built`). Also draws the boards
// nobody rides: in the racks and lying loose. Mounted inside <Physics>.
import { solidMesh } from '../physics/solidMesh.ts';
import { useTableRoom } from '../games/table/lazy.ts';
import { isOpen } from '../hud/panels.ts';
import { SCHOOL } from './circuit.ts';
import { boardUi } from './ui.ts';
import { component } from 'sigx';
import { Color, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Points, Quaternion, Vector3 } from 'three';
import { MeshBuilder, standingBox, type V3 } from '@elmhood/town-kit';
import { useRapier } from '@sigx/three-rapier';
import { timed, useTimedFrame } from '../meter/timing.ts';
import { addLamps, lampHalos, removeLamps, type Lamp } from '../sky/lamps.ts';
import { addFloor, heightAt, removeFloor } from '../world/terrain.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { inSlots } from '../world/slots.ts';
import { me } from '../state.ts';
import { away, bikes } from '../bikes/store.ts';
import { stance, type Under } from '../bikes/pose.ts';
import { underOnPath } from '../bikes/wheelGround.ts';
import { ahead, edgeRails, parkRails, quarterDepth, quarterHeight, quarterWorld, right, type Park } from './park.ts';
import { PARKS, PLACES, boardKindOf, built, isBoardId, making, parkAt } from './parks.ts';
import { nearBoards, designOf, HALF } from './model.ts';

/** How steeply a board leans on the rack (rad up from flat). */
const LEAN = 1.3;
import { skateSounds } from './sound.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';

const NEAR = 300, DROP = 400;
/** Boards are drawn within SEEN of the player (m), and built from AHEAD on, one a step: a rack's nine together hold a frame up for a tenth of a second. */
const SEEN = 54, AHEAD = 110;
const DIRT = new Color('#7a5b3c'), CONCRETE = new Color('#9d9c97'), RAMP = new Color('#b5b3ad'), SIDE = new Color('#455954'), BANK_C = new Color('#6c7344');
const COPING = new Color('#c9ced3'), RAIL_C = new Color('#e7b52c'), LEDGE = new Color('#8f8e89'), POST_C = new Color('#4a4f57');
const HEAD = new Color('#2b2b30'), LIGHT = new Color('#fff4d6'), STRIPE = new Color('#d9472b'), RACK_C = new Color('#2E6FB0');
const UP: V3 = [0, 1, 0];

/** A bar from a to b, `r` thick. */
function bar(m: MeshBuilder, a: V3, b: V3, r: number, c: Color) {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1e-6, ux = dx / l, uz = dz / l;
    const P = (t: number, s: number, h: number): V3 => [a[0] + dx * t - uz * s, a[1] + (b[1] - a[1]) * t + h, a[2] + dz * t + ux * s];
    m.quad(P(0, -r, r), P(0, r, r), P(1, r, r), P(1, -r, r), c, UP);
    m.quad(P(0, -r, -r), P(1, -r, -r), P(1, -r, r), P(0, -r, r), c, [uz, 0, -ux]);
    m.quad(P(1, r, -r), P(0, r, -r), P(0, r, r), P(1, r, r), c, [-uz, 0, ux]);
    m.quad(P(0, r, -r), P(0, -r, -r), P(1, -r, -r), P(1, r, -r), c, [0, -1, 0]);
}

/** The slab's plane: the ground's slope under it, lifted clear of every bump. Null: no ground yet. */
export function slabPlane(ring: readonly [number, number][], ground: (x: number, z: number) => number | null): ((x: number, z: number) => number) | null {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const pts: [number, number, number][] = [];
    for (let x = x0; x <= x1 + 1e-6; x += 1) for (let z = z0; z <= z1 + 1e-6; z += 1) {
        const g = ground(x, z);
        if (g == null) return null;
        pts.push([x, z, g]);
    }
    // least squares: y = a + b (x - cx) + c (z - cz)
    const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cz = pts.reduce((s, p) => s + p[1], 0) / n, cy = pts.reduce((s, p) => s + p[2], 0) / n;
    let sxx = 0, szz = 0, sxz = 0, sxy = 0, szy = 0;
    for (const [x, z, y] of pts) { const dx = x - cx, dz = z - cz, dy = y - cy; sxx += dx * dx; szz += dz * dz; sxz += dx * dz; sxy += dx * dy; szy += dz * dy; }
    const det = sxx * szz - sxz * sxz || 1;
    const b = (sxy * szz - szy * sxz) / det, c = (szy * sxx - sxy * sxz) / det;
    let lift = 0.1;
    for (const [x, z, y] of pts) lift = Math.max(lift, y - (cy + b * (x - cx) + c * (z - cz)) + 0.08);
    return (x, z) => cy + lift + b * (x - cx) + c * (z - cz);
}

/** What the rack and its boards stand on: the slab where it is laid, which lies over the ground, else the ground. */
export const underRack = (p: Park, plane: (x: number, z: number) => number, ground: (x: number, z: number) => number | null) => (x: number, z: number): number => (inRing(p.slab, x, z) ? plane(x, z) : ground(x, z) ?? plane(x, z));

/** Everything of a park, solid; null while its ground isn't loaded. */
type Finish = typeof import('./shaping.ts');
function build(p: Park, finish?: Finish): { m: MeshBuilder; lamps: Lamp[]; plane: (x: number, z: number) => number } | null {
    const plane = slabPlane(p.slab, heightAt);
    if (!plane) return null;
    const m = new MeshBuilder();
    const ring = p.slab, n = ring.length;
    let cx = 0, cz = 0;
    for (const [x, z] of ring) { cx += x / n; cz += z / n; }
    // the slab, a fan from its middle, and its edge banked down to the ground
    for (let i = 0; i < n; i++) {
        const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % n];
        m.tri([cx, plane(cx, cz), cz], [ax, plane(ax, az), az], [bx, plane(bx, bz), bz], p.surface === 'dirt' ? DIRT : CONCRETE, UP);
        const l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l;
        const out = ((ax + bx) / 2 - cx) * nx + ((az + bz) / 2 - cz) * nz > 0 ? 1 : -1;
        const foot = (x: number, z: number) => {
            const y = plane(x, z), g = heightAt(x + nx * out * 0.6, z + nz * out * 0.6) ?? y - 0.3;
            const d = Math.max(0.4, (y - g) * 2);
            const gx = x + nx * out * d, gz = z + nz * out * d;
            return [gx, (heightAt(gx, gz) ?? g) - 0.1, gz] as V3;
        };
        const fa = foot(ax, az), fb = foot(bx, bz);
        m.quad([ax, plane(ax, az), az], [bx, plane(bx, bz), bz], fb, fa, BANK_C, [nx * out, 1, nz * out]);
    }
    finish?.banks(m, plane, RAMP);
    // the quarterpipes: the curve in strips, its sides, the deck, the coping
    for (const q of p.quarters) {
        const y0 = plane(q.x, q.z), d = quarterDepth(q), deck = q.deck ?? 1.2, f = ahead(q.yaw), r = right(q.yaw);
        const W = (u: number, v: number, y: number): V3 => { const w = quarterWorld(q, u, v); return [w.x, y0 + y, w.z]; };
        const N = 14, hw = q.w / 2;
        for (let i = 0; i < N; i++) {
            const u0 = (d * i) / N, u1 = (d * (i + 1)) / N, h0 = quarterHeight(q, u0), h1 = quarterHeight(q, u1);
            m.quad(W(u0, -hw, h0), W(u0, hw, h0), W(u1, hw, h1), W(u1, -hw, h1), !finish && i % 4 === 3 ? SIDE : RAMP, [f.x, 1, f.z]);
            for (const s of [-1, 1]) m.quad(W(u0, s * hw, -0.3), W(u1, s * hw, -0.3), W(u1, s * hw, h1), W(u0, s * hw, h0), SIDE, [r.x * s, 0, r.z * s]);
        }
        // the deck behind the coping, its sides and back down to the slab
        m.quad(W(d, -hw, q.h), W(d, hw, q.h), W(d + deck, hw, q.h), W(d + deck, -hw, q.h), CONCRETE, UP);
        for (const s of [-1, 1]) m.quad(W(d, s * hw, -0.3), W(d + deck, s * hw, -0.3), W(d + deck, s * hw, q.h), W(d, s * hw, q.h), SIDE, [r.x * s, 0, r.z * s]);
        m.quad(W(d + deck, -hw, -0.3), W(d + deck, hw, -0.3), W(d + deck, hw, q.h), W(d + deck, -hw, q.h), SIDE, [-f.x, 0, -f.z]);
        if (finish) finish.coping(m, W(d, -hw, q.h), W(d, hw, q.h), .056);
        else bar(m, W(d, -hw, q.h - 0.03), W(d, hw, q.h - 0.03), 0.035, COPING);
        // steps up to the deck at its right side, for those carrying a board up to drop in
        const steps = Math.ceil(q.h / 0.3), rise = q.h / steps;
        for (let k = 0; k < steps; k++) {
            const u0 = d + deck - (k + 1) * 0.32, top = q.h - k * rise;
            const c0 = W(u0 + 0.16, hw + 0.4, 0);
            standingBox(m, c0[0], c0[2], y0 - 0.3, y0 + top, 0.4, 0.16, r.x, r.z, SIDE);
        }
        // a painted stripe along its foot
        if (!finish) m.quad(W(0.02, -hw, 0.004), W(0.02, hw, 0.004), W(0.12, hw, quarterHeight(q, 0.12) + 0.004), W(0.12, -hw, quarterHeight(q, 0.12) + 0.004), STRIPE, [f.x, 1, f.z]);
    }
    // the funboxes: a flat top, banked on every side
    for (const fb of p.funboxes) {
        const y0 = plane(fb.x, fb.z), fw = ahead(fb.yaw), rt = right(fb.yaw);
        const P = (s: number, t: number, y: number): V3 => [fb.x + rt.x * s + fw.x * t, y, fb.z + rt.z * s + fw.z * t];
        const a = fb.w / 2, b = fb.d / 2, A = a + fb.bank, B = b + fb.bank, top = y0 + fb.h, low = (s: number, t: number) => plane(fb.x + rt.x * s + fw.x * t, fb.z + rt.z * s + fw.z * t) - 0.02;
        m.quad(P(-a, -b, top), P(a, -b, top), P(a, b, top), P(-a, b, top), RAMP, UP);
        const corners: [number, number, number, number][] = [[-a, -b, -A, -B], [a, -b, A, -B], [a, b, A, B], [-a, b, -A, B]];
        for (let i = 0; i < 4; i++) {
            const [s0, t0, S0, T0] = corners[i], [s1, t1, S1, T1] = corners[(i + 1) % 4];
            // each bank meets its neighbours at the corners (a frustum)
            const mx = (s0 + s1) / 2, mt = (t0 + t1) / 2;
            m.quad(P(s0, t0, top), P(s1, t1, top), P(S1, T1, low(S1, T1)), P(S0, T0, low(S0, T0)), i % 2 ? RAMP : CONCRETE, [rt.x * mx + fw.x * mt, 1, rt.z * mx + fw.z * mt]);
        }
        // its top's edges in steel
        for (const s of [-1, 1]) bar(m, P(s * a, -b, top - 0.02), P(s * a, b, top - 0.02), 0.025, COPING);
    }
    // the kickers: a wedge rising to its lip
    for (const k of p.kickers) {
        const fw = ahead(k.yaw), rt = right(k.yaw), y0 = plane(k.x, k.z), hw = k.w / 2, hl = k.len / 2;
        const P = (s: number, t: number, y: number): V3 => [k.x + rt.x * s + fw.x * t, y0 + y, k.z + rt.z * s + fw.z * t];
        m.quad(P(-hw, -hl, -0.02), P(hw, -hl, -0.02), P(hw, hl, k.h), P(-hw, hl, k.h), RAMP, [fw.x * -0.3, 1, fw.z * -0.3]);
        m.quad(P(-hw, hl, -0.3), P(hw, hl, -0.3), P(hw, hl, k.h), P(-hw, hl, k.h), SIDE, [fw.x, 0, fw.z]);
        for (const s of [-1, 1]) m.tri(P(s * hw, -hl, -0.02), P(s * hw, hl, -0.3), P(s * hw, hl, k.h), SIDE, [rt.x * s, 0, rt.z * s]);
        bar(m, P(-hw, hl, k.h - 0.02), P(hw, hl, k.h - 0.02), 0.02, COPING);
    }
    // rails on two posts, ledges as concrete blocks with a steel edge
    for (const r of p.rails) {
        const ya = plane(r.a[0], r.a[1]), yb = plane(r.b[0], r.b[1]);
        const a: V3 = [r.a[0], ya + r.a[2], r.a[1]], b: V3 = [r.b[0], yb + r.b[2], r.b[1]];
        if (r.kind === 'rail') {
            if (finish) finish.coping(m, [a[0], a[1] - .033, a[2]], [b[0], b[1] - .033, b[2]], .038);
            else bar(m, [a[0], a[1] - 0.025, a[2]], [b[0], b[1] - 0.025, b[2]], 0.025, RAIL_C);
            const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
            for (const t of finish && l > 6 ? [.4 / l, .33, .67, 1 - .4 / l] : [.4 / l, 1 - .4 / l]) {
                const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t;
                standingBox(m, x, z, plane(x, z) - 0.05, y - .045, .033, .033, 1, 0, RAIL_C);
                if (finish) standingBox(m, x, z, plane(x, z) - .01, plane(x, z) + .022, .106, .106, 1, 0, POST_C);
            }
        } else {
            const cx2 = (a[0] + b[0]) / 2, cz2 = (a[2] + b[2]) / 2, l = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / l, uz = (b[2] - a[2]) / l;
            standingBox(m, cx2, cz2, plane(cx2, cz2) - 0.05, (a[1] + b[1]) / 2, l / 2, 0.25, ux, uz, LEDGE);
            for (const s of [-1, 1]) bar(m, [a[0] - uz * s * 0.25, a[1] - 0.02, a[2] + ux * s * 0.25], [b[0] - uz * s * 0.25, b[1] - 0.02, b[2] + ux * s * 0.25], 0.02, COPING);
        }
    }
    // the rack: two posts and a bar the boards lean on
    {
        const rk = p.rack, rt = right(rk.yaw), fw = ahead(rk.yaw), L = 2.35, floor = underRack(p, plane, heightAt);
        // each post on what is drawn under it (the slab, or the ground), and the bars from one to the other: it leans as the slope does
        const post = (s: number): [number, number, number] => { const x = rk.x + rt.x * s * L - fw.x * 0.12, z = rk.z + rt.z * s * L - fw.z * 0.12; return [x, floor(x, z), z]; };
        const [a, b] = [post(-1), post(1)];
        for (const [x, y, z] of [a, b]) standingBox(m, x, z, y - 0.3, y + 0.75, 0.03, 0.03, rt.x, rt.z, RACK_C);
        for (const [up, r] of [[0.7, 0.025], [0.08, 0.02]] as const) bar(m, [a[0], a[1] + up, a[2]], [b[0], b[1] + up, b[2]], r, RACK_C);
    }
    // lamp posts, their heads over the slab
    const lamps: Lamp[] = [];
    for (const [x, z] of p.lamps) {
        const g = heightAt(x, z) ?? plane(x, z), dx = cx - x, dz = cz - z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
        const hx = x + ux * 1.1, hz = z + uz * 1.1, top = g + 6.5;
        standingBox(m, x, z, g - 0.3, top, 0.08, 0.08, ux, uz, POST_C);
        standingBox(m, (x + hx) / 2, (z + hz) / 2, top - 0.1, top - 0.03, 0.55, 0.04, ux, uz, POST_C);
        standingBox(m, hx, hz, top - 0.25, top - 0.06, 0.22, 0.14, ux, uz, HEAD);
        standingBox(m, hx, hz, top - 0.28, top - 0.25, 0.19, 0.11, ux, uz, LIGHT);
        lamps.push({ x: hx, y: top - 0.3, z: hz, r: 24, k: 0.85 });
    }
    return { m, lamps, plane };
}

/** What a rack's boards stand on: the park's slab, which lies over the ground, or the ground. */
const floorAt: Under = (x, _y, z) => parkAt(x, z)?.y ?? heightAt(x, z);

type Made = { park: Park; group: Group; collider: number; cancel?: () => void };

export const Skateparks = component((ctx) => {
    const root = new Group();
    root.name = 'skateparks';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
    const rapier = useRapier();
    const made = new Map<string, Made>();
    let finish: Finish | undefined, waiting = false;

    let targets: ReturnType<Finish['cones']> | undefined, shown = -1;
    const drop = (d: Made) => {
        if (d.park.id === SCHOOL) { targets?.mesh.dispose(); targets = undefined; shown = -1; }
        dropCollider(rapier.world, d.collider);
        d.cancel?.();
        d.group.traverse(o => {
            if (o instanceof Mesh || o instanceof Points) o.geometry.dispose();
            if (o instanceof Mesh && o.material instanceof MeshStandardMaterial && o.material !== mat) {
                const image = o.material.map?.image;
                if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) image.close();
                o.material.map?.dispose();
                o.material.dispose();
            }
        });
        d.group.removeFromParent();
        removeLamps(`skate-${d.park.id}`);
        removeFloor(`skate-${d.park.id}`);
        built.delete(d.park.id);
        made.delete(d.park.id);
    };

    // One instance batch per visible model, sharing the actual finish with the rider.
    const BOARDS_MAX = 60;
    const meshes = new Map<string, InstancedMesh>();
    const asked = new Set<string>();
    let warming = false, gone = false;
    /** A board's batch; `ahead`: it isn't in sight yet, so its model is built in a step of its own and this gives nothing. */
    const batch = (id: number, ahead = false) => {
        const kind = boardKindOf(id), design = designOf(id), key = kind + design;
        const batchMesh = meshes.get(key);
        if (batchMesh) return batchMesh;
        const module = nearBoards();
        if (!module) return;
        if (!warming) { warming = true; void import('./showroom.ts').catch(() => { warming = false; }); }
        if (ahead) {
            if (asked.has(key) || module.boardMade(kind, design)) return;
            asked.add(key);
            const step = (f: () => void) => () => { if (!gone) timed('skatepark', f); };
            inSlots([step(() => { module.deckMaterial(); }), step(() => { module.boardOf(kind, design); })])
                .catch((e) => { console.warn(e); }).finally(() => { asked.delete(key); });
            return;
        }
        const model = module.boardOf(kind, design);
        const im = new InstancedMesh(model.parked, model.material, BOARDS_MAX);
        im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.name = `boards-${kind}`;
        meshes.set(key, im); root.add(im);
        return im;
    };
    const mx = new Matrix4(), q = new Quaternion(), e = new Euler(), pv = new Vector3(), one = new Vector3(1, 1, 1), fit = { y: 0, pitch: 0 };
    const put = (id: number, x: number, y: number, z: number, yaw: number, pitch: number, roll: number) => {
        const im = batch(id);
        if (!im || im.count >= BOARDS_MAX) return;
        im.setMatrixAt(im.count, mx.compose(pv.set(x, y, z), q.setFromEuler(e.set(pitch, yaw, roll, 'YXZ')), one));
        im.count++;
    };
    const drawBoards = () => {
        for (const im of meshes.values()) im.count = 0;
        const px = me.position.x, pz = me.position.z;
        // in the racks: at home, or in another place
        const inPlace = new Map<number, number>();
        for (const b of away.values()) if (!b.rider && b.slot && isBoardId(b.slot) && isBoardId(b.id)) inPlace.set(b.slot, b.id);
        for (const [id, pl] of PLACES) {
            const far = Math.hypot(pl.x - px, pl.z - pz);
            if (far > AHEAD) continue;
            const board = inPlace.get(id) ?? (away.has(id) ? 0 : id);
            if (!board) continue;
            if (far > SEEN) { batch(board, true); continue; }
            const g = floorAt(pl.x, 0, pl.z);
            if (g == null) continue;
            const kind = boardKindOf(board);
            // a scooter stands on its wheels; a BMX on its wheels, its front in the rack; a board on its tail, leaning on the rack's bar
            if (kind === 'kick') put(board, pl.x, g, pl.z, pl.yaw + Math.PI, 0, 0.12);
            else if (kind === 'bmx') {
                const x = pl.x - Math.sin(pl.yaw) * 0.45, z = pl.z - Math.cos(pl.yaw) * 0.45;
                stance(floorAt, x, g, z, pl.yaw + Math.PI, fit);
                put(board, x, fit.y, z, pl.yaw + Math.PI, fit.pitch, 0);
            }
            // (its middle half its length up; its nose to the bar, its tail out from the rack)
            else put(board, pl.x, g + HALF[kind] * Math.sin(LEAN) + 0.03, pl.z, pl.yaw + Math.PI, LEAN, 0);
        }
        // loose, on their wheels where they were left
        for (const b of away.values()) {
            if (b.rider || b.slot || !isBoardId(b.id) || Math.hypot(b.x - px, b.z - pz) > SEEN) continue;
            stance(underOnPath, b.x, b.y, b.z, b.yaw, fit);
            put(b.id, b.x, fit.y, b.z, b.yaw, fit.pitch, 0);
        }
        for (const im of meshes.values()) { im.instanceMatrix.needsUpdate = true; im.visible = im.count > 0; }
    };

    const showroom = useTableRoom(() => import('./showroom.ts'), console.warn);
    let lookIn = 0, drawn = -1, since = 0;
    useTimedFrame('skatepark', (_s, dt) => {
        showroom(isOpen('board') ? true : null)?.update(boardUi.selected, boardUi.design, dt);
        skateSounds(dt);
        if (boardUi.timed && !targets && finish) {
            const site = built.get(SCHOOL);
            if (site) {
                targets = finish.cones(site.park, (x, z) => site.slab(x, z)!);
                made.get(SCHOOL)!.group.add(targets.mesh);
            }
        }
        if (targets && shown !== (boardUi.timed ? boardUi.marks : -1)) {
            shown = boardUi.timed ? boardUi.marks : -1;
            targets.update(shown);
        }
        since += dt;
        if (drawn !== bikes.version || since > 1) { drawn = bikes.version; since = 0; drawBoards(); }
        lookIn -= dt;
        if (lookIn > 0) return;
        lookIn = 0.5;
        const px = me.position.x, pz = me.position.z, R = rapier.rapier, world = rapier.world;
        for (const p of PARKS) {
            const [x0, z0] = p.slab[0], d = Math.hypot(x0 - px, z0 - pz), have = made.get(p.id);
            if (have) { if (d > DROP) drop(have); continue; }
            if (d > NEAR || !R || !world) continue;
            const t0 = performance.now();
            const school = p.id === SCHOOL;
            if (school && !finish) {
                if (!waiting) {
                    waiting = true;
                    void import('./shaping.ts').then(f => { finish = f; lookIn = 0; }).catch(e => { waiting = false; console.warn(e); });
                }
                continue;
            }
            const b = build(p, school ? finish : undefined);
            if (!b) continue;
            const tm = b.m.trimesh();
            const collider = solidMesh(world, R, tm);
            const geometry = b.m.geometry();
            const mesh = new Mesh(geometry, mat);
            const art = school ? finish : undefined;
            const cancel = art?.surfaceFor(p, canvas => {
                mesh.material = art.poured(geometry, p, [CONCRETE, RAMP, LEDGE, SIDE], canvas);
            });
            mesh.receiveShadow = mesh.castShadow = true;
            const group = new Group();
            group.add(mesh);
            if (school) group.add(lampHalos(b.lamps));
            root.add(group);
            addLamps(`skate-${p.id}`, b.lamps);
            const slab = (x: number, z: number) => (inRing(p.slab, x, z) ? b.plane(x, z) : null);
            addFloor(`skate-${p.id}`, slab);
            built.set(p.id, {
                park: p, slab,
                quarters: p.quarters.map((q) => ({ q, floor: b.plane(q.x, q.z) })),
                rails: [...parkRails(p, 0).map((g) => ({ ...g, ay: g.ay + b.plane(g.ax, g.az), by: g.by + b.plane(g.bx, g.bz) })), ...edgeRails(p, 0).map((g) => ({ ...g, ay: g.ay + edgeFloor(p, b.plane, g.ax, g.az), by: g.by + edgeFloor(p, b.plane, g.bx, g.bz) }))],
            });
            made.set(p.id, { park: p, group, collider, cancel });
            making.ms = performance.now() - t0;
            making.version++;
        }
    });

    ctx.onUnmounted(() => {
        gone = true;
        showroom(null);
        for (const d of [...made.values()]) drop(d);
        for (const im of meshes.values()) im.dispose();
        mat.dispose();
    });
    return () => <primitive object={root} />;
});

/** The floor a piece's edge rail stands on: the piece's own (each piece is level from its middle). */
function edgeFloor(p: Park, plane: (x: number, z: number) => number, x: number, z: number): number {
    let best = Infinity, y = plane(x, z);
    for (const s of [...p.quarters, ...p.funboxes]) {
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < best) { best = d; y = plane(s.x, s.z); }
    }
    return y;
}
