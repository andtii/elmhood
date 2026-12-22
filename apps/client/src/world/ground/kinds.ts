// What a tile's carriageways are laid with where streets of different kinds meet: a paved street's stones and the
// asphalt of a lane out of it. The carriageway's own field (field.ts) gives each square metre to the street it is
// deepest in, so at a junction each of the two had half, in steps of a metre, with asphalt out to the middle of the
// paved street. Here each kind has a field of its own, whose zero line is the edge between them: the street that
// goes on through a junction is laid whole, and the lane that ends there begins at its edge. Where none goes on, the kind
// most of them have does; a street that changes kind does it straight across. Pure, tested.
import type { XZ } from '@elmhood/town-kit';
import { CUT, Field, type Cap } from './field.ts';
import type { Info } from './carriageway.ts';

/** 1 gravel, 2 stone (carriageway.ts `cls`); what is neither is asphalt, 0. */
const KINDS = [2, 1] as const;
/** How far from a junction the street through it is laid once more, over the lanes that end there (m). */
const OVER = 9;
/** The carriageway's round corners and filled gaps are no street's own: within this of a paved or gravel street (m) they
 *  are laid as it is, where the asphalt is farther off by SHY; else they are asphalt. */
const CLAIM = 2, SHY = 0.75;

export type KindInput = {
    drive: Info[];
    /** whether two owners are the same street (a lot's or a strip's: with any) */
    compat(a: number, b: number): boolean;
    /** car parks, yards and aprons: asphalt or gravel */
    lots: { ring: XZ[]; holes?: XZ[][]; cls: number }[];
    /** paving at the street's level (frontage.ts, gaps.ts): what the street it belongs to is laid with */
    strips: { ring: XZ[]; holes?: XZ[][]; cls: number; owner: number }[];
    /** the corners' radius, as the carriageway's */
    fillet: number;
};

/** Which of two streets lies over the other where they only cross: the bigger. */
const RANK: Record<string, number> = { service: 0, living_street: 1, residential: 2, road: 2, unclassified: 3, tertiary: 4, secondary: 5, primary: 6, trunk: 7, motorway: 8 };
const rank = (d: Info) => RANK[d.r.kind.replace('_link', '')] ?? 2;

/** The first `far` metres of a line, from its one end. */
function start(pts: XZ[], far: number): XZ[] {
    const out = [pts[0]!];
    for (let i = 1, left = far; i < pts.length; i++) {
        const a = pts[i - 1]!, b = pts[i]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L >= left) { out.push([a[0] + (b[0] - a[0]) * left / L, a[1] + (b[1] - a[1]) * left / L]); break; }
        out.push(b); left -= L;
    }
    return out;
}

/** A field per kind there is beside asphalt (mergedTriangles' `finer`), or undefined where all is one kind. */
export function kindFields(f: Field, inp: KindInput): { kind: number; at: Float32Array }[] | undefined {
    const { drive, compat } = inp, size = f.n - 1;
    const has = new Set([...drive.map((d) => d.cls), ...inp.strips.map((s) => s.cls), ...inp.lots.map((a) => a.cls)]);
    if (has.size < 2) return undefined;
    const kinds = KINDS.filter((k) => has.has(k));
    // each kind joined with round corners as the carriageway is, and taken out of the others (asphalt's: only to see how far off it is)
    const fields = [...kinds, 0].map((kind) => ({ kind, of: new Field(f.minX, f.minZ, size, compat, inp.fillet) }));
    const lay = (cls: number, owner: number, stamp: (to: Field, owner: number) => void) => { for (const { kind, of } of fields) stamp(of, kind === cls ? owner : CUT); };
    const band = (d: Info, pts: XZ[], a: Cap, b: Cap) => lay(d.cls, d.i, (to, o) => to.stampBand(pts, -d.r.width / 2, d.r.width / 2, o, a, b));

    // asphalt matters only where it may meet another kind
    const box = (pts: XZ[], by: number) => [Math.min(...pts.map((p) => p[0])) - by, Math.min(...pts.map((p) => p[1])) - by, Math.max(...pts.map((p) => p[0])) + by, Math.max(...pts.map((p) => p[1])) + by] as const;
    const others = [...drive.filter((d) => d.cls).map((d) => box(d.r.pts, d.r.width / 2 + inp.fillet + 1)), ...[...inp.strips, ...inp.lots].filter((q) => q.cls).map((q) => box(q.ring, CLAIM + 1))];
    const near = (pts: XZ[], by: number) => { const b = box(pts, by); return others.some((o) => o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1]); };

    // the streets' ends, by where they are
    const key = (p: XZ) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
    const ends = new Map<string, { d: Info; pts: XZ[] }[]>();
    for (const d of drive) for (const pts of [d.r.pts, [...d.r.pts].reverse()]) {
        const k = key(pts[0]!), l = ends.get(k);
        if (l) l.push({ d, pts }); else ends.set(k, [{ d, pts }]);
    }
    /** the same street goes on there, laid with the same */
    const goesOn = (d: Info, at: { d: Info }[]) => at.some((o) => o.d !== d && o.d.cls === d.cls && compat(o.d.i, d.i));
    const cap = (d: Info, p: XZ): Cap => (goesOn(d, ends.get(key(p)) ?? []) ? 'round' : 'flat');

    const lot = (a: KindInput['lots'][0]) => lay(a.cls, drive.length, (to, o) => to.stampPolygon(a.ring, a.holes, o));
    for (const a of inp.lots) if (!a.cls && near(a.ring, 0)) lot(a);
    for (const s of inp.strips) if (s.cls || near(s.ring, 0)) lay(s.cls, s.owner, (to, o) => to.stampPolygon(s.ring, s.holes, o));
    for (const a of inp.lots) if (a.cls) lot(a); // seen to be gravel: over the paving worked out for the street
    for (const d of [...drive].sort((a, b) => rank(a) - rank(b) || a.i - b.i)) if (d.cls || near(d.r.pts, d.r.width / 2)) band(d, d.r.pts, cap(d, d.r.pts[0]!), cap(d, d.r.pts[d.r.pts.length - 1]!));
    // where a lane ends at a street of another kind that goes on: that street over it (with none that does, the kind most have)
    for (const at of ends.values()) {
        if (at.every((e) => e.d.cls === at[0]!.d.cls)) continue;
        let over = at.filter((e) => goesOn(e.d, at));
        if (over.length === at.length) continue;
        if (!over.length) {
            const by = [0, 1, 2].map((c) => at.filter((e) => e.d.cls === c)).sort((a, b) => b.length - a.length);
            if (by[0]!.length > by[1]!.length) over = by[0]!;
        }
        for (const e of over) band(e.d, start(e.pts, OVER), 'round', 'flat');
    }
    // what is no street's own
    const asphalt = fields.pop()!.of.d;
    for (const { of: { d } } of fields) for (let k = 0; k < d.length; k++) if (d[k]! >= 0 && d[k]! < CLAIM && asphalt[k]! > SHY) d[k] = d[k]! - asphalt[k]! + SHY;
    return fields.map(({ kind, of }) => ({ kind, at: of.d }));
}
