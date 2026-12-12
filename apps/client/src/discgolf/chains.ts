// A basket's chains, and a disc among them (docs/design/games.md, "The basket"). Every strand is a
// row of links hanging from the rack to a ring on the pole, each link as heavy as it really is, and
// the disc a stiff plate: what the disc hits it pushes away and is slowed by, so nothing here says
// "caught". A putt is when the chains and the pole have taken its speed and it has dropped into the
// tray; too hard off the middle it goes through, off the rim or the band it falls outside.
//
// Position based (small steps, one pass of the constraints each): stable whatever hits it. Pure and
// deterministic: from chains at rest the same throw ends the same way on every client. Lengths in
// metres from the foot of the pole.
import { BASKET as B } from '@elmhood/town-kit';

const G = 9.81;
/** Steps a physics tick is cut into; a disc faster than FAST (m/s) gets more. */
const SUB = 8, SUB_FAST = 14, FAST = 14;
/** The disc: radius and half its thickness (m), mass (kg), and its inertia about any axis (kg m²):
 *  more than a still plate's, since a spinning disc doesn't tip so easily. */
export const DISC_R = 0.105, DISC_H = 0.011;
const DISC_M = 0.175, DISC_I = 0.0016;
/** A link (kg): 5 mm long-link chain is about half a kilo a metre. Half its width (m). */
const LINK_M = 0.0175, LINK_R = 0.008;
/** The links rubbing against each other takes this share of their speed a second, more when slow. */
const RUB = 1.1, RUB_SLOW = 4;
/** How much a disc grips what it slides along: chains, the tray and the rack. */
const GRIP_CHAIN = 0.35, GRIP = 0.3;
/** How much of its speed straight at steel a disc gets back. */
const BOUNCE = 0.28;
/** Still: slower than this (m/s, rad/s) for STILL_FOR seconds; given up as lying still after MOST s. */
const STILL = 0.07, STILL_W = 0.9, STILL_FOR = 0.25, MOST = 3.5;
/** Chains slower than this (m/s) for half a second sleep. */
const CALM = 0.012;
const N_OUT = B.outer.links + 1, N_IN = B.inner.links + 1;
export const STRANDS = B.strands * 2;
/** All strands' nodes, the outer tier's first; a strand's first node is at the rack, its last at the pole. */
export const NODES = B.strands * (N_OUT + N_IN);
export const strandStart = (s: number) => (s < B.strands ? s * N_OUT : B.strands * N_OUT + (s - B.strands) * N_IN);
export const strandLinks = (s: number) => (s < B.strands ? B.outer.links : B.inner.links);
/** Which way round the pole a strand hangs (radians): the inner tier between the outer's. */
export const strandAngle = (s: number) => ((s < B.strands ? s : s - B.strands + 0.5) / B.strands) * Math.PI * 2;

/** A disc among the chains: its middle, its speed, the way its top faces, how it turns. */
export type Plate = {
    x: number; y: number; z: number; vx: number; vy: number; vz: number;
    nx: number; ny: number; nz: number; wx: number; wy: number; wz: number;
    /** it has hit something; seconds it has been here, and lain still */
    hit: boolean; t: number; still: number;
};

const ring = (r: number, y: number, n: number) => Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * Math.PI * 2), y, r * Math.sin((i / n) * Math.PI * 2)] as const);
/** The steel a disc can lie on or catch its face on: the tray's rim, the band's edges. */
const EDGES = [...ring(B.rimR, B.rim, 28), ...ring(B.bandR, B.band0, 24), ...ring(B.bandR, B.band1, 24)];
/** Points round a disc's edge that meet walls and floors. */
const ROUND = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2), Math.sin((i / 16) * Math.PI * 2)] as const);

/** The chains at rest, worked out once: every basket starts from it. */
let rest: Float64Array | null = null;
/** Lets one strand of each tier hang still and turns it round the pole for the others. */
function hang(): Float64Array {
    const c = new Chains(true), out = c.p.slice();
    for (let i = 0; i < 900; i++) c.tick(1 / 60, null);
    for (let s = 0; s < STRANDS; s++) {
        const from = s < B.strands ? 0 : B.strands, a = strandAngle(from), b = strandAngle(s);
        for (let i = 0; i <= strandLinks(s); i++) {
            const o = (strandStart(from) + i) * 3, t = (strandStart(s) + i) * 3;
            const r = c.p[o]! * Math.cos(a) + c.p[o + 2]! * Math.sin(a);
            out[t] = r * Math.cos(b); out[t + 1] = c.p[o + 1]!; out[t + 2] = r * Math.sin(b);
        }
    }
    return out;
}

