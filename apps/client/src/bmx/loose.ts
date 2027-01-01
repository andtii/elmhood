// The chairs, stools and tables that stand about and fly when one rides into them: small stiff bodies that fall, tumble on
// their legs and backs, knock one another over and come to rest. Only those that move cost anything. Each player has their
// own. Pure: drawn by view/loose.ts.
import { LOOSE, placeAt, type Hit, type Level, type Loose } from './level.ts';

export type Kind = Loose['kind'];
type V3 = [number, number, number];
/** The corners a piece stands and falls on, from its middle; its middle's height, its reach, and how unwillingly it turns. */
const legs = (r: number, y: number): V3[] => [[r, y, r], [-r, y, r], [r, y, -r], [-r, y, -r]];
export const SHAPE: Record<Kind, { mid: number; pts: V3[]; reach: number; turn: number }> = {
    chair: { mid: 0.46, reach: 0.34, turn: 0.085, pts: [...legs(0.22, -0.46), [0.18, 0.5, -0.22], [-0.18, 0.5, -0.22], [0.25, 0.05, 0.2], [-0.25, 0.05, 0.2]] },
    stool: { mid: 0.32, reach: 0.27, turn: 0.05, pts: [...legs(0.18, -0.32), ...legs(0.16, 0.2)] },
    table: { mid: 0.5, reach: 0.46, turn: 0.13, pts: [...legs(0.26, -0.5), ...legs(0.33, 0.24)] },
};
export type Piece = { kind: Kind; home: Loose; x: number; y: number; z: number; /** how it is turned */ q: [number, number, number, number]; v: V3; w: V3; awake: boolean; calm: number; /** since it was hit, and since it came to rest away from home (s) */ hit: number; away: number };
const G = 14.5, hit: Hit = { h: 0, gx: 0, gz: 0, b: null };
const reset = (p: Piece) => { const h = p.home; p.x = h.x; p.y = h.y + SHAPE[p.kind].mid; p.z = h.z; p.q = [0, Math.sin(h.yaw / 2), 0, Math.cos(h.yaw / 2)]; p.v = [0, 0, 0]; p.w = [0, 0, 0]; p.awake = false; p.calm = 0; p.hit = 9; p.away = 0; };

export class Furniture {
    readonly pieces: Piece[]; /** something has moved since it was last drawn */ moved = true;
    constructor(private level: Level, from: readonly Loose[] = LOOSE) { this.pieces = from.map((home) => { const p = { kind: home.kind, home } as Piece; reset(p); return p; }); }
    /** All of it back where it stood. */
    tidy() { for (const p of this.pieces) reset(p); this.moved = true; }
    get awake() { return this.pieces.filter((p) => p.awake).length; }

