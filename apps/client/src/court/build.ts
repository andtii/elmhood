// A court as it stands in town (a board's `court`, court.ts): the floor (blue in a hall, green
// turf outdoors), its lines, the low white boards round it with rounded corners, and the two goals
// with their nets. Built once per court in world coordinates; the floor is solid to walk on.
import { BufferGeometry, Color, Float32BufferAttribute, LineBasicMaterial, LineSegments } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import type { Court } from '@elmhood/protocol';
import { goalX, type TeamRules } from '@elmhood/sports';
import type { Sport } from './sports.ts';
import { rinkLines } from './rink.ts';
import { boardPieces } from './gates.ts';

/** The floor's edge beyond the boards (m). */
export const APRON = 0.6;

/** A court point (x along its length, y across, both from its middle; h up from the floor) in the world. */
export function courtPoint(c: Court, x: number, y: number): { x: number; z: number } {
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
    return { x: c.x + x * cs + y * sn, z: c.z - x * sn + y * cs };
}

/** The rounded rectangle round the court, `out` metres outside the boards, as points (x, y). */
export function outline(r: TeamRules, out: number, perCorner = 6): [number, number][] {
    const hx = r.len / 2 + out, hy = r.wid / 2 + out, c = r.corner + out;
    const pts: [number, number][] = [];
    const corners: [number, number, number][] = [[hx - c, hy - c, 0], [-hx + c, hy - c, Math.PI / 2], [-hx + c, -hy + c, Math.PI], [hx - c, -hy + c, 1.5 * Math.PI]];
    for (const [cx, cy, a0] of corners) {
        for (let i = 0; i <= perCorner; i++) {
            const a = a0 + (i / perCorner) * (Math.PI / 2);
            pts.push([cx + Math.cos(a) * c, cy + Math.sin(a) * c]);
        }
    }
    return pts;
}

export type BuiltCourt = { geometry: BufferGeometry; nets: LineSegments; collider: { vertices: Float32Array; indices: Uint32Array }; floor: number };