export class Chains {
    /** x, y, z of every node */
    readonly p = new Float64Array(NODES * 3);
    private readonly q = new Float64Array(NODES * 3);   // where they were a step ago
    private readonly v = new Float64Array(NODES * 3);
    /** 1 / mass; 0 for the two ends */
    private readonly w = new Float64Array(NODES);
    private calm = 1;
    /** goes up whenever the links have moved */
    version = 0;
    /** how hard the chains were hit in the last tick (kg m/s), for whoever makes their sound */
    struck = 0;
    /** over 0: a disc was among them this many ticks ago or less (whoever flies it ticks them) */
    disc = 0;
    // the hardest knock against steel in a step: which way, where, how fast
    private kn = [0, 0, 0, 0, 0, 0, 0];

    /** `one`: only the first strand of each tier moves (hang) */
    constructor(private one = false) {
        for (let s = 0; s < STRANDS; s++) {
            const a = strandAngle(s), c = Math.cos(a), z = Math.sin(a), t = s < B.strands ? B.outer : B.inner, at = strandStart(s);
            for (let i = 0; i <= t.links; i++) {
                const k = i / t.links, r = t.r + (t.endR - t.r) * k, o = (at + i) * 3;
                this.p[o] = c * r; this.p[o + 1] = t.y + (t.endY - t.y) * k; this.p[o + 2] = z * r;
                this.w[at + i] = i === 0 || i === t.links ? 0 : 1 / LINK_M;
            }
        }
        if (one) { this.calm = 0; return; }
        rest ??= hang();
        this.reset();
    }

    /** Hangs still. */
    reset() { this.p.set(rest!); this.q.set(rest!); this.v.fill(0); this.calm = 1; this.struck = 0; this.disc = 0; this.version++; }
    get awake() { return this.calm < 0.5; }

    /** Somebody bumped the basket: the links get a shove that way (m/s), each a little differently. */
    shove(vx: number, vz: number) {
        for (let i = 0; i < NODES; i++) {
            if (!this.w[i]) continue;
            const k = 0.55 + 0.45 * Math.sin(i * 12.9898);
            this.v[i * 3] += vx * k; this.v[i * 3 + 2] += vz * k;
        }
        this.calm = 0;
    }

    /** One physics tick, with the disc among the chains if there is one. */
    tick(dt: number, d: Plate | null) {
        this.struck = 0;
        if (d) this.disc = 2;
        if (!d && !this.awake) return;
        const n = d && d.vx * d.vx + d.vy * d.vy + d.vz * d.vz > FAST * FAST ? SUB_FAST : SUB;
        let fastest = 0;
        for (let i = 0; i < n; i++) fastest = this.sub(dt / n, d);
        this.calm = fastest < CALM && (!d || !d.hit) ? this.calm + dt : 0;
        this.version++;
        if (!d) return;
        d.t += dt;
        const slow = d.vx * d.vx + d.vy * d.vy + d.vz * d.vz < STILL * STILL && d.wx * d.wx + d.wy * d.wy + d.wz * d.wz < STILL_W * STILL_W;
        d.still = slow && d.hit ? d.still + dt : 0;
    }

