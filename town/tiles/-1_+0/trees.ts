// Trees that stand in tile -1_+0 and aren't on the map: the birch alley and the birch rows in
// IKEA's car park, the young maples along Västergatan and the old lindens by its north end.
// Drawn with the town's own tree models (the client's buildTrees), with a box per trunk to bump into.
import { Color } from 'three';
import { LocalFrame, frameBox, type GenTile } from '@elmhood/town-kit';
import type { Species, TreeInst } from '../../../apps/client/src/world/nature/placement.ts';
import { hashXZ, rng } from '../../../apps/client/src/world/nature/rand.ts';
import type { Build } from './furniture.ts';
import { BOX, PINES } from './ikeagatan.ts';

type XZ = [number, number];

/** Points along a line of points every `step` metres, `off` metres to its side. */
function along(pts: readonly XZ[], step: number, off: number, from = 0): XZ[] {
    const out: XZ[] = [];
    let next = from;
    let done = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az);
        const tx = (bx - ax) / L, tz = (bz - az) / L;
        for (; next <= done + L; next += step) out.push([ax + tx * (next - done) - tz * off, az + tz * (next - done) + tx * off]);
        done += L;
    }
    return out;
}

/** How far a point is from the middle of the nearest street, aisle or (walk) path, less its half width. */
function clearOf(t: GenTile, [x, z]: XZ, walk: number, drive: number) {
    for (const r of t.roads) {
        const gap = r.width / 2 + (['path', 'footway', 'steps'].includes(r.kind) ? walk : drive);
        for (let i = 0; i + 1 < r.pts.length; i++) {
            const [ax, az] = r.pts[i], dx = r.pts[i + 1][0] - ax, dz = r.pts[i + 1][1] - az;
            const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
            if (Math.hypot(x - ax - dx * k, z - az - dz * k) < gap) return false;
        }
    }
    return true;
}

/** The footway from the museum's corner up through IKEA's car park (OSM w1491071442). */
const ALLEY: XZ[] = [[-202.24, -65.43], [-208.47, -72.07], [-221.68, -86.17], [-234.34, -99.67], [-246.77, -112.94]];

export function treesOf(t: GenTile, b: Build): TreeInst[] {
    const out: TreeInst[] = [];
    const plant = (sp: Species, pts: XZ[], s: number, walk = 0.9, drive = 1.2) => {
        for (const [x, z] of pts) {
            if (x < t.bounds.minX + 0.5 || x > t.bounds.maxX - 0.5 || !clearOf(t, [x, z], walk, drive)) continue;
            const r = rng(hashXZ(x, z, 7)), k = s * (0.88 + r() * 0.24), y = b.heightAt(x, z);
            const hsl: [number, number, number] = sp === 'birch' ? [0.17 + r() * 0.05, 0.45, 0.72] : [0.21 + r() * 0.06, 0.4, 0.64];
            out.push({ sp, x, y: y - 0.1, z, yaw: r() * Math.PI * 2, s: k, sy: k * (0.95 + r() * 0.15), hsl });
            const f = new LocalFrame(x, z, 0, y), w = Math.max(0.12, 0.26 * k);
            frameBox(b.solid, f, -w, w, -w, w, -0.2, 2.6, BARK);
        }
    };
    plant('birch', along(ALLEY, 4.6, 2.4, 2), 0.62, 1.2);
    plant('birch', along(ALLEY, 4.6, -2.4, 4), 0.62, 1.2);
    // rows between the lines of parked cars, beside the aisles
    plant('birch', along([[-178.6, -140], [-174.2, -172]], 5.2, -4.2), 0.58);
    plant('birch', along([[-196.2, -135], [-203.6, -104], [-214, -92]], 6.5, 6.2), 0.58);
    // Västergatan: young maples in the grass between the footpath and the station's car park
    plant('maple', along([[-42.1, -126], [-53.3, -60]], 11, 0), 0.62);
    // and the old lindens at its north end
    plant('linden', [[-32.6, -192], [-36.6, -171], [-39.6, -150]], 1.0);
    // birches in the bend of IKEAgatan, and the small pines in their boxes by the office
    plant('birch', along([[-218, -34], [-211, -27.5]], 2.3, 0), 0.6);
    for (const [x, z] of PINES) {
        const r = rng(hashXZ(x, z, 7)), k = 0.3 + r() * 0.06;
        out.push({ sp: 'pine', x, y: b.heightAt(x, z) + BOX - 0.05, z, yaw: r() * Math.PI * 2, s: k, sy: k * 0.9, hsl: [0.27, 0.35, 0.5] });
    }
    // Köpmangatan: the big old trees along Saikok's lawn, young ones on the other pavement
    plant('linden', [[-92.5, -214.9], [-82.3, -218.6], [-72.1, -221.8], [-62.1, -224.6]], 0.85, 0.9, 0.9);
    plant('maple', along([[-96.2, -217.79], [-85.96, -221.94], [-50.55, -231.49]], 13, -3.6, 5), 0.5, 0.8, 1);
    // Saikok's old trees by the east end, and the apple trees at Kyrkogatan 4
    plant('linden', [[-57.6, -197.6], [-52.2, -195.9]], 0.75);
    plant('maple', [[-210.5, -234.5], [-216.2, -238.6], [-206.4, -247]], 0.4);
    return out;
}

const BARK = new Color('#777777');
