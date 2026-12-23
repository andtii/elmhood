// Where a street goes over the railway its pavements lie as low as it does, or the rails and the slabs between them would climb the kerbs
// (crossings/model.ts): down to the street over the slabs, and up again on both sides. Pure.
import { STREET, lineDist, onBuiltUp, streetEdges, type CrossingFile } from '@elmhood/protocol';
import type { GenTile, XZ } from '@elmhood/town-kit';
import file from '../../../../../town/crossings.json' with { type: 'json' };
import { PANEL_HALF } from '../light/crossings.ts';
import { DRIVE, builtUpIn } from './carriageway.ts';

/** So far from a crossing's middle a track can lie in its street (m); level a little beyond the slabs, and up again over so much. */
const FAR = 16, LEVEL = PANEL_HALF + 0.15, RAMP = 1.7;
const PLACES = (file as unknown as CrossingFile).crossings;
type Track = { pts: XZ[]; at: XZ };

/** The tracks among `rails` that go over a street at its level. */
export function tracksOver(rails: readonly { pts: XZ[] }[], places: readonly { x: number; z: number; reach: number }[] = PLACES): Track[] {
    return places.flatMap((c) => rails.filter((r) => lineDist(r.pts, c.x, c.z) < c.reach).map((r) => ({ pts: r.pts, at: [c.x, c.z] as XZ })));
}
/** Is (x, z) within `far` metres of where the pavements go down to one of them. */
export const nearTrack = (tracks: readonly Track[], x: number, z: number, far: number) => tracks.some((t) => Math.hypot(x - t.at[0], z - t.at[1]) < FAR + far && lineDist(t.pts, x, z) < LEVEL + RAMP + far);
/** Is (x, z) within FAR metres of a crossing. */
export const atCrossing = (x: number, z: number) => PLACES.some((c) => Math.hypot(x - c.x, z - c.z) < FAR);
/** Whether a track of tile `t` is in the street at (x, z), or in its pavement, at one of the crossings: its bed lies under the street there, and no sleepers are laid. */
export function streetsOver(t: GenTile): (x: number, z: number) => boolean {
    const { minX, maxX, minZ, maxZ } = t.bounds, places = PLACES.filter((c) => c.x > minX - FAR && c.x < maxX + FAR && c.z > minZ - FAR && c.z < maxZ + FAR);
    if (!places.length || !t.roads) return () => false;
    const land = builtUpIn(t), over = t.roads.filter((r) => DRIVE.has(r.kind) && !r.tunnel && !r.bridge && r.pts.length > 1 && places.some((c) => lineDist(r.pts, c.x, c.z) < FAR))
        .map((r) => ({ pts: r.pts, w: r.width / 2 + (streetEdges(r, onBuiltUp(r.pts, land)).pave ? STREET.pavement : 0) + 0.2 }));
    return (x, z) => atCrossing(x, z) && over.some((r) => lineDist(r.pts, x, z) < r.w);
}
/** How far down the kerb and the pavement are at a point: 0 (full height) to 1, level with the street. */
export function trackAt(tracks: readonly Track[], x: number, z: number): number {
    let best = 0;
    for (const t of tracks) if (Math.hypot(x - t.at[0], z - t.at[1]) < FAR) best = Math.max(best, Math.min(1, Math.max(0, 1 - (lineDist(t.pts, x, z) - LEVEL) / RAMP)));
    return best;
}