    private sub(h: number, d: Plate | null): number {
        const { p, q, v } = this, next = this.one ? B.strands : 1;
        let px = 0, py = 0, pz = 0, ox = 0, oy = 0, oz = 0;
        if (d) {
            d.vy -= G * h;
            px = d.x; py = d.y; pz = d.z; ox = d.nx; oy = d.ny; oz = d.nz;
            d.x += d.vx * h; d.y += d.vy * h; d.z += d.vz * h;
            turn(d, d.wx * h, d.wy * h, d.wz * h);
            this.kn[6] = 0;
            this.steel(d, h);
        }
        const min = B.poleR + LINK_R, min2 = min * min;
        let fastest = 0;
        for (let s = 0; s < STRANDS; s += next) {
            const a = strandStart(s), b = a + strandLinks(s);
            for (let i = a + 1, o = i * 3; i < b; i++, o += 3) {
                v[o + 1] -= G * h;
                q[o] = p[o]; q[o + 1] = p[o + 1]; q[o + 2] = p[o + 2];
                p[o] += v[o] * h; p[o + 1] += v[o + 1] * h; p[o + 2] += v[o + 2] * h;
            }
            if (d) for (let i = a; i < b; i++) this.meet(d, i, h);
            // each link as long as it is: down the strand, and up it
            for (let i = a; i < b; i++) this.link(i);
            for (let i = b - 1; i >= a; i--) this.link(i);
            for (let i = a + 1; i < b; i++) {
                const o = i * 3, r2 = p[o] * p[o] + p[o + 2] * p[o + 2];
                if (r2 < min2 && r2 > 1e-12) { const k = min / Math.sqrt(r2); p[o] *= k; p[o + 2] *= k; }
            }
            for (let i = a + 1, o = i * 3; i < b; i++, o += 3) {
                const x = (p[o] - q[o]) / h, y = (p[o + 1] - q[o + 1]) / h, z = (p[o + 2] - q[o + 2]) / h, l = Math.sqrt(x * x + y * y + z * z);
                const k = 1 - Math.min(0.5, (RUB + RUB_SLOW / (1 + l * 8)) * h);
                v[o] = x * k; v[o + 1] = y * k; v[o + 2] = z * k;
                if (l > fastest) fastest = l;
            }
        }
        if (d) {
            d.vx = (d.x - px) / h; d.vy = (d.y - py) / h; d.vz = (d.z - pz) / h;
            // how it turned: from the old top to the new (its own spin doesn't show)
            d.wx = (oy * d.nz - oz * d.ny) / h; d.wy = (oz * d.nx - ox * d.nz) / h; d.wz = (ox * d.ny - oy * d.nx) / h;
            const k = 1 - 1.5 * h;
            d.wx *= k; d.wy *= k; d.wz *= k;
            const [nx, ny, nz, rx, ry, rz, into] = this.kn as [number, number, number, number, number, number, number];
            if (into > 0.6) {
                // off steel it bounces a little
                const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx;
                const j = (into * BOUNCE) / (1 / DISC_M + (cx * cx + cy * cy + cz * cz) / DISC_I);
                d.vx += (nx * j) / DISC_M; d.vy += (ny * j) / DISC_M; d.vz += (nz * j) / DISC_M;
                d.wx += (cx * j) / DISC_I; d.wy += (cy * j) / DISC_I; d.wz += (cz * j) / DISC_I;
            }
        }
        return fastest;
    }

