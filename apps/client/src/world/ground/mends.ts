// Where a street has been dug up and mended: straight cuts across it to a house, a square round a manhole cover, a stretch
// of a lane laid anew, each with the joint of tar round it; and old cracks filled with tar. Laid on the asphalt in the
// tile's markings mesh (layMends.ts), and between the towns in the cell's roads (light/roads.ts). Where they are follows from the street alone. Pure, no three.
import { hashString } from '@elmhood/protocol';
import type { XZ } from '@elmhood/town-kit';
import type { Poly } from './cut.ts';
import type { Street } from './iron.ts';
import { rng } from '../nature/rand.ts';

export type Mend = { k: 'cut' | 'lane' | 'cover'; p: XZ; t: XZ; /** half as long along the street, half as wide across it */ hu: number; hv: number; /** how newly it was laid: 0 as the street itself, 1 nearly black */ dark: number; /** long ago: its joint has greyed too, only a little darker than itself */ old?: boolean };
export type Crack = { pts: XZ[] };
export type MendedStreet = Street & { /** lines are painted along its middle and its edges */ lined?: boolean; /** a road out in the country: no pipes under it, so nothing dug across it, but frost: it cracks along its edges and has long pieces laid anew */ country?: boolean };

/** The tar's colour, and the newest asphalt's; how rough the tar is, and what is laid anew. */
export const TAR = '#504e4c', NEW = '#484746', TAR_ROUGH = 0.7, NEW_ROUGH = 0.9;
/** About so far apart (m), and on a country road, so wide a joint, and so far from the kerb. */
const EVERY = 13, COUNTRY = 17, JOINT = 0.028, ASKEW = 0.09, KERB = 0.12, EDGE_LINE = 0.45;
/** 0..1 for the n-th place of a street (through `rng`: strings that differ in one letter have hashes that are near each other). */
const num = (n: string | number, what: string, street: string) => rng(hashString(`${n}${what}${street}`))();

/** How newly something was laid, by its chance: most of it long ago, paled to nearly the street's own grey, its joint worn; one in four not. */
const OLD = 0.74;
const laid = (c: number) => (c < OLD ? { dark: 0.06 + 0.26 * (c / OLD), old: true } : { dark: 0.42 + 0.36 * ((c - OLD) / (1 - OLD)), old: false });

/** What has been mended in `s`, for whole streets: a place is told by how far along it is, and those outside `free` are left out. `covers`: the manhole covers in it. */
export function mendsOf(s: MendedStreet, covers: readonly { p: XZ; t: XZ }[], free: (p: XZ) => boolean): { mends: Mend[]; cracks: Crack[] } {
    const mends: Mend[] = [], cracks: Crack[] = [], half = s.width / 2 - (s.lined ? EDGE_LINE : KERB), every = s.country ? COUNTRY : EVERY;
    /** the whole of it is on this street's own asphalt */
    const fits = (m: Mend) => [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => free([m.p[0] + m.t[0] * m.hu * i - m.t[1] * m.hv * j, m.p[1] + m.t[1] * m.hu * i + m.t[0] * m.hv * j])));
    for (const c of covers) {
        const r = num(`${Math.round(c.p[0])},${Math.round(c.p[1])}`, 'cover', s.edge), m: Mend = { k: 'cover', p: c.p, t: c.t, hu: 0.65 + 0.25 * r, hv: 0.65, ...laid(num(`${Math.round(c.p[0])},${Math.round(c.p[1])}`, 'age', s.edge)) };
        if (r < 0.55 && fits(m)) mends.push(m);
    }
    let left = every * (0.2 + 0.8 * num(0, 'mend', s.edge)), n = 0;
    for (let i = 0; i + 1 < s.pts.length; i++) {
        const [ax, az] = s.pts[i]!, [bx, bz] = s.pts[i + 1]!, L = Math.hypot(bx - ax, bz - az);
        if (L < 0.01) continue;
        const t: XZ = [(bx - ax) / L, (bz - az) / L];
        const at = (u: number, v: number): XZ => [ax + t[0] * u - t[1] * v, az + t[1] * u + t[0] * v];
        for (; left <= L; left += every * (0.5 + num(n, 'gap', s.edge)), n++) {
            const what = num(n, 'what', s.edge), r = s.country ? 0.38 + 0.6 * what : what, a = num(n, 'long', s.edge), { dark, old } = s.country ? { dark: 0.09 + 0.18 * num(n, 'dark', s.edge), old: true } : laid(num(n, 'dark', s.edge)), side = num(n, 'side', s.edge) < 0.5 ? -1 : 1;
            // a piece as long as this stretch has room for: on the next one it would lie askew
            const room = Math.min(left, L - left);
            if (r < 0.3) {
                // across: to the middle, or from kerb to kerb where no line is painted
                const whole = !s.lined && a > 0.45, hv = whole ? half : (half - 0.15) / 2;
                add({ k: 'cut', p: at(left, whole ? 0 : side * (half - hv)), t, hu: 0.35 + 0.3 * a, hv, dark, old }, room);
            } else if (r < 0.62) {
                const hv = Math.min(0.5 + 0.7 * num(n, 'wide', s.edge), (half - 0.3) / 2), hu = Math.min((s.country ? 2 : 1) + 4 * a * a, room);
                add({ k: 'lane', p: at(left, side * (half - hv - (a < 0.5 ? 0 : (half - 0.2 - 2 * hv) * a * 0.8))), t, hu, hv, dark, old }, room);
            } else if (r < 0.88 || s.country) {
                // a crack wanders along, now and then a little across
                const long = 3 + 7 * a, from = side * half * (s.country ? 0.55 + 0.35 * num(n, 'from', s.edge) : 0.25 + 0.5 * num(n, 'from', s.edge)), pts: XZ[] = [];
                let v = from;
                for (let k = 0; k * 0.45 <= long; k++) {
                    const u = left - long / 2 + k * 0.45;
                    v += (num(`${n},${k}`, 'way', s.edge) - 0.5) * 0.3;
                    const p = at(u, v);
                    if (u < 0 || u > L || Math.abs(v) > half - 0.1 || !free(p)) { if (pts.length) break; continue; }
                    pts.push(p);
                }
                if (pts.length > 3) cracks.push({ pts });
            }
        }
        left -= L;
    }
    // a crack ends where the street has been laid anew
    const whole = (p: XZ) => !mends.some((m) => { const x = p[0] - m.p[0], z = p[1] - m.p[1]; return Math.abs(x * m.t[0] + z * m.t[1]) < m.hu && Math.abs(z * m.t[0] - x * m.t[1]) < m.hv; });
    return { mends, cracks: cracks.map(({ pts }) => { const i = pts.findIndex((p) => !whole(p)); return { pts: i < 0 ? pts : pts.slice(0, i) }; }).filter((c) => c.pts.length > 3) };

    function add(m: Mend, room: number) {
        if (m.hu > room || m.hv < 0.3 || !fits(m)) return;
        // (none over another)
        if (mends.some((o) => Math.hypot(o.p[0] - m.p[0], o.p[1] - m.p[1]) < Math.hypot(o.hu, o.hv) + Math.hypot(m.hu, m.hv))) return;
        mends.push(m);
    }
}

