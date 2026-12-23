// Where a tile's asphalt is, as a signed distance field: the carriageways, car parks and aprons
// roads.ts draws, joined and rounded as they are drawn (negative on the asphalt; its zero line is
// the kerb). Kept apart from the drawing so that the buses' paths can be laid and checked against
// the same asphalt without a graphics library (tools/scripts/busroads.ts).
import type { GenTile, XZ } from '@elmhood/town-kit';
import { type Paving, BUILT_UP_LAND, GRAVEL_SURFACES, STREET, bridgeOf, onBridge, onBuiltUp, streetEdges } from '@elmhood/protocol';
import { Field } from './field.ts';
import { WALL_KERB, housesIn } from './housesIn.ts';
import { onward } from './onward.ts';

export type Road = GenTile["roads"][0] & { lanes?: number; oneway?: boolean; roundabout?: boolean; sidewalk?: string; kerb?: false; paving?: Paving; name?: string; h?: number[] };

export const DRIVE = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
    'living_street', 'service', 'road', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);

export type Info = { r: Road; i: number; way: string; kerb: boolean; pave: 'both' | 'left' | 'right' | null; cls: number; ang: number; o: XZ };

/** Kerb radius where streets meet (m). */
export const FILLET = STREET.fillet;

type Paved = GenTile['areas'][0] & { road?: string; level?: string; surface?: string; kerb?: boolean };
type Apron = { ring: XZ[]; holes?: XZ[][] };

/** Whether a point of tile `t` is on built-up land, which says what kerbs and pavements a street has. */
export function builtUpIn(t: Pick<GenTile, 'areas'>): (p: XZ) => boolean {
    const built = t.areas.filter((a) => BUILT_UP_LAND.has(a.kind));
    return (p) => built.some((a) => inRing(p, a.ring) && !(a.holes ?? []).some((h) => inRing(p, h)));
}

export function carriageway(t: GenTile, aprons: Apron[] = []) {
    const size = t.bounds.maxX - t.bounds.minX;
    // pieces with h (bridges, tunnels, ramps) are built by graded.ts
    const roads = (t.roads as Road[]).filter((r) => !r.tunnel && !r.h && r.pts.length > 1);
    const inBuiltUp = builtUpIn(t);

    // --- classify drivable pieces
    const drive: Info[] = [];
    for (const r of roads) {
        if (!DRIVE.has(r.kind)) continue;
        const { kerb, pave } = streetEdges(r, onBuiltUp(r.pts, inBuiltUp));
        const cls = GRAVEL_SURFACES.has(r.surface ?? '') ? 1 : r.surface === 'sett' || r.surface === 'paving_stones' || r.surface === 'pebblestone' ? 2 : 0;
        const a = r.pts[0], b = r.pts[r.pts.length - 1];
        drive.push({ r, i: drive.length, way: r.edge.split(':')[0], kerb, pave, cls, ang: Math.atan2(b[1] - a[1], b[0] - a[0]), o: a });
    }
    const nDrive = drive.length;
    // car parks and the bus terminal's apron (pipeline area-fixes.ts): kerbed, of asphalt; or of gravel where it was seen, which just ends
    // in the grass, as a turning circle does (`kerb: false`)
    const parking: { ring: XZ[]; holes?: XZ[][]; cls: number; kerb: boolean }[] = [...(t.areas as Paved[]).filter((a) => a.kind === 'parking' || a.kind === 'bus_station'), ...aprons]
        .map((a) => { const gravel = GRAVEL_SURFACES.has((a as Paved).surface ?? ''); return { ring: a.ring, holes: a.holes, cls: gravel ? 1 : 0, kerb: !gravel && (a as Paved).kerb !== false }; });
    const compat = (a: number, b: number) => {
        if (a >= nDrive || b >= nDrive) return true;
        const p = drive[a], q = drive[b];
        return p.way === q.way || (!!p.r.name && p.r.name === q.r.name);
    };

    // end caps: round where a compatible piece continues, flat at junction stubs and tile edges
    const ends = new Map<string, number[]>();
    const ek = (p: XZ) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
    for (const d of drive) for (const p of [d.r.pts[0], d.r.pts[d.r.pts.length - 1]]) {
        const k = ek(p); const l = ends.get(k); if (l) l.push(d.i); else ends.set(k, [d.i]);
    }
    const cap = (d: Info, p: XZ) => ((ends.get(ek(p)) ?? []).some((o) => o !== d.i && compat(o, d.i)) ? 'round' : 'flat');

    // --- carriageway field (+ car parks) and pavement field
    const fc = new Field(t.bounds.minX, t.bounds.minZ, size, compat, FILLET);
    for (const d of drive) {
        const w = d.r.width / 2, p = underDeck(d.r);
        fc.stampBand(p, -w, w, d.i, cap(d, p[0]), cap(d, p[p.length - 1]));
    }
    // no asphalt up to, and into, the wall of a house the map has in the street
    for (const ring of housesIn(t.buildings, drive.map((d) => d.r))) fc.keepOff(ring, WALL_KERB);
    // one clipped at the tile's edge goes on in the next tile (onward.ts): no kerb runs across it there
    parking.forEach((a, k) => fc.stampPolygon(onward(a.ring, t.bounds), a.holes, nDrive + k));
    fc.closeGaps(nDrive);
    // frontage paving from the pipeline (protocol frontage.ts): the strip between a street's
    // pavement and the house fronts. A living street's strips are part of its shared surface.
    const pavedAreas = (t.areas as Paved[]).filter((a) => a.kind === 'paved');
    const byEdge = new Map(drive.map((d) => [d.r.edge, d.i]));
    let owner = nDrive + parking.length + 1; // a strip whose street is drawn in the next tile: its own owner
    for (const a of pavedAreas) if (a.level === 'road') fc.stampPolygon(a.ring, a.holes, byEdge.get(a.road ?? '') ?? owner++);
    fc.fillSpecks();
    return { roads, drive, nDrive, parking, compat, cap, fc, pavedAreas, byEdge, owner };
}

/** A road that runs onto a measured bridge goes on some way in under the end of its deck, so no kerb
 *  closes it there. */
const UNDER = 7;

function underDeck(r: Road): XZ[] {
    const b = bridgeOf(r.edge);
    if (!b || r.pts.length < 2) return r.pts;
    const out = r.pts.slice();
    const on = (p: XZ, q: XZ): XZ | null => {
        const x = onBridge(b, p[0], p[1]).x, l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
        return Math.min(Math.abs(x - b.east), Math.abs(x - b.west)) < 0.5 ? [p[0] + ((p[0] - q[0]) / l) * UNDER, p[1] + ((p[1] - q[1]) / l) * UNDER] : null;
    };
    const head = on(out[0], out[1]), tail = on(out[out.length - 1], out[out.length - 2]);
    if (head) out.unshift(head);
    if (tail) out.push(tail);
    return out;
}

export function inRing(p: XZ, ring: XZ[]) {
    let inside = false;
    for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
        const [ax, az] = ring[b], [bx, bz] = ring[a];
        if ((az > p[1]) !== (bz > p[1]) && p[0] < ax + ((p[1] - az) * (bx - ax)) / (bz - az)) inside = !inside;
    }
    return inside;
}
