// What stands on the beach round the man who plays (lido.ts has where): the bodega under its thatch of palm leaves, its stools, the
// loungers and their parasols, the synth. Painted wood and glass, leaves, and the two signs.
import { BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, Vector3 } from 'three';
import { placeChance } from '@elmhood/town-kit';
import type { Trimesh } from '../physics/solidMesh.ts';
import { joined, painted, placed, rod } from '../world/painted.ts';
import { BODEGA, fromHut, LOUNGERS, LOUNGER_H, PARASOLS, PLAYER, STOOLS, STOOL_H } from './lido.ts';
import { MID } from './place.ts';

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const CANE = ['#cfa866', '#c39a58', '#d8b676'], PLANK = '#a8763f', DARK = '#6d4a2a', STRAW = ['#c8a35c', '#b48f4c', '#d3b36e', '#a4894a', '#9c944f'].map((c) => new Color(c)), GREEN = ['#4f8a3c', '#5f9a45', '#437a37'].map((c) => new Color(c));
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, turn: [number, number, number] = [0, 0, 0]) => painted(placed(new BoxGeometry(w, h, d), [x, y, z], [1, 1, 1], turn), c);
const can = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: string, n = 10) => painted(new CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z), c);
const cane = (a: Vector3, b: Vector3, r: number, c: string) => painted(rod(a, b, r, 6), c);

/** Leaves: triangles of their own colour, seen from both sides. */
class Leaves {
    private readonly pos: number[] = [];
    private readonly col: number[] = [];
    private n = 0;
    private tri(c: Color, ...v: Vector3[]) { for (const p of v) { this.pos.push(p.x, p.y, p.z); this.col.push(c.r, c.g, c.b); } }
    chance(k: number) { return placeChance(this.n, k, 31); }
    /** One dry leaf of the thatch: from `p` down along `d`, `side` across it, `up` off the roof. */
    blade(p: Vector3, d: Vector3, side: Vector3, up: Vector3, w: number, l: number, hang: number) {
        this.n++;
        const c = STRAW[Math.floor(this.chance(1) * STRAW.length)]!.clone().multiplyScalar(0.82 + 0.3 * this.chance(2)), lean = (this.chance(3) - 0.5) * 0.35;
        const at = (a: number, s: number, h: number) => p.clone().addScaledVector(d, a * l).addScaledVector(side, s * w + lean * a * l).addScaledVector(up, h);
        const a = at(0, -0.3, 0.02), b = at(0, 0.3, 0.02), e = at(0.6, 0.5, 0.07 + 0.05 * this.chance(4)), f = at(0.6, -0.5, 0.07), tip = at(1, 0, 0.04).add(V(0, -hang * this.chance(5), 0));
        this.tri(c, a, b, e); this.tri(c, a, e, f); this.tri(c.clone().multiplyScalar(0.88), f, e, tip);
    }
    /** A whole palm leaf, green: its rib from `p` out along `out` (level, 1 long) and `l` m long, up and over; leaflets on both sides. */
    frond(p: Vector3, out: Vector3, l: number, lift: number) {
        this.n++;
        const c = GREEN[Math.floor(this.chance(1) * GREEN.length)]!, side = V(-out.z, 0, out.x), N = 15;
        const rib = (t: number) => p.clone().addScaledVector(out, l * t * (1 - 0.12 * t)).add(V(0, l * (lift * t - (lift + 0.42) * t * t), 0));
        for (let i = 1; i <= N; i++) {
            const t = i / N, a = rib(t), b = rib(Math.min(1.02, t + 0.055)), len = l * 0.34 * Math.sin(Math.PI * (0.12 + 0.8 * t)) + 0.05;
            for (const s of [-1, 1]) this.tri(c.clone().multiplyScalar(0.85 + 0.3 * placeChance(this.n, i, s + 5)), a, b, a.clone().lerp(b, 0.5).addScaledVector(side, s * len).addScaledVector(out, len * 0.55).add(V(0, -len * 0.38, 0)));
            const q = rib(t - 1 / N);
            this.tri(c, q, a, q.clone().addScaledVector(side, 0.02));
        }
    }
    /** Rows of leaves on a roof's side: along its foot `a`..`b`, up to its top `c`..`d` (a point, for a parasol). */
    thatch(a: Vector3, b: Vector3, c: Vector3, d: Vector3, rows: number, w: number) {
        const down = a.clone().add(b).sub(c).sub(d).multiplyScalar(0.5), high = down.length(), side = b.clone().sub(a).normalize(), up = side.clone().cross(down).normalize();
        if (up.y < 0) up.negate();
        down.normalize();
        for (let r = 0; r < rows; r++) {
            const f = (r + 0.72) / rows, l = a.clone().lerp(c, f), m = b.clone().lerp(d, f), n = Math.max(2, Math.round(l.distanceTo(m) / w));
            for (let i = 0; i <= n; i++) this.blade(l.clone().lerp(m, Math.min(1, Math.max(0, (i + 0.6 * (this.chance(7) - 0.5)) / n))), down, side, up.clone().multiplyScalar(1 + 0.4 * (rows - r) / rows), w * 1.7, (high / rows) * 1.75, r === 0 ? 0.22 : 0.06);
        }
    }
    geometry(): BufferGeometry {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
        g.computeVertexNormals();
        return g;
    }
}