/** The court on a floor at height `floor`, the ground under its edge at `low` (for the skirt). */
export function buildCourt(c: Court, r: TeamRules, sport: Sport, floor: number, low: number): BuiltCourt {
    const BOARD_H = sport.boardH;
    const m = new MeshBuilder(), solid = new MeshBuilder();
    const w = (x: number, h: number, y: number): V3 => { const p = courtPoint(c, x, y); return [p.x, floor + h, p.z]; };
    const UP: V3 = [0, 1, 0];
    const indoor = !!c.indoor;
    const ice = sport.lines === 'hockey';
    const floorC = new Color(indoor ? sport.floor.indoor : sport.floor.outdoor), apronC = new Color(ice ? '#3a4049' : indoor ? '#c9b48a' : '#2f6e3b');
    const stripeC = floorC.clone().offsetHSL(0, 0, 0.035);
    const line = new Color('#f4f4f0'), board = new Color('#f2f2ee'), edge = new Color(ice ? '#e8b730' : indoor ? '#1f4f9a' : '#1c5a8f'), skirt = new Color('#6b6b66');

    // the floor: a fan from the middle over the rounded rectangle, the apron round it, a skirt down to the ground
    const inner = outline(r, 0), outer = outline(r, APRON);
    for (let i = 0; i < inner.length; i++) {
        const a = inner[i]!, b = inner[(i + 1) % inner.length]!;
        m.tri(w(0, 0, 0), w(a[0], 0, a[1]), w(b[0], 0, b[1]), floorC, UP);
        solid.tri(w(0, 0, 0), w(a[0], 0, a[1]), w(b[0], 0, b[1]), floorC, UP);
        const oa = outer[i]!, ob = outer[(i + 1) % outer.length]!;
        m.quad(w(a[0], -0.005, a[1]), w(b[0], -0.005, b[1]), w(ob[0], -0.005, ob[1]), w(oa[0], -0.005, oa[1]), apronC, UP);
        solid.quad(w(a[0], 0, a[1]), w(b[0], 0, b[1]), w(ob[0], 0, ob[1]), w(oa[0], 0, oa[1]), apronC, UP);
        const down = low - floor - 0.1;
        const out: V3 = [oa[0] + ob[0], 0, oa[1] + ob[1]];
        const oo = courtPoint(c, out[0], out[2]);
        m.quad(w(oa[0], -0.005, oa[1]), w(ob[0], -0.005, ob[1]), w(ob[0], down, ob[1]), w(oa[0], down, oa[1]), skirt, [oo.x - c.x, 0, oo.z - c.z]);
    }

    // football's grass mown in stripes across the pitch (inside the corners' straight part)
    if (sport.floor.stripes) {
        const n = Math.max(4, Math.round(r.len / 4)), sw = r.len / n, hy = r.wid / 2 - 0.02;
        for (let i = 0; i < n; i += 2) {
            const x0 = -r.len / 2 + i * sw, x1 = x0 + sw;
            const cut = (x: number) => { const e = Math.abs(x) - (r.len / 2 - r.corner); return e > 0 ? hy - (r.corner - Math.sqrt(Math.max(0, r.corner * r.corner - e * e))) : hy; };
            m.quad(w(x0, 0.002, -cut(x0)), w(x1, 0.002, -cut(x1)), w(x1, 0.002, cut(x1)), w(x0, 0.002, cut(x0)), stripeC, UP);
        }
    }

    // the lines: the middle, its circle and dot, each goal's area and the keeper's square
    const L = 0.05, lh = 0.004;
    const rect = (x0: number, y0: number, x1: number, y1: number) => m.quad(w(x0, lh, y0), w(x1, lh, y0), w(x1, lh, y1), w(x0, lh, y1), line, UP);
    const box = (x0: number, y0: number, x1: number, y1: number) => {
        rect(x0, y0, x1, y0 + L); rect(x0, y1 - L, x1, y1); rect(x0, y0, x0 + L, y1); rect(x1 - L, y0, x1, y1);
    };
    if (ice) rinkLines(m, w, r);
    else rect(-L / 2, -r.wid / 2, L / 2, r.wid / 2);
    const R = sport.lines === 'fotboll' ? Math.min(3.5, r.wid * 0.15) : Math.min(1.5, r.wid * 0.17), n = 32;
    for (let i = 0; i < (ice ? 0 : n); i++) {
        const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 1) / n) * 2 * Math.PI;
        m.quad(w(Math.cos(a0) * R, lh, Math.sin(a0) * R), w(Math.cos(a1) * R, lh, Math.sin(a1) * R), w(Math.cos(a1) * (R - L), lh, Math.sin(a1) * (R - L)), w(Math.cos(a0) * (R - L), lh, Math.sin(a0) * (R - L)), line, UP);
    }
    if (!ice) rect(-0.1, -0.1, 0.1, 0.1);
    for (const t of ice ? [] : [0, 1]) {
        const gx = goalX(r, t), s = t === 0 ? 1 : -1;
        if (sport.lines === 'fotboll') {
            // the penalty area, the goal area and the penalty spot, sized to the pitch
            const pd = Math.min(6, r.len * 0.15), pw = Math.min(r.wid - 2, r.goalW + 8);
            box(Math.min(gx, gx - s * pd), -pw / 2, Math.max(gx, gx - s * pd), pw / 2);
            const gd = Math.min(2, r.len * 0.05), gw = r.goalW + 2;
            box(Math.min(gx, gx - s * gd), -gw / 2, Math.max(gx, gx - s * gd), gw / 2);
            const sx = gx - s * pd * 0.75;
            rect(sx - 0.1, -0.1, sx + 0.1, 0.1);
        } else {
            const areaD = Math.min(3.5, r.len * 0.18), areaW = Math.min(4.5, r.wid * 0.5);
            const x0 = Math.min(gx - s * areaD, gx + s * 0.6), x1 = Math.max(gx - s * areaD, gx + s * 0.6);
            box(x0, -areaW / 2, x1, areaW / 2);
            const kx0 = Math.min(gx - s * 1, gx), kx1 = Math.max(gx - s * 1, gx);
            box(kx0, -r.goalW * 0.8, kx1, r.goalW * 0.8);
        }
        // the goal line between the posts, in red
        m.quad(w(gx - 0.03, lh * 2, -r.goalW / 2), w(gx + 0.03, lh * 2, -r.goalW / 2), w(gx + 0.03, lh * 2, r.goalW / 2), w(gx - 0.03, lh * 2, r.goalW / 2), sport.lines === 'fotboll' ? line : new Color('#d0342c'), UP);
    }

    // the boards: a white wall with a coloured top edge, both faces, round the outline
    const T = 0.04;
    const ring = outline(r, 0), ringO = outline(r, T);
    const panel = (a: [number, number], b: [number, number], oa: [number, number], ob: [number, number]) => {
        const toMid = courtPoint(c, -(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2);
        const inward: V3 = [toMid.x - c.x, 0, toMid.z - c.z];
        const outward: V3 = [-inward[0], 0, -inward[2]];
        m.quad(w(a[0], 0, a[1]), w(b[0], 0, b[1]), w(b[0], BOARD_H - 0.06, b[1]), w(a[0], BOARD_H - 0.06, a[1]), board, inward);
        m.quad(w(a[0], BOARD_H - 0.06, a[1]), w(b[0], BOARD_H - 0.06, b[1]), w(b[0], BOARD_H, b[1]), w(a[0], BOARD_H, a[1]), edge, inward);
        m.quad(w(oa[0], 0, oa[1]), w(ob[0], 0, ob[1]), w(ob[0], BOARD_H, ob[1]), w(oa[0], BOARD_H, oa[1]), board, outward);
        m.quad(w(a[0], BOARD_H, a[1]), w(b[0], BOARD_H, b[1]), w(ob[0], BOARD_H, ob[1]), w(oa[0], BOARD_H, oa[1]), edge, UP);
    };
    const hy = r.wid / 2;
    for (let i = 0; i < ring.length; i++) {
        const a = ring[i]!, b = ring[(i + 1) % ring.length]!, oa = ringO[i]!, ob = ringO[(i + 1) % ringO.length]!;
        // a long straight side: its gates (court.gates) left open, a post's end at each side of one
        const side = Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(Math.abs(a[1]) - hy) < 1e-6 ? Math.sign(a[1]) : 0;
        if (!side || !c.gates?.length) { panel(a, b, oa, ob); continue; }
        const y = a[1], yo = oa[1];
        const pieces = boardPieces(c, side, a[0], b[0]);
        const along = (sx: number): V3 => { const p = courtPoint(c, sx, 0); return [p.x - c.x, 0, p.z - c.z]; };
        for (const [x0, x1] of pieces) {
            panel([x0, y], [x1, y], [x0, yo], [x1, yo]);
            for (const x of [x0, x1]) {
                if (x === Math.min(a[0], b[0]) || x === Math.max(a[0], b[0])) continue;
                const sx = x === x0 ? -1 : 1;
                m.quad(w(x, 0, y), w(x, 0, yo), w(x, BOARD_H, yo), w(x, BOARD_H, y), board, along(sx));
            }
        }
    }

    // the goals: red posts and bar, the cage's frame behind, and a net of lines
    const red = new Color(sport.lines === 'fotboll' ? '#f4f4f0' : '#d0342c');
    const pt = sport.lines === 'fotboll' ? 0.05 : 0.025;
    const post = (x: number, y: number, h0: number, h1: number, sx = pt, sy = pt) => {
        const q = [w(x - sx, h0, y - sy), w(x + sx, h0, y - sy), w(x + sx, h0, y + sy), w(x - sx, h0, y + sy)];
        const top = [w(x - sx, h1, y - sy), w(x + sx, h1, y - sy), w(x + sx, h1, y + sy), w(x - sx, h1, y + sy)];
        for (let k = 0; k < 4; k++) m.quad(q[k]!, q[(k + 1) % 4]!, top[(k + 1) % 4]!, top[k]!, red);
        m.quad(top[0]!, top[1]!, top[2]!, top[3]!, red, UP);
    };
    const bar = (x0: number, y0: number, x1: number, y1: number, h: number) => {
        const s = pt;
        const a = [w(x0, h - s, y0), w(x1, h - s, y1), w(x1, h + s, y1), w(x0, h + s, y0)];
        const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * s, ny = (dx / l) * s;
        const b = [w(x0 + nx, h - s, y0 + ny), w(x1 + nx, h - s, y1 + ny), w(x1 + nx, h + s, y1 + ny), w(x0 + nx, h + s, y0 + ny)];
        m.quad(a[0]!, a[1]!, a[2]!, a[3]!, red); m.quad(b[0]!, b[1]!, b[2]!, b[3]!, red); m.quad(a[3]!, a[2]!, b[2]!, b[3]!, red, UP); m.quad(a[0]!, a[1]!, b[1]!, b[0]!, red);
    };
    const netPts: number[] = [];
    const seg = (a: V3, b: V3) => netPts.push(...a, ...b);
    for (const t of [0, 1]) {
        const gx = goalX(r, t), s = t === 0 ? 1 : -1, back = gx + s * r.goalD, hw = r.goalW / 2, H = r.goalH;
        post(gx, -hw, 0, H); post(gx, hw, 0, H);
        bar(gx, -hw, gx, hw, H);
        bar(gx, -hw, back, -hw, 0.03); bar(gx, hw, back, hw, 0.03); bar(back, -hw, back, hw, 0.03);
        bar(gx, -hw, back, -hw, H * 0.55); bar(gx, hw, back, hw, H * 0.55);
        // the net: the back sloping from the bar down to the bottom frame, the sides, the roof
        const step = 0.12;
        for (let y = -hw; y <= hw + 1e-6; y += step) { seg(w(gx, H, y), w(back, 0.03, y)); }
        const rows = Math.ceil(H / step);
        for (let k = 0; k <= rows; k++) {
            const f = k / rows, h = H * (1 - f), x = gx + (back - gx) * f;
            seg(w(x, h + 0.03 * f, -hw), w(x, h + 0.03 * f, hw));
            seg(w(gx, h, -hw), w(x, h, -hw)); seg(w(gx, h, hw), w(x, h, hw));
        }
        for (let d = 0; d <= r.goalD + 1e-6; d += step) {
            const x = gx + s * d, h = H * (1 - d / r.goalD);
            seg(w(x, 0.03, -hw), w(x, h, -hw)); seg(w(x, 0.03, hw), w(x, h, hw));
        }
    }
    const netGeo = new BufferGeometry();
    netGeo.setAttribute('position', new Float32BufferAttribute(netPts, 3));
    const nets = new LineSegments(netGeo, new LineBasicMaterial({ color: '#f4f4f0', transparent: true, opacity: 0.55 }));
    const collider = solid.trimesh();
    return { geometry: m.geometry(), nets, collider, floor };
}
