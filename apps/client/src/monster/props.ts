// What the track is built of, as geometry: the earth with its jumps, the logs that hold them up, the tyres round it,
// the gantry over the way in, the lamps on their masts, and the crushed cars. Track.tsx puts them in the world.
import { BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, Float32BufferAttribute, LatheGeometry, SRGBColorSpace, Vector2, Vector3, type BufferAttribute } from 'three';
import { LITE } from '../device.ts';
import { placed, rod } from '../world/painted.ts';
import { onTrack, TRACK } from './depot.ts';
import { finished, together, type Finish } from './finish.ts';
import { BEYOND, CRUMBLES } from './ground.ts';
import { FLOOR_CELL, floorAt, JUMPS, WRECK, type Jump } from './track.ts';

type Ground = (x: number, z: number) => number;

/** The floor over the ground, in squares that follow it (track.ts), and the jumps on it: earth heaped up, sloping off at the sides, which are only drawn (what is solid is the wedge between them).
 *  In two groups: the earth, and the squares along the edge where it crumbles away. */
export function earth(ground: Ground): BufferGeometry {
    const pos: number[] = [], packed: number[] = [], edge: number[] = [];
    let idx: number[] = [];
    const put = (a: number, b: number, y: number, p: number) => { const q = onTrack(a, b); pos.push(q.x, y, q.z); packed.push(p); return packed.length - 1; };
    const A = new Vector3(), B = new Vector3(), C = new Vector3(), at = (v: Vector3, i: number) => v.fromArray(pos, i * 3);
    /** A face, turned so that it looks up, or along the track (`way`). */
    const face = (i: number, j: number, k: number, way = 0) => {
        at(A, i); at(B, j).sub(A); at(C, k).sub(A); B.cross(C);
        const f = onTrack(1, 0), out = way ? (B.x * (f.x - TRACK.x) + B.z * (f.z - TRACK.z)) * way : B.y;
        if (out > 0) idx.push(i, j, k); else idx.push(i, k, j);
    };
    const nA = Math.ceil((TRACK.half + BEYOND) / FLOOR_CELL), nB = Math.ceil((TRACK.wide + BEYOND) / FLOOR_CELL), row = nB * 2 + 1;
    for (let i = -nA; i <= nA; i++) for (let k = -nB; k <= nB; k++) { const a = i / nA * (TRACK.half + BEYOND), b = k / nB * (TRACK.wide + BEYOND); put(a, b, floorAt(ground, a, b), 0); }
    const all = idx, nearA = Math.ceil(CRUMBLES / ((TRACK.half + BEYOND) / nA)), nearB = Math.ceil(CRUMBLES / ((TRACK.wide + BEYOND) / nB));
    for (let i = 0; i < nA * 2; i++) for (let k = 0; k < nB * 2; k++) {
        const c = i * row + k;
        idx = Math.min(i, nA * 2 - 1 - i) < nearA || Math.min(k, nB * 2 - 1 - k) < nearB ? edge : all;
        face(c, c + 1, c + row); face(c + 1, c + row + 1, c + row);
    }
    idx = all;
    for (const j of JUMPS) {
        const mid = onTrack(j.a, j.b), g0 = ground(mid.x, mid.z), long = 9, across = [-1, -0.5, 0, 0.17, 0.33, 0.5, 0.67, 0.83, 1, 1.5, 2], w = across.length, first = packed.length;
        const spot = (u: number, c: number): [number, number, number, number] => {
            const high = u * j.high, off = c < 0 ? -c : c > 1 ? c - 1 : 0, slope = 0.25 + high * 0.75, b = j.b + (Math.min(1, Math.max(0, c)) - 0.5) * j.wide + Math.sign(c - 0.5) * off * slope;
            return [j.a + (u - 0.5) * j.len * j.way, b, g0 + (high + 0.08) * (off === 0 ? 1 : off < 1 ? 0.56 : 0) - (off === 0 ? 0.08 : 0.06) + (u === 0 ? -0.05 : 0), Math.min(1, u * 2.5) * (off === 0 ? 1 : off < 1 ? 0.7 : 0)];
        };
        for (let i = 0; i <= long; i++) for (const c of across) put(...spot(i / long, c));
        for (let i = 0; i < long; i++) for (let k = 0; k + 1 < w; k++) { const c = first + i * w + k; face(c, c + 1, c + w); face(c + 1, c + w + 1, c + w); }
        // its back, down to the ground
        const back = packed.length;
        for (const y of [1, 0]) for (const c of across) { const s = spot(1, c); put(s[0], s[1], y ? s[2] : g0 - 0.1, 0.8); }
        for (let k = 0; k + 1 < w; k++) { face(back + k, back + k + 1, back + w + k, j.way); face(back + k + 1, back + w + k + 1, back + w + k, j.way); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('aPacked', new Float32BufferAttribute(packed, 1));
    g.setIndex([...all, ...edge]);
    g.addGroup(0, all.length, 0); g.addGroup(all.length, edge.length, 1);
    g.computeVertexNormals();
    return g;
}

const WOOD = ['#7a5a38', '#8a6844', '#6b4d30', '#94734c'], STEEL: Finish = { c: '#b9bec6', rough: 0.38, metal: 0.85 };
/** The wall of logs at a jump's back, and the stakes that hold it. */
function logs(j: Jump, ground: Ground): BufferGeometry[] {
    const mid = onTrack(j.a, j.b), g0 = ground(mid.x, mid.z), lip = j.a + j.way * (j.len / 2 + 0.1), n = 6, r = j.high / n / 2, out: BufferGeometry[] = [];
    const muddy = (_x: number, y: number) => Math.max(0.15, 0.95 - (y - g0) * 0.6);
    for (let i = 0; i < n; i++) {
        const y = g0 + r * (2 * i + 1) - 0.03, over = 0.12 + ((i * 7) % 5) * 0.07, p = onTrack(lip, j.b - j.wide / 2 - over), q = onTrack(lip, j.b + j.wide / 2 + 0.4 - over);
        const a = new Vector3(p.x, y, p.z), b = new Vector3(q.x, y, q.z), d = b.clone().sub(a).normalize();
        out.push(finished(rod(a, b, r * 1.03, LITE ? 7 : 10), { c: WOOD[(i * 3 + 1) % 4]!, rough: 0.92, mud: muddy }));
        // the ends, sawn: lighter
        for (const [e, s] of [[a, -1], [b, 1]] as const) out.push(finished(rod(e.clone().addScaledVector(d, s * 0.002), e.clone().addScaledVector(d, s * 0.012), r * 0.86, 10), { c: '#d3ad74', rough: 0.9, mud: 0.3 }));
    }
    for (const b of [-0.42, 0, 0.42]) { const p = onTrack(lip + j.way * (r + 0.07), j.b + b * j.wide); out.push(finished(rod(new Vector3(p.x, g0 - 0.2, p.z), new Vector3(p.x, g0 + j.high + 0.08, p.z), 0.085, 8), { c: WOOD[2]!, rough: 0.92, mud: muddy })); }
    return out;
}

/** Four rods up with a lattice between them, from `a` to `b`, `w` wide. */
function truss(a: Vector3, b: Vector3, w: number, f: Finish): BufferGeometry[] {
    const d = b.clone().sub(a), l = d.length(), u = d.normalize(), s = new Vector3(Math.abs(u.y) > 0.5 ? 1 : 0, Math.abs(u.y) > 0.5 ? 0 : 1, 0), t = u.clone().cross(s).normalize(), n = Math.round(l / (w * 1.5)), out: BufferGeometry[] = [];
    s.copy(t).cross(u).normalize();
    const at = (k: number, i: number) => a.clone().addScaledVector(u, l * k / n).addScaledVector(s, (i === 0 || i === 3 ? -1 : 1) * w / 2).addScaledVector(t, (i < 2 ? -1 : 1) * w / 2);
    for (let i = 0; i < 4; i++) { out.push(finished(rod(at(0, i), at(n, i), 0.032, 6), f)); for (let k = 0; k < n; k++) out.push(finished(rod(at(k, (i + k) % 4), at(k + 1, (i + k + 1) % 4), 0.016, 4), f)); }
    return out;
}
/** The gantry: its two towers' feet (track frame), how high, and where the banner hangs. */
export const GATE = { b: [-5, 5], high: 6.2, banner: { y: 5.15, w: 9.3, h: 1.35 } };
/** The lamps' masts: outside the corners, their height, and where each lights. */
export const MASTS = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => ({ a: a! * (TRACK.half + 2.6), b: b! * (TRACK.wide + 2.6), high: 10.5, to: { a: a! * TRACK.half * 0.5, b: b! * TRACK.wide * 0.45 } }));

/** All that stands still and is one draw: logs, gantry, masts. */
export function standing(ground: Ground): BufferGeometry {
    const out: BufferGeometry[] = JUMPS.flatMap((j) => logs(j, ground)), foot = (a: number, b: number, y: number) => { const p = onTrack(a, b); return new Vector3(p.x, ground(p.x, p.z) + y, p.z); };
    const towers = GATE.b.map((b) => foot(-TRACK.half, b, 0));
    for (const t of towers) {
        out.push(...truss(t.clone().setY(t.y - 0.1), t.clone().setY(t.y + GATE.high), 0.3, STEEL));
        out.push(finished(placed(new BoxGeometry(0.8, 0.24, 0.8), [t.x, t.y + 0.06, t.z], [1, 1, 1], [0, TRACK.yaw, 0]), { c: '#8d8d8a', rough: 0.95, mud: 0.6 }));
    }
    const y = Math.max(towers[0]!.y, towers[1]!.y) + GATE.high - 0.15;
    out.push(...truss(towers[0]!.clone().setY(y), towers[1]!.clone().setY(y), 0.3, STEEL));
    for (const m of MASTS) {
        const a = foot(m.a, m.b, -0.2), top = a.clone().setY(a.y + m.high + 0.2), to = foot(m.to.a, m.to.b, 0), yaw = Math.atan2(to.x - a.x, to.z - a.z), side = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        out.push(finished(new CylinderGeometry(0.07, 0.13, m.high, 9).translate(a.x, a.y + m.high / 2, a.z), { ...STEEL, rough: 0.5 }));
        out.push(finished(rod(top.clone().addScaledVector(side, -1), top.clone().addScaledVector(side, 1), 0.045, 6), STEEL));
        for (const s of [-0.75, 0, 0.75]) {
            const p = top.clone().addScaledVector(side, s);
            out.push(finished(placed(new BoxGeometry(0.56, 0.42, 0.16), [p.x, p.y + 0.05, p.z], [1, 1, 1], [0, 0, 0]).translate(-p.x, -p.y, -p.z).rotateX(0.65).rotateY(yaw).translate(p.x, p.y, p.z), { c: '#33373c', rough: 0.5, metal: 0.5 }));
            out.push(finished(new BoxGeometry(0.48, 0.34, 0.02).translate(0, 0.05, 0.09).rotateX(0.65).rotateY(yaw).translate(p.x, p.y, p.z), { c: '#eceff2', lamp: 1 }));
        }
    }
    return together(out);
}

/** A tyre that lies down, with its tread and the letters' ring on its side; its picture is `tyrePicture`, light, so it can be painted. */
export function tyre(): BufferGeometry {
    const r: [number, number][] = [[0.3, 0.1], [0.34, 0.15], [0.42, 0.175], [0.52, 0.15], [0.575, 0.09], [0.585, 0], [0.575, -0.09], [0.52, -0.16]];
    return new LatheGeometry(r.map(([a, y]) => new Vector2(a, y)).reverse(), LITE ? 12 : 18);
}
export function tyrePicture(): { map: CanvasTexture; bump: CanvasTexture } {
    const make = (draw: (g: CanvasRenderingContext2D, bump: boolean) => void, bump: boolean) => {
        const c = document.createElement('canvas'); c.width = 512; c.height = 128;
        const g = c.getContext('2d')!; draw(g, bump);
        const t = new CanvasTexture(c); t.anisotropy = 4; if (!bump) t.colorSpace = SRGBColorSpace; return t;
    };
    // (up the picture: from under it out over the tread, up, and in to the rim)
    const draw = (g: CanvasRenderingContext2D, bump: boolean) => {
        g.fillStyle = bump ? '#808080' : '#d8d8d8'; g.fillRect(0, 0, 512, 128);
        g.fillStyle = bump ? '#202020' : '#8a8a8a';
        for (let i = 0; i < 32; i++) { g.save(); g.translate(i * 16, 86); g.transform(1, 0, i % 2 ? 0.25 : -0.25, 1, 0, 0); g.fillRect(-2.5, -40, 5, 70); g.restore(); }
        g.fillRect(0, 74, 512, 4); g.fillRect(0, 92, 512, 4);
        g.fillStyle = bump ? '#c0c0c0' : '#efefef'; g.fillRect(0, 40, 512, 2); g.fillRect(0, 12, 512, 3);
        for (let i = 0; i < 40; i++) g.fillRect(i * 12.8 + (i % 3), 22, 7, 9);
        if (!bump) for (let i = 0; i < 260; i++) { const x = (i * 197) % 512, y = (i * 71) % 128; g.fillStyle = `rgba(150,112,74,${0.12 + (i % 5) * 0.07})`; g.beginPath(); g.ellipse(x, y, 4 + i % 11, 2 + i % 6, i, 0, 7); g.fill(); }
    };
    return { map: make(draw, false), bump: make(draw, true) };
}

export function banner(): CanvasTexture {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 150;
    const g = c.getContext('2d')!, f = g.createLinearGradient(0, 0, 0, 150);
    f.addColorStop(0, '#24355c'); f.addColorStop(1, '#0d1630'); g.fillStyle = f; g.fillRect(0, 0, 1024, 150);
    for (const y of [0, 126]) for (let i = 0; i < 86; i++) for (let k = 0; k < 2; k++) { g.fillStyle = (i + k) % 2 ? '#f4f4f0' : '#111317'; g.fillRect(i * 12, y + k * 12, 12, 12); }
    g.save(); g.translate(512, 77); g.transform(1, 0, -0.16, 1, 0, 0);
    g.font = '900 82px Nunito, "Arial Black", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 14; g.strokeStyle = '#080c18'; g.strokeText('MONSTERTRUCKBANAN', 3, 3, 930);
    const t = g.createLinearGradient(0, -36, 0, 36); t.addColorStop(0.15, '#fff3b8'); t.addColorStop(0.55, '#ffbe1a'); t.addColorStop(0.9, '#f2600c'); g.fillStyle = t; g.fillText('MONSTERTRUCKBANAN', 0, 0, 930); g.restore();
    // splashes of mud from below
    for (let i = 0; i < 90; i++) { const x = (i * 389) % 1024, y = 150 - ((i * 53) % 60) * ((i % 4) / 3), r = 1 + (i % 7); g.fillStyle = `rgba(92,62,36,${0.35 + (i % 4) * 0.15})`; g.beginPath(); g.ellipse(x, y, r, r * 1.5, 0, 0, 7); g.fill(); }
    const s = new CanvasTexture(c); s.colorSpace = SRGBColorSpace; s.anisotropy = 8;
    return s;
}

/** A car's shape run over: its roof pressed in the most, dents all over, rust in its paint. The wheels stay where they are; `high`: the car's own height. It is as high as WRECK.high at most, as what is solid of it. */
export function crushed(g: BufferGeometry, high: number, seed: number): BufferGeometry {
    const o = g.clone(), p = o.getAttribute('position'), m = o.getAttribute('normal'), c = o.getAttribute('color') as BufferAttribute, k = WRECK.high / high;
    o.userData = g.userData;
    const wave = (x: number, y: number, z: number, f: number) => Math.sin(x * f + seed) * Math.sin(z * f * 0.9 + seed * 1.7 + y * 2) + 0.5 * Math.sin(z * f * 2.3 + x * f * 1.9 + seed * 3.1);
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = Math.min(1, y / high), roof = Math.max(0, (up - 0.55) / 0.45);
        const dent = wave(x, y, z, 3.1), low = y * k * (1 + 0.45 * up * (1 - up));
        p.setXYZ(i, x * (1 - 0.05 * roof) + dent * 0.035 * (up > 0.3 ? 1 : 0), Math.max(0, Math.min(WRECK.high, low - Math.max(0, 0.07 * roof * (1 + dent)))), z + dent * 0.04 * roof);
        const e = 0.34 * Math.min(1, up * 2), nx = m.getX(i) + e * wave(z, x, y, 5.3), ny = m.getY(i) + e * wave(x, z, y, 4.1), nz = m.getZ(i) + e * wave(y, z, x, 4.7), l = Math.hypot(nx, ny, nz) || 1;
        m.setXYZ(i, nx / l, ny / l, nz / l);
        const rust = Math.min(1, Math.max(0, wave(x, y, z, 2.2) * 0.9 + 0.15)) * 0.75;
        c.setXYZ(i, c.getX(i) * (1 - rust * 0.35), c.getY(i) * (1 - rust * 0.72), c.getZ(i) * (1 - rust * 0.88));
    }
    return o;
}