/** The flat pieces a mend is laid of, `new` telling how newly (none: of tar, as a joint is until it is `old`). The joint lies beside what it goes round, not under it, so nothing lies on anything. */
export function mendPieces(m: Mend): { poly: Poly; new?: number }[] {
    const { hu, hv } = m, r = rng(hashString(`${m.p[0].toFixed(1)},${m.p[1].toFixed(1)}`));
    // sawn by hand: each side a little askew, inwards
    const [a, b, c, d] = [r(), r(), r(), r()].map((q) => q * ASKEW), askew = (u: number, v: number): XZ => {
        const x = u / hu, y = v / hv;
        return [u - Math.max(0, x) * (y > 0 ? a! : 0) + Math.max(0, -x) * (y > 0 ? 0 : b!), v - Math.max(0, y) * (x > 0 ? c! : 0) + Math.max(0, -y) * (x > 0 ? 0 : d!)];
    };
    const box = (u0: number, u1: number, v0: number, v1: number): Poly => ([[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as const).map(([p, q]) => { const [u, v] = askew(p, q); return [m.p[0] + m.t[0] * u - m.t[1] * v, 0, m.p[1] + m.t[1] * u + m.t[0] * v]; });
    const i = hu - JOINT, j = hv - JOINT;
    return [{ poly: box(-i, i, -j, j), new: m.dark }, ...[box(-hu, hu, -hv, -j), box(-hu, hu, j, hv), box(-hu, -i, -j, j), box(i, hu, -j, j)].map((poly) => (m.old ? { poly, new: m.dark + 0.2 } : { poly }))];
}

/** How far a crack's colour is from the street's own to the tar's: earth and grit lie in it. */
export const CRACK = 0.62;
/** Each step of a crack in so many, bent so far aside (m); half as wide at its narrowest and its widest. */
const BITS = 3, BENT = 0.045, HAIR = 0.0025, WIDE = 0.0095;

/** A crack's: a strip that is crooked in the small, now a hair and now a finger wide, and tapers to its ends; a long one has a side crack. */
export function crackPieces({ pts }: Crack): Poly[] {
    const r = rng(hashString(`${pts[0]![0].toFixed(1)},${pts[0]![1].toFixed(1)}`)), out: Poly[] = [];
    const strip = (line: readonly XZ[], wide: number) => {
        const w = line.map((_, i) => (i === 0 || i === line.length - 1 ? 0.001 : HAIR + (wide - HAIR) * r() * Math.min(1, i / 4, (line.length - 1 - i) / 4)));
        const n = line.map((_, i): XZ => { const p = line[Math.max(0, i - 1)]!, q = line[Math.min(line.length - 1, i + 1)]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; });
        const at = (i: number, k: number): number[] => [line[i]![0] + n[i]![0] * w[i]! * k, 0, line[i]![1] + n[i]![1] * w[i]! * k];
        for (let i = 0; i + 1 < line.length; i++) out.push([at(i, -1), at(i, 1), at(i + 1, 1), at(i + 1, -1)]);
    };
    const fine = pts.flatMap((p, i): XZ[] => {
        const q = pts[i + 1];
        if (!q) return [p];
        const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz) || 1;
        return Array.from({ length: BITS }, (_, k): XZ => { const u = k / BITS, off = k ? (r() - 0.5) * 2 * BENT : 0; return [p[0] + dx * u - (dz / L) * off, p[1] + dz * u + (dx / L) * off]; });
    });
    strip(fine, WIDE);
    if (pts.length > 9) {
        // off to the side it turns to anyway, shorter and thinner
        const k = Math.floor(pts.length * (0.35 + 0.3 * r())), [ax, az] = pts[k]!, [bx, bz] = pts[k + 1]!, L = Math.hypot(bx - ax, bz - az) || 1, s = r() < 0.5 ? 1 : -1, side: XZ[] = [pts[k]!];
        for (let i = 1, a = 0.7; i <= 5; i++, a += (r() - 0.5) * 0.7) { const [x, z] = side[i - 1]!, c = Math.cos(a), t = Math.sin(a) * s, ux = (bx - ax) / L, uz = (bz - az) / L; side.push([x + (ux * c - uz * t) * 0.16, z + (uz * c + ux * t) * 0.16]); }
        strip(side, WIDE * 0.6);
    }
    return out;
}