    /** Somebody at (x, y, z) goes at (vx, vz): what is in the way flies. Gives how hard the hardest knock was (m/s), 0 for none. */
    ram(x: number, y: number, z: number, vx: number, vz: number): number {
        const v = Math.hypot(vx, vz); let most = 0; if (v < 0.4) return 0;
        for (const p of this.pieces) {
            const s = SHAPE[p.kind], dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d > s.reach + 0.5 || p.y - y > 1.7 || p.y - y < -0.3 || p.hit < 0.25) continue;
            const nx = d > 0.01 ? dx / d : vx / v, nz = d > 0.01 ? dz / d : vz / v, into = vx * nx + vz * nz - (p.v[0] * nx + p.v[2] * nz); if (into < 0.4) continue;
            const side = (vx * nz - vz * nx) / v; p.v[0] += vx * 0.45 + nx * into * 0.65; p.v[2] += vz * 0.45 + nz * into * 0.65; p.v[1] += 0.5 + Math.min(4.2, v * 0.26);
            p.w[0] += (nz * into) * 0.75; p.w[2] += -(nx * into) * 0.75; p.w[1] += side * v * 0.9; p.hit = 0; p.calm = 0; p.awake = true; most = Math.max(most, into);
        }
        return most;
    }

    /** `at`: where the rider is, so nothing is put back before their eyes. Gives how hard something struck the floor (m/s). */
    step(dt: number, at: { x: number; y: number; z: number }): number {
        let loud = 0; for (const p of this.pieces) {
            p.hit += dt;
            if (!p.awake) { if (p.away > 0 && (p.away += dt) > 40 && (placeAt(at.y, at.z) !== placeAt(p.home.y, p.home.z) && placeAt(at.y, at.z) !== placeAt(p.y, p.z))) { reset(p); this.moved = true; } continue; }
            this.moved = true; loud = Math.max(loud, this.move(p, dt));
        }
        for (const p of this.pieces) if (p.awake) for (const o of this.pieces) if (o !== p) this.meet(p, o);
        return loud;
    }

    private move(p: Piece, dt: number): number {
        const s = SHAPE[p.kind], { v, w, q } = p, l = this.level; let loud = 0, down = 0; v[1] -= G * dt;
        const nx = p.x + v[0] * dt, nz = p.z + v[2] * dt, r = s.reach * 0.7, wall = (x: number, z: number) => l.solid(x + r * Math.sign(v[0]), z, p.y, 0.1, 0.25, true) || l.solid(x, z + r * Math.sign(v[2]), p.y, 0.1, 0.25, true);
        if (wall(nx, nz)) { const bx = !!wall(nx, p.z), bz = !!wall(p.x, nz); if (bx || !bz) { v[0] *= -0.35; w[2] *= 0.6; } if (bz || !bx) { v[2] *= -0.35; w[0] *= 0.6; } } else { p.x = nx; p.z = nz; }
        p.y += v[1] * dt; const fast = Math.hypot(...w); if (fast > 16) for (let i = 0; i < 3; i++) w[i]! *= 16 / fast;
        // round: dq = w q / 2
        const [a, b, c, d] = q, h = dt / 2; q[0] = a + h * (w[0] * d + w[1] * c - w[2] * b); q[1] = b + h * (w[1] * d + w[2] * a - w[0] * c); q[2] = c + h * (w[2] * d + w[0] * b - w[1] * a); q[3] = d - h * (w[0] * a + w[1] * b + w[2] * c); const n = 1 / Math.hypot(...q); for (let i = 0; i < 4; i++) q[i]! *= n;
        for (const t of s.pts) {
            // the corner from the middle, turned
            const tx = 2 * (q[1] * t[2] - q[2] * t[1]), ty = 2 * (q[2] * t[0] - q[0] * t[2]), tz = 2 * (q[0] * t[1] - q[1] * t[0]), x = t[0] + q[3] * tx + q[1] * tz - q[2] * ty, y = t[1] + q[3] * ty + q[2] * tx - q[0] * tz, z = t[2] + q[3] * tz + q[0] * ty - q[1] * tx;
            l.ground(p.x + x, p.z + z, p.y + y, 0.35, hit); const pen = hit.h - (p.y + y); if (!hit.b || pen <= 0) continue; down++;
            const k = 1 / Math.hypot(1, hit.gx, hit.gz), N: V3 = [-hit.gx * k, k, -hit.gz * k], ux = v[0] + w[1] * z - w[2] * y, uy = v[1] + w[2] * x - w[0] * z, uz = v[2] + w[0] * y - w[1] * x, un = ux * N[0] + uy * N[1] + uz * N[2]; p.y += pen * 0.25;
            if (un >= 0) continue; loud = Math.max(loud, -un);
            const push = (f: V3, j: number) => { for (let i = 0; i < 3; i++) v[i]! += f[i]! * j; w[0] += ((y * f[2] - z * f[1]) * j) / s.turn; w[1] += ((z * f[0] - x * f[2]) * j) / s.turn; w[2] += ((x * f[1] - y * f[0]) * j) / s.turn; }, heavy = (f: V3) => 1 + ((y * f[2] - z * f[1]) ** 2 + (z * f[0] - x * f[2]) ** 2 + (x * f[1] - y * f[0]) ** 2) / s.turn;
            const j = (-un * (un < -1 ? 1.28 : 1)) / heavy(N); push(N, j); const sx = ux - un * N[0], sy = uy - un * N[1], sz = uz - un * N[2], slip = Math.hypot(sx, sy, sz); if (slip > 1e-3) { const F: V3 = [-sx / slip, -sy / slip, -sz / slip]; push(F, Math.min(0.45 * j, slip / heavy(F))); }
        }
        if (down) for (let i = 0; i < 3; i++) { w[i]! *= 1 - 1.6 * dt; v[i]! *= 1 - 0.5 * dt; }
        p.calm = down > 1 && Math.hypot(...v) < 0.28 && Math.hypot(...w) < 0.7 ? p.calm + dt : 0; if (p.calm > 0.3) { p.awake = false; p.v = [0, 0, 0]; p.w = [0, 0, 0]; p.away = 0.001; } if (p.y < -30) reset(p); return loud;
    }

    /** One that moves against another: they part, and one that stood still goes over. */
    private meet(p: Piece, o: Piece) {
        const dx = o.x - p.x, dz = o.z - p.z, far = (SHAPE[p.kind].reach + SHAPE[o.kind].reach) * 0.88; if (Math.abs(dx) > far || Math.abs(dz) > far || Math.abs(o.y - p.y) > 0.55) return; const d = Math.hypot(dx, dz); if (d > far || d < 1e-4) return;
        const nx = dx / d, nz = dz / d, into = (p.v[0] - o.v[0]) * nx + (p.v[2] - o.v[2]) * nz; if (!o.awake && into < 0.5) { p.x -= nx * (far - d) * 0.1; p.z -= nz * (far - d) * 0.1; return; }
        const part = (far - d) * 0.15; p.x -= nx * part; p.z -= nz * part; o.x += nx * part; o.z += nz * part; if (into <= 0) return; const j = into * 0.6;
        p.v[0] -= nx * j; p.v[2] -= nz * j; o.v[0] += nx * j; o.v[2] += nz * j; o.v[1] += j * 0.25; o.w[0] += nz * j * 1.1; o.w[2] -= nx * j * 1.1; if (!o.awake) { o.awake = true; o.calm = 0; }
    }
}