/** The hut in its own frame, its floor's top at y 0. */
function hut(leaves: Leaves): { wood: BufferGeometry[]; solid: BufferGeometry[] } {
    const { w, d } = BODEGA, wood: BufferGeometry[] = [], solid: BufferGeometry[] = [], EAVE = 2.6, TOP = 3.9, OUT = 0.65;
    const wall = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => solid.push(new BoxGeometry(sx, sy, sz).translate(x, y, z));
    for (let i = 0; i < 9; i++) wood.push(box(w * 2 + 0.2, 0.08, (2 * d + 0.2) / 9 - 0.015, 0, -0.04, -d + (i + 0.2) * (2 * d + 0.2) / 9, i % 2 ? PLANK : '#9c6c38'));
    wood.push(box(w * 2 + 0.1, 0.6, d * 2 + 0.1, 0, -0.39, 0, DARK)); wall(w * 2 + 0.2, 0.7, d * 2 + 0.2, 0, -0.35, 0);
    for (const x of [-w, w]) for (const z of [-d, d]) { wood.push(cane(V(x, -0.3, z), V(x, EAVE + 0.1, z), 0.065, DARK)); wall(0.14, 2.9, 0.14, x, 1.2, z); }
    // the counter: canes side by side and a plank over them
    for (let i = 0, n = 40; i <= n; i++) wood.push(cane(V(-w + 0.08 + (i / n) * (2 * w - 0.16), 0, d), V(-w + 0.08 + (i / n) * (2 * w - 0.16), 0.98, d), 0.05, CANE[i % 3]!));
    for (const y of [0.25, 0.75]) wood.push(cane(V(-w, y, d + 0.05), V(w, y, d + 0.05), 0.025, DARK));
    wood.push(box(2 * w + 0.35, 0.07, 0.62, 0, 1.03, d + 0.02, PLANK)); wall(2 * w + 0.3, 1.1, 0.5, 0, 0.53, d);
    // half walls at the sides, a whole one behind, of canes laid down
    for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) wood.push(cane(V(s * w, 0.06 + i * 0.1, -d), V(s * w, 0.06 + i * 0.1, d), 0.05, CANE[(i + 1) % 3]!)); wall(0.12, 1.05, 2 * d, s * w, 0.52, 0); }
    for (let i = 0; i < 22; i++) wood.push(cane(V(-w, 0.06 + i * 0.105, -d), V(w, 0.06 + i * 0.105, -d), 0.053, CANE[(i * 2) % 3]!));
    wall(2 * w, 2.4, 0.12, 0, 1.2, -d);
    // two shelves of bottles
    const GLASS = ['#2f6b46', '#7d2430', '#c98a2b', '#3d7f8c', '#e6dcc0', '#94531f'];
    for (const [k, y] of [1.15, 1.62].entries()) {
        wood.push(box(2 * w - 0.5, 0.045, 0.24, 0, y, -d + 0.18, PLANK));
        for (let i = 0; i < 15; i++) { const x = -w + 0.42 + i * 0.252, c = GLASS[Math.floor(placeChance(i, k, 41) * GLASS.length)]!, h = 0.17 + 0.07 * placeChance(i, k, 42); wood.push(can(0.042, 0.042, h, x, y + 0.022, -d + 0.18, c, 7), can(0.036, 0.014, 0.06, x, y + 0.022 + h, -d + 0.18, c, 7), can(0.015, 0.015, 0.06, x, y + 0.08 + h, -d + 0.18, c, 6)); }
    }
    // on the counter: oranges in a bowl, a melon, a jug, glasses
    const T = 1.065, fruit = (x: number, y: number, z: number, r: number, c: string) => wood.push(painted(new SphereGeometry(r, 9, 7).translate(x, y, z), c));
    wood.push(can(0.09, 0.2, 0.1, -1.5, T, d, '#3d7f8c', 14));
    for (const [x, y, z] of [[-1.58, 0.13, -0.03], [-1.44, 0.13, 0.05], [-1.47, 0.13, -0.09], [-1.55, 0.13, 0.09], [-1.5, 0.21, 0]] as const) fruit(x, T + y, d + z, 0.062, '#f0912c');
    fruit(-0.95, T + 0.13, d - 0.05, 0.14, '#3f7d3a'); wood.push(can(0.13, 0.13, 0.02, -0.55, T, d + 0.02, '#d8423e', 12), can(0.145, 0.145, 0.014, -0.55, T, d + 0.02, '#3f7d3a', 12));
    wood.push(can(0.07, 0.085, 0.25, 1.15, T, d - 0.02, '#c9503a', 12));
    for (let i = 0; i < 5; i++) wood.push(can(0.03, 0.04, 0.12, 1.45 + 0.12 * (i % 3), T, d - 0.1 + 0.13 * Math.floor(i / 3), '#dff1f2', 8));
    // the roof: rafters, a dark inside, thatch over it, green leaves at the corners and the ridge
    const e = [V(-w - OUT, EAVE - 0.2, d + OUT), V(w + OUT, EAVE - 0.2, d + OUT), V(w + OUT, EAVE - 0.2, -d - OUT), V(-w - OUT, EAVE - 0.2, -d - OUT)] as const, r0 = V(-w + 0.75, TOP, 0), r1 = V(w - 0.75, TOP, 0);
    for (const [a, b] of [[e[0], r0], [e[3], r0], [e[1], r1], [e[2], r1], [r0, r1]] as const) wood.push(cane(a, b, 0.05, DARK));
    for (const z of [-d, d]) wood.push(cane(V(-w - 0.3, EAVE + 0.04, z), V(w + 0.3, EAVE + 0.04, z), 0.05, DARK));
    const inside = new BufferGeometry(), q = (a: Vector3, b: Vector3, c: Vector3) => [a, b, c].flatMap((p) => [p.x, p.y - 0.03, p.z]);
    const under = [...q(e[0], r1, e[1]), ...q(e[0], r0, r1), ...q(e[2], r0, e[3]), ...q(e[2], r1, r0), ...q(e[1], r1, e[2]), ...q(e[3], r0, e[0])];
    inside.setAttribute('position', new Float32BufferAttribute(under, 3)); inside.computeVertexNormals(); inside.setAttribute('uv', new Float32BufferAttribute(new Float32Array(under.length / 3 * 2), 2));
    wood.push(painted(inside, '#7a6237'));
    leaves.thatch(e[0], e[1], r0, r1, 6, 0.17); leaves.thatch(e[2], e[3], r1, r0, 6, 0.17); leaves.thatch(e[1], e[2], r1, r1, 6, 0.17); leaves.thatch(e[3], e[0], r0, r0, 6, 0.17);
    for (let i = 0; i < 7; i++) leaves.frond(V(-1.3 + i * 0.43, TOP + 0.05, 0), V(Math.sin(i * 2.4), 0, Math.cos(i * 2.4)).normalize(), 1.25, 0.25);
    for (const [k, p] of e.entries()) for (const a of [-0.45, 0.35]) { const out = V(p.x, 0, p.z).normalize().applyAxisAngle(V(0, 1, 0), a + 0.1 * k); leaves.frond(p.clone().addScaledVector(out, -0.7).add(V(0, 0.42, 0)), out, 1.5, 0.2); }
    // the posts that hold the board with what it sells
    for (const x of [-1.2, 1.2]) wood.push(cane(V(x, EAVE - 0.25, OFFER.z - 0.05), V(x, OFFER.y + OFFER.h / 2 + 0.08, OFFER.z - 0.05), 0.045, DARK));
    // a palm in a pot at each end of the counter
    for (const x of [-w - 0.55, w + 0.55]) { wood.push(can(0.17, 0.23, 0.38, x, -0.12, d + 0.25, '#b5603a', 12), can(0.05, 0.035, 0.5, x, 0.2, d + 0.25, DARK, 6)); for (let i = 0; i < 9; i++) leaves.frond(V(x, 0.68, d + 0.25), V(Math.sin(i * 0.7 + x), 0, Math.cos(i * 0.7 + x)), 0.85 + 0.2 * (i % 3), 0.75); }
    return { wood, solid };
}