    private link(i: number) {
        const { p, w } = this, a = i * 3, b = a + 3, wa = w[i], wb = w[i + 1];
        const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], l = Math.sqrt(x * x + y * y + z * z);
        // a chain pulls but doesn't push: links fold up a little into each other
        const c = l > B.pitch ? l - B.pitch : l < B.pitch * 0.8 ? l - B.pitch * 0.8 : 0;
        if (c === 0 || l < 1e-9) return;
        const k = c / (l * (wa + wb));
        p[a] += x * k * wa; p[a + 1] += y * k * wa; p[a + 2] += z * k * wa;
        p[b] -= x * k * wb; p[b + 1] -= y * k * wb; p[b + 2] -= z * k * wb;
    }

    /** The disc against the link from node `i` to the next: both give way, by their weights. */
    private meet(d: Plate, i: number, h: number) {
        const { p, q, w } = this, a = i * 3, b = a + 3;
        const ax = p[a] - d.x, ay = p[a + 1] - d.y, az = p[a + 2] - d.z;
        if (ax * ax + ay * ay + az * az > 0.0256) return;        // 0.16 m: no part of it can touch
        const bx = p[b] - d.x, by = p[b + 1] - d.y, bz = p[b + 2] - d.z;
        const da = ax * d.nx + ay * d.ny + az * d.nz, db = bx * d.nx + by * d.ny + bz * d.nz;
        // where along the link it is nearest the disc's plane
        const t = da * db < 0 ? da / (da - db) : Math.abs(da) < Math.abs(db) ? 0 : 1;
        const x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t, off = da + (db - da) * t;
        const c = touch(d, x, y, z, off, LINK_R, da * db < 0);
        if (!c) return;
        const [nx, ny, nz, deep] = c;
        const wa = w[i] * (1 - t) * (1 - t), wb = w[i + 1] * t * t;
        const cx = y * nz - z * ny, cy = z * nx - x * nz, cz = x * ny - y * nx;
        const wd = 1 / DISC_M + (cx * cx + cy * cy + cz * cz) / DISC_I, sum = wa + wb + wd;
        const l = deep / sum;
        // the normal points from the disc to the link: the link goes that way, the disc the other
        shift(d, x, y, z, -nx * l, -ny * l, -nz * l);
        const ka = w[i] * (1 - t) * l, kb = w[i + 1] * t * l;
        p[a] += nx * ka; p[a + 1] += ny * ka; p[a + 2] += nz * ka;
        p[b] += nx * kb; p[b + 1] += ny * kb; p[b + 2] += nz * kb;
        this.struck += l / h;
        // and they drag on each other where they slide
        let sx = (p[a] - q[a]) * (1 - t) + (p[b] - q[b]) * t - d.vx * h, sy = (p[a + 1] - q[a + 1]) * (1 - t) + (p[b + 1] - q[b + 1]) * t - d.vy * h, sz = (p[a + 2] - q[a + 2]) * (1 - t) + (p[b + 2] - q[b + 2]) * t - d.vz * h;
        const sn = sx * nx + sy * ny + sz * nz;
        sx -= sn * nx; sy -= sn * ny; sz -= sn * nz;
        const sl = Math.sqrt(sx * sx + sy * sy + sz * sz);
        if (sl > 1e-9) { const g = Math.min(1, (GRIP_CHAIN * deep) / sl) / sum; shift(d, x, y, z, sx * g, sy * g, sz * g); }
        d.hit = true;
        this.calm = 0;
    }

    /** The disc against what doesn't give way: the pole, the tray, the band and the rack. */
    private steel(d: Plate, h: number) {
        const { x, y, z } = d;
        // the pole: where it meets the disc's plane, or level with the disc's middle when that stands on edge
        if (x * x + z * z < 0.0225 && y < B.top + DISC_R) {
            const py = Math.min(B.top, Math.max(0, Math.abs(d.ny) > 0.3 ? y + (x * d.nx + z * d.nz) / d.ny : y));
            const rx = -x, ry = py - y, rz = -z, c = touch(d, rx, ry, rz, rx * d.nx + ry * d.ny + rz * d.nz, B.poleR, py < B.top);
            if (c) this.knock(d, rx, ry, rz, -c[0], -c[1], -c[2], c[3], h);
        }
        // the rim and the band's edges under, over or against it
        for (const [ex, ey, ez] of EDGES) {
            const rx = ex - d.x, ry = ey - d.y, rz = ez - d.z;
            if (rx * rx + ry * ry + rz * rz > 0.0144) continue;
            const c = touch(d, rx, ry, rz, rx * d.nx + ry * d.ny + rz * d.nz, 0.004, false);
            if (c) this.knock(d, rx, ry, rz, -c[0], -c[1], -c[2], c[3], h);
        }
        // its edge against the walls and the floors, on the side its middle is
        let ux = d.ny, uy = -d.nx, uz = 0;                        // across the top: any way square to it
        if (ux * ux + uy * uy < 1e-4) { ux = 0; uy = d.nz; uz = -d.ny; }
        const ul = Math.sqrt(ux * ux + uy * uy + uz * uz);
        ux /= ul; uy /= ul; uz /= ul;
        const wx = d.ny * uz - d.nz * uy, wy = d.nz * ux - d.nx * uz, wz = d.nx * uy - d.ny * ux;
        const mid = Math.sqrt(d.x * d.x + d.z * d.z), my = d.y;
        for (const [c, s] of ROUND) {
            const rx = (ux * c + wx * s) * DISC_R, ry = (uy * c + wy * s) * DISC_R, rz = (uz * c + wz * s) * DISC_R;
            const X = d.x + rx, Y = d.y + ry, Z = d.z + rz, r = Math.sqrt(X * X + Z * Z);
            if (r > 1e-6) {
                const ox = X / r, oz = Z / r;
                if (Y > B.floor && Y < B.rim) {
                    const wall = B.floorR + ((B.rimR - B.floorR) * (Y - B.floor)) / (B.rim - B.floor);
                    if (mid < wall && r > wall - 0.004) this.knock(d, rx, ry, rz, -ox, 0, -oz, r - wall + 0.004, h);
                    else if (mid >= wall && r < wall + 0.004) this.knock(d, rx, ry, rz, ox, 0, oz, wall + 0.004 - r, h);
                } else if (Y > B.band0 && Y < B.band1) {
                    if (mid < B.bandR && r > B.bandR) this.knock(d, rx, ry, rz, -ox, 0, -oz, r - B.bandR, h);
                    else if (mid >= B.bandR && r < B.bandR) this.knock(d, rx, ry, rz, ox, 0, oz, B.bandR - r, h);
                }
            }
            if (r < B.floorR + 0.02) this.slab(d, rx, ry, rz, Y, my, B.floor, h);
            if (r < B.bandR) this.slab(d, rx, ry, rz, Y, my, B.rack, h);
        }
    }

    /** A level of wires the disc lies on, or comes up under. */
    private slab(d: Plate, rx: number, ry: number, rz: number, y: number, mid: number, at: number, h: number) {
        const t = DISC_H + 0.003;
        if (mid > at && y < at + t) { if (at + t - y < 0.08) this.knock(d, rx, ry, rz, 0, 1, 0, at + t - y, h); }
        else if (mid < at && y > at - t && y - at + t < 0.08) this.knock(d, rx, ry, rz, 0, -1, 0, y - at + t, h);
    }

    /** Moves the disc out of steel: at (rx, ry, rz) from its middle, `deep` along the unit normal. */
    private knock(d: Plate, rx: number, ry: number, rz: number, nx: number, ny: number, nz: number, deep: number, h: number) {
        if (deep <= 0) return;
        const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx;
        const wd = 1 / DISC_M + (cx * cx + cy * cy + cz * cz) / DISC_I;
        // how the point moves, for the bounce and the drag
        const vx = d.vx + d.wy * rz - d.wz * ry, vy = d.vy + d.wz * rx - d.wx * rz, vz = d.vz + d.wx * ry - d.wy * rx, vn = vx * nx + vy * ny + vz * nz;
        if (-vn > this.kn[6]!) this.kn = [nx, ny, nz, rx, ry, rz, -vn];
        shift(d, rx, ry, rz, (nx * deep) / wd, (ny * deep) / wd, (nz * deep) / wd);
        const tx = (vx - vn * nx) * h, ty = (vy - vn * ny) * h, tz = (vz - vn * nz) * h, tl = Math.sqrt(tx * tx + ty * ty + tz * tz);
        if (tl > 1e-9) { const g = -Math.min(1, (GRIP * deep) / tl) / wd; shift(d, rx, ry, rz, tx * g, ty * g, tz * g); }
        d.hit = true;
    }
}

