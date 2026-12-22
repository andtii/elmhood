// A drive to each garage that stands by itself and may have a car before it (the `garage:` rows of a tile's streets.gen.json):
// from its door, as it is drawn, to the street. One no drive gets to keeps its lawn, and no car stands on it (`carsAt`). Pure.
import { buildingFacade, frontDoor, isHouse, type GenTile } from '@elmhood/town-kit';
import { distToLine } from '../nature/clearings.ts';
import type { Site } from '../site.ts';
import { beforeGarage } from '../../parking/parked.ts';
import type { Bays, StreetData } from '../ground/streetPaint.ts';
import { DRIVE } from '../ground/carriageway.ts';
import { StreetSides } from '../../../../../packages/protocol/src/barriersOff.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import type { Garden, Strip } from './plan.ts';
import { toStreet, type Beyond } from './ways.ts';

/** How wide such a drive is, and how far out from the door before it may turn: a car's place (m). */
const WIDE = 2.8, OUT = 5.4, CAR = 5;

/** The garages with a place for a car before them, by their ids. */
export const garagesOf = (s: StreetData | undefined): string[] => (s?.bays ?? []).filter(beforeGarage).map((r) => r.id.slice('garage:'.length));

const under = (strips: readonly Strip[], x: number, z: number) => strips.some((s) => s.kind === 'drive' && !s.open && distToLine([x, z], [s.a, s.b]) < s.w / 2);

/** Lays them: in the garden the garage stands in, else as ground of its own. A garden that was seen keeps what was said of it. */
export function garageDrives(garages: readonly string[], t: GenTile, skip: (id: string) => boolean, site: Site, gardens: readonly Garden[], beyond?: Beyond): Garden[] {
    const out: Garden[] = [], ids = new Set(garages), seen = new Set(['', ...t.buildings.filter((b) => b.garden).map((b) => b.id)]);   // ('': a seen one's part of a house in the next tile)
    for (const b of t.buildings) {
        if (!ids.has(b.id) || skip(b.id) || isHouse(b)) continue;
        const f = buildingFacade(b, site.door(b)), d = f && frontDoor(b, f), g = gardens.find((o) => inRing(o.plot, b.obb.cx, b.obb.cz));
        if (!d || g && seen.has(g.id)) continue;
        const at = (u: number, v = 0): [number, number] => [d.x + d.nx * u - d.nz * v, d.z + d.nz * u + d.nx * v], near = site.near(d.x, d.z, 45), [cx, cz] = at(OUT / 2);
        if (near.onArea(cx, cz) || under(gardens.flatMap((o) => o.strips), cx, cz)) continue;
        if ([0.6, 1.8, 3, 4.2, OUT].some((u) => [-1.2, 0, 1.2].some((v) => near.inHouse(...at(u, v)) || near.atPoint(...at(u, v), 0.4)))) continue;
        // (no farther than the street, where that is nearer)
        const end = [1, 2, 3, 4, 5].find((u) => near.onPaving(...at(u))) ?? OUT;
        const way = toStreet({ a: at(0.3), b: at(end), w: WIDE, kind: 'drive', v: 0.5, paving: g?.strips.find((s) => s.kind === 'drive')?.paving }, near, t.bounds, gardens.filter((o) => o !== g).map((o) => o.plot), beyond);
        if (!way || way === 'hedge' || way.some((s) => s.open)) continue;
        // (no fruit tree in it)
        for (const o of gardens) if (!seen.has(o.id)) o.things = o.things.filter((x) => x.kind !== 'tree' || !way.some((s) => distToLine([x.x, x.z], [s.a, s.b]) < s.w / 2 + 0.3));
        if (g) g.strips.push(...way);
        else out.push({ id: b.id, plot: b.footprint, fences: [], strips: way, things: [], doors: [{ x: d.x, z: d.z, r: WIDE / 2 }] });
    }
    return out;
}

/** The rows before garages where a car may stand, each in the middle of its drive to the street; or as they are where all is paved. */
export function carsAt(t: GenTile, s: StreetData, gardens: readonly Garden[], site: Site): Bays[] {
    const rows = s.bays.filter(beforeGarage);
    if (!rows.length) return [];
    const sides = new StreetSides(t, DRIVE);
    const drives = gardens.flatMap((g) => g.strips).filter((d) => d.kind === 'drive' && !d.open);
    return rows.flatMap((r) => {
        const [x, z] = r.at[0]!, d = drives.find((q) => distToLine([x, z], [q.a, q.b]) < 2.6 && Math.hypot(q.a[0] - x, q.a[1] - z) < 4.5);
        if (!d) return site.onPaving(x, z) || under(drives, x, z) ? [r] : [];
        const l = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]), ux = (d.b[0] - d.a[0]) / l, uz = (d.b[1] - d.a[1]) / l;
        // (a short one is in the street, or on its pavement, before a car has room on it)
        return l < CAR - 0.1 || site.onRoad(d.a[0] + ux * CAR, d.a[1] + uz * CAR, 0) || sides.into(d.a[0] + ux * CAR, d.a[1] + uz * CAR, 0) ? [] : [{ ...r, at: [[d.a[0] + ux * (CAR / 2 + 0.2), d.a[1] + uz * (CAR / 2 + 0.2), Math.atan2(-ux, -uz)]] }];
    });
}