/** A lounger, its foot to −z, where one sits at 0: slats on a frame, the back leaning, a pad and a towel. */
function lounger(towel: string): BufferGeometry[] {
    const H = LOUNGER_H, o: BufferGeometry[] = [];
    for (const s of [-1, 1]) { o.push(box(0.06, 0.07, 1.65, s * 0.31, H - 0.11, -0.42, PLANK)); for (const z of [-1.12, 0.28]) o.push(box(0.06, H - 0.1, 0.06, s * 0.31, (H - 0.1) / 2 - 0.05, z, PLANK)); }
    const back = (y: number, z: number, w: number, h: number, l: number, c: string) => { const a = 0.95; o.push(box(w, h, l, 0, H - 0.05 + Math.sin(a) * (z) + Math.cos(a) * y, 0.24 + Math.cos(a) * z - Math.sin(a) * y, c, [-a, 0, 0])); };
    for (let i = 0; i < 12; i++) o.push(box(0.66, 0.025, 0.1, 0, H - 0.065, -1.2 + i * 0.125, i % 2 ? '#b98549' : PLANK));
    for (let i = 0; i < 6; i++) back(-0.02, 0.08 + i * 0.125, 0.66, 0.025, 0.1, i % 2 ? '#b98549' : PLANK);
    o.push(box(0.6, 0.07, 1.42, 0, H - 0.02, -0.47, '#f4efe2')); back(0.03, 0.38, 0.6, 0.07, 0.74, '#f4efe2'); back(0.09, 0.6, 0.44, 0.08, 0.2, towel);
    for (const s of [-1, 0, 1]) o.push(box(0.12, 0.012, 1.0, s * 0.16, H + 0.02, -0.62, s ? towel : '#ffffff'));
    return o;
}