/** Whether something `thick` (m) round at (x, y, z) from the disc's middle, `off` over its plane,
 *  is in it, and the shortest way out: the unit way from the disc, how deep. `through`: it goes
 *  through the plane, so only sideways is out. */
function touch(d: Plate, x: number, y: number, z: number, off: number, thick: number, through: boolean): [number, number, number, number] | null {
    const up = DISC_H + thick - Math.abs(off);
    if (up <= 0) return null;
    const ix = x - off * d.nx, iy = y - off * d.ny, iz = z - off * d.nz, r = Math.sqrt(ix * ix + iy * iy + iz * iz);
    const out = DISC_R + thick - r;
    if (out <= 0) return null;
    if ((through || out < up) && r > 1e-6) return [ix / r, iy / r, iz / r, out];
    const s = off < 0 ? -1 : 1;
    return [d.nx * s, d.ny * s, d.nz * s, up];
}

/** Turns the disc by a small rotation (radians about x, y, z). */
function turn(d: Plate, ax: number, ay: number, az: number) {
    const x = d.nx + ay * d.nz - az * d.ny, y = d.ny + az * d.nx - ax * d.nz, z = d.nz + ax * d.ny - ay * d.nx;
    const l = Math.sqrt(x * x + y * y + z * z);
    d.nx = x / l; d.ny = y / l; d.nz = z / l;
}

/** A push (kg m) on the disc at (rx, ry, rz) from its middle: it moves and turns. */
function shift(d: Plate, rx: number, ry: number, rz: number, px: number, py: number, pz: number) {
    d.x += px / DISC_M; d.y += py / DISC_M; d.z += pz / DISC_M;
    turn(d, (ry * pz - rz * py) / DISC_I, (rz * px - rx * pz) / DISC_I, (rx * py - ry * px) / DISC_I);
}

/** Has it come to lie still? */
export const settled = (d: Plate) => d.still > STILL_FOR || d.t > MOST;
/** Does it lie where it counts: in the tray or held by the chains (on top of the rack doesn't). */
export const holed = (d: Plate) => d.y > B.floor - 0.03 && d.y < B.band0 && Math.sqrt(d.x * d.x + d.z * d.z) < B.rimR;
