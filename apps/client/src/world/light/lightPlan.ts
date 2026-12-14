// Where light ground goes (LightGround.tsx): in the kommun and a little way past its border (../border.ts), where no
// full tile is and a far block is.
import { tileId } from '@elmhood/protocol';
import { cellShown, pastBorder } from '../border.ts';
import { hasTile } from '../tileIndex.ts';
import { light } from './state.ts';
import { cellCorner, LAKE_N, LIGHT } from './lightWork.ts';
import type { LandingTile } from '../../map/landing.ts';

/** Is tile (tx, ty) one for light ground: in the kommun or just past its border, with no full tile of its own, in a far block (`farHas`)? */
export function wantsLight(tx: number, ty: number, farHas: (bx: number, by: number) => boolean): boolean {
    const c = cellCorner(tx, ty);
    if (!cellShown(c.x + LIGHT / 2, c.z + LIGHT / 2)) return false;
    // a full tile there, or its town's list still on its way (hasTile undefined): never light ground over a town
    if (hasTile(tileId(tx, ty)) !== false) return false;
    return farHas(Math.floor((c.x + 1) / 5000), Math.floor(-(c.z + 1) / 5000));
}

/** Will there be ground at world (x, z) to land on? A full tile (or one whose town's list is on its way: the jump
 *  waits for it), or light ground: where a far block is (`light.far`, its index; before that
 *  is here, only the tiles); never outside the kommun. Not whether a lake is there: the landing looks at that (map/landing.ts). */
export function groundWillBe(x: number, z: number): boolean {
    if (pastBorder(x, z)) return false;
    const tx = Math.floor(x / LIGHT), ty = Math.floor(-z / LIGHT);
    if (hasTile(tileId(tx, ty)) !== false) return true;
    const far = light.far;
    return !!far && wantsLight(tx, ty, (bx, by) => far.has(`f${bx}_${by}`));
}

/** Can a jump (a `?pos` link) land at world (x, z)? Where there will be ground (groundWillBe). */
export const landsAt = groundWillBe;

/** How long to wait (s) before asking again for a cell that failed `n` times (a train out of signal for a
 *  moment is the usual case): 2, 4, 8 … up to a minute. */
export const retryIn = (n: number) => Math.min(60, 2 ** Math.max(1, n));

/** At least this many light cells may be held, however many full tiles are (the cell underfoot and ahead of a rider). */
export const LIGHT_MIN = 2;

/** How many light cells may be held while `tiles` full tiles are: full tiles and light cells share the tiles' cap
 *  (`cap`, TILE_CAP), so near a town the two together never hold more than a town alone, but for LIGHT_MIN. */
export const lightCap = (cap: number, tiles: number) => Math.max(LIGHT_MIN, cap - tiles);

/** For a cell made in steps: `go()` is true while it is wanted, and once it wasn't at one step it stays false
 *  (a step skipped would leave the cell without its trees or track; it is let go and asked for anew). */
export function stepGate(live: () => boolean): () => boolean {
    let skipped = false;
    return () => { if (!live()) skipped = true; return !skipped; };
}

/** What a jump landing in a light cell must keep clear of (map/landing.ts): its lakes (a rectangle for each run
 *  of lake pixels along a row) and the line's rails through it (`rails`: segments as railsNear gives them). Pure. */
export function landingOf(tx: number, ty: number, lake: Uint8Array, rails: Float32Array): LandingTile {
    const c = cellCorner(tx, ty), px = LIGHT / LAKE_N;
    const areas: LandingTile['areas'] = [];
    for (let j = 0; j < LAKE_N; j++) {
        for (let i = 0; i < LAKE_N; i++) {
            if (!lake[j * LAKE_N + i]) continue;
            let k = i;
            while (k + 1 < LAKE_N && lake[j * LAKE_N + k + 1]) k++;
            const x0 = c.x + i * px, x1 = c.x + (k + 1) * px, z0 = c.z + j * px, z1 = z0 + px;
            areas.push({ kind: 'water', ring: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] });
            i = k;
        }
    }
    const out: LandingTile['rails'] = [];
    for (let k = 0; k + 5 < rails.length; k += 6) out.push({ pts: [[rails[k]!, rails[k + 2]!], [rails[k + 3]!, rails[k + 5]!]] });
    return { buildings: [], areas, roads: [], rails: out };
}

/** Is a cell made before a tile beside it came due to be made again? When `now` (edgeKey of the tiles there now)
 *  has a side its made key (`made`) lacks, or a side whose edge row has changed since (`nowSig`, `madeSig`: edgeSigs;
 *  a tile made again with its lakes), and not while a failure waits (`until`, performance.now() ms). Pure. */
export function remakeDue(now: string, made: string, until: number | undefined, t: number, nowSig: string[] = [], madeSig: string[] = []): boolean {
    if (until !== undefined && t < until) return false;
    return [...now].some((ch, i) => ch !== '-' && (made[i] === '-' || (nowSig[i] !== undefined && madeSig[i] !== undefined && nowSig[i] !== madeSig[i])));
}

/** A short mark of each side's edge row ('nswe' order; '' where there is no tile), which changes when the row does. */
export function edgeSigs(e: { n?: Float32Array; s?: Float32Array; w?: Float32Array; e?: Float32Array }): string[] {
    return (['n', 's', 'w', 'e'] as const).map((k) => {
        const row = e[k];
        if (!row) return '';
        let a = 0, b = 0;
        for (let t = 0; t < row.length; t++) { a += row[t]!; b += row[t]! * (t + 1); }
        return `${a.toFixed(2)}:${b.toFixed(1)}`;
    });
}