function synth(): BufferGeometry[] {
    const o = [box(1.12, 0.09, 0.34, 0, 0.93, 0, '#23262d'), box(1.12, 0.05, 0.1, 0, 0.985, -0.12, '#30343d'), box(1.0, 0.02, 0.17, 0, 0.982, 0.06, '#f7f5ee'), box(0.02, 0.1, 0.35, -0.57, 0.935, 0, '#c9503a'), box(0.02, 0.1, 0.35, 0.57, 0.935, 0, '#c9503a')];
    for (let i = 0; i < 36; i++) if (![2, 6].includes(i % 7)) o.push(box(0.014, 0.018, 0.1, -0.486 + (i + 0.5) * 0.0278, 0.998, 0.025, '#15161a'));
    for (let i = 0; i < 9; i++) o.push(can(0.014, 0.012, 0.022, -0.46 + i * 0.07, 1.01, -0.12, i % 3 ? '#d8d8d8' : '#f2c14e', 7));
    o.push(box(0.24, 0.01, 0.06, 0.34, 1.012, -0.12, '#7fe0c8'));
    for (const z of [-0.1, 0.1]) o.push(cane(V(-0.42, 0.02, z), V(0.42, 0.89, z), 0.018, '#3a3d45'), cane(V(0.42, 0.02, z), V(-0.42, 0.89, z), 0.018, '#3a3d45'));
    // his amplifier beside it, and a rug under it all
    o.push(box(0.55, 0.62, 0.36, -1.1, 0.33, -0.05, '#2b2622'), box(0.47, 0.42, 0.02, -1.1, 0.28, -0.235, '#8a7a5c'), box(0.47, 0.07, 0.02, -1.1, 0.56, -0.235, '#c8b27c'), box(0.16, 0.03, 0.05, -1.1, 0.65, 0, '#d9b362'));
    for (const [i, c] of ['#b8432f', '#e0a63c', '#2f7f86', '#e0a63c', '#b8432f'].entries()) o.push(box(2.6, 0.025, 0.34, -0.15, 0.012, -0.45 + i * 0.34, c));
    return o;
}

function parasol(leaves: Leaves, at: Matrix4): BufferGeometry[] {
    const p = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(at), N = 8, top = p(0, 3.05, 0), foot = (i: number) => p(1.45 * Math.sin((i / N) * 6.2832), 2.38, 1.45 * Math.cos((i / N) * 6.2832));
    for (let i = 0; i < N; i++) leaves.thatch(foot(i), foot(i + 1), top, top, 4, 0.17);
    const o = [cane(V(0, -0.4, 0), V(0, 3.0, 0), 0.045, DARK)];
    for (let i = 0; i < N; i++) o.push(cane(V(0, 2.96, 0), V(1.38 * Math.sin((i / N) * 6.2832), 2.37, 1.38 * Math.cos((i / N) * 6.2832)), 0.016, DARK));
    // a little table round its pole
    o.push(can(0.26, 0.26, 0.035, 0, 0.45, 0, PLANK, 14), can(0.035, 0.045, 0.14, 0.14, 0.485, 0.05, '#f0662c', 8), can(0.035, 0.045, 0.14, -0.13, 0.485, -0.06, '#7fd0c4', 8));
    return o;
}

function sign(d: CanvasRenderingContext2D) {
    d.fillStyle = '#8a5a2c'; d.fillRect(0, 0, 512, 128);
    d.strokeStyle = '#f2c14e'; d.lineWidth = 6; d.strokeRect(10, 10, 492, 108);
    d.fillStyle = '#fff4d6'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.font = '800 82px Nunito, system-ui, sans-serif'; d.fillText('BODEGA', 256, 68);
}

/** What the bodega sells, on a board over its roof (a player's wish), and how big the board is (m). */
const OFFER = { what: 'Makrill', price: '50 kr/kg', w: 3, h: 1.125, y: 3.62, z: BODEGA.d + 0.56 } as const;
function offerSign(d: CanvasRenderingContext2D) {
    d.fillStyle = '#fff6dc'; d.fillRect(0, 0, 1024, 384);
    d.strokeStyle = '#1f6f86'; d.lineWidth = 14; d.strokeRect(16, 16, 992, 352);
    d.textAlign = 'center'; d.textBaseline = 'middle';
    d.fillStyle = '#17475a'; d.font = '800 150px Nunito, system-ui, sans-serif'; d.fillText(OFFER.what, 335, 118, 540);
    d.fillStyle = '#c2371f'; d.font = '800 185px Nunito, system-ui, sans-serif'; d.fillText(OFFER.price, 512, 272, 930);
    // a mackerel: its belly, its back with the stripes, tail, fins and eye
    d.save(); d.translate(800, 112);
    const body = () => { d.beginPath(); d.moveTo(-160, 4); d.quadraticCurveTo(-60, -62, 120, -6); d.quadraticCurveTo(-60, 62, -160, 4); d.closePath(); };
    d.fillStyle = '#2b7f93'; d.beginPath(); d.moveTo(108, -5); d.lineTo(166, -48); d.lineTo(146, -5); d.lineTo(166, 38); d.closePath(); d.fill();
    d.beginPath(); d.moveTo(-52, -32); d.lineTo(-22, -56); d.lineTo(-4, -30); d.closePath(); d.fill();
    d.fillStyle = '#cfdde0'; body(); d.fill();
    d.save(); body(); d.clip();
    d.fillStyle = '#2b7f93'; d.fillRect(-170, -70, 300, 68);
    d.strokeStyle = '#123f4e'; d.lineWidth = 7;
    for (let x = -84; x < 110; x += 21) { d.beginPath(); d.moveTo(x, -50); d.quadraticCurveTo(x + 14, -28, x - 2, -4); d.stroke(); }
    d.restore();
    d.fillStyle = '#fff'; d.beginPath(); d.arc(-122, -5, 11, 0, 7); d.fill();
    d.fillStyle = '#10242c'; d.beginPath(); d.arc(-122, -5, 6, 0, 7); d.fill();
    d.restore();
}

/** `ground`: the sand's height at (x, z) in the world. `solid`: what one can't walk through. */
export function makeBodega(ground: (x: number, z: number) => number): { object: Group; solid: Trimesh; dispose(): void } {
    const object = new Group(), leaves = new Leaves(), wood: BufferGeometry[] = [], solid: BufferGeometry[] = [];
    const set = (s: { u: number; v: number }, yaw = 0, lift = 0) => { const x = MID.x + s.u, z = MID.z + s.v; return new Matrix4().makeRotationY(yaw).setPosition(x, ground(x, z) + lift, z); };
    // (the hut's floor lies just over the highest sand under it)
    const high = Math.max(...[-1, 1].flatMap((a) => [-1, 1].map((b) => { const c = fromHut(a * BODEGA.w, b * BODEGA.d); return ground(MID.x + c.u, MID.z + c.v); })));
    const m = set(BODEGA, BODEGA.yaw); m.setPosition(MID.x + BODEGA.u, high + 0.12, MID.z + BODEGA.v);
    const roof = new Leaves(), h = hut(roof);
    for (const g of h.wood) wood.push(g.applyMatrix4(m));
    for (const g of h.solid) solid.push(g.applyMatrix4(m));
    for (const p of PARASOLS) { const at = set(p); for (const g of parasol(leaves, at)) wood.push(g.applyMatrix4(at)); solid.push(new BoxGeometry(0.4, 1.6, 0.4).translate(0, 0.4, 0).applyMatrix4(at)); }
    for (const [i, s] of LOUNGERS.entries()) { const at = set(s, s.yaw); for (const g of lounger(['#2f8f96', '#d9583c', '#e0a63c'][i % 3]!)) wood.push(g.applyMatrix4(at)); solid.push(new BoxGeometry(0.66, LOUNGER_H, 1.55).translate(0, LOUNGER_H / 2 - 0.06, -0.42).applyMatrix4(at)); }
    for (const s of STOOLS) { const at = set(s); wood.push(can(0.19, 0.19, 0.05, 0, STOOL_H - 0.05, 0, PLANK, 14).applyMatrix4(at)); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.78; wood.push(cane(V(0.21 * Math.sin(a), -0.15, 0.21 * Math.cos(a)), V(0.12 * Math.sin(a), STOOL_H - 0.04, 0.12 * Math.cos(a)), 0.022, DARK).applyMatrix4(at)); } }
    // (the synth stands before him: his own −z)
    const his = set(PLAYER, PLAYER.yaw), keys = new Matrix4().makeTranslation(0, 0, -0.42);
    for (const g of synth()) wood.push(g.applyMatrix4(keys).applyMatrix4(his));
    solid.push(new BoxGeometry(1.2, 1, 0.8).translate(0, 0.5, -0.2).applyMatrix4(his));
    const woodMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), leafMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: DoubleSide });
    for (const x of [woodMat, leafMat]) x.defines = { ...x.defines, NO_WEATHER: '' };
    for (const g of wood) g.deleteAttribute('uv');
    const add = (g: BufferGeometry, mat: MeshStandardMaterial, at?: Matrix4) => { const mesh = new Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; if (at) mesh.applyMatrix4(at); object.add(mesh); return g; };
    const geos = [add(joined(wood), woodMat), add(leaves.geometry(), leafMat), add(roof.geometry(), leafMat, m)];
    const mats: MeshStandardMaterial[] = [];
    const board = (w: number, h: number, y: number, z: number, px: [number, number], paint: (d: CanvasRenderingContext2D) => void) => {
        const canvas = document.createElement('canvas'); [canvas.width, canvas.height] = px; paint(canvas.getContext('2d')!);
        const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
        const mat = new MeshStandardMaterial({ map, roughness: 0.8, side: DoubleSide });
        mat.defines = { ...mat.defines, NO_WEATHER: '' };
        mats.push(mat); geos.push(add(new PlaneGeometry(w, h).translate(0, y, z), mat, m));
    };
    board(1.7, 0.425, 2.74, BODEGA.d + 0.62, [512, 128], sign);
    board(OFFER.w, OFFER.h, OFFER.y, OFFER.z, [1024, 384], offerSign);
    const all = joined(solid.map((g) => { g.deleteAttribute('uv'); return g; })), vertices = Float32Array.from(all.attributes.position!.array);
    all.dispose();
    return { object, solid: { vertices, indices: Uint32Array.from({ length: vertices.length / 3 }, (_, i) => i) }, dispose() { for (const g of geos) g.dispose(); woodMat.dispose(); leafMat.dispose(); for (const s of mats) { s.map!.dispose(); s.dispose(); } object.clear(); } };
}
