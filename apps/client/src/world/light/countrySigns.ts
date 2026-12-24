// The give-way signs out between the towns: where a paved public road comes out on a larger one (tertiary and up), by the
// towns' own rule (ground/giveWay.ts). Private ways and gravel have none in Sweden. A guess where nobody has looked: the
// map marks hardly any. The post stands on the right of whoever comes, back from the mouth (roadEnds.ts). Pure: it runs in the light worker.
import { lineDist } from '../../../../../packages/protocol/src/segment.ts';
import { alongLine } from '../alongLine.ts';
import { RANK, givingWay, type Arm } from '../ground/giveWay.ts';
import { mouthsOf, passes } from './roadEnds.ts';
import type { FarRoad } from './roads.ts';

/** So far outside the road's edge a post stands, so far at least from any other road's, and how near and how far from the junction (m). */
export const OUT = 1.1, OFF = 1.2;
const NEAREST = 4, FARTHEST = 18;

/** Where a sign's post stands and which way its front looks: at whoever comes. */
export type CountrySign = { x: number; z: number; yaw: number };

const known = new WeakMap<readonly FarRoad[], CountrySign[]>();
/** The give-way signs of `roads`. */
export function countrySigns(roads: readonly FarRoad[]): CountrySign[] {
    let out = known.get(roads);
    if (out) return out;
    known.set(roads, out = []);
    const lines = new Map<FarRoad, [number, number][]>();
    const line = (r: FarRoad) => { let l = lines.get(r); if (!l) { l = []; for (let k = 0; k + 1 < r.p.length; k += 2) l.push([r.p[k]! / 10, r.p[k + 1]! / 10]); lines.set(r, l); } return l; };
    for (const at of passes(roads).values()) {
        // (`to`: the way from the junction along the road's points, 1 or -1)
        const arms = at.flatMap((q) => (q.r.k in RANK ? q.ways.map((w): Arm & typeof w & { r: FarRoad } => ({ ...w, r: q.r, rank: RANK[q.r.k]!, round: false, inward: !q.r.o || w.to < 0 })) : []));
        const way = givingWay(arms);
        if (!way) continue;
        for (const { r, k, to } of way.yields) {
            if (r.g) continue;
            const l = line(r), i = k / 2, own = to > 0 ? l.slice(i) : l.slice(0, i + 1).reverse(), [jx, jz] = l[i]!;
            const others = roads.filter((o) => o !== r && lineDist(line(o), jx, jz) < FARTHEST + 20), mouths = mouthsOf(roads).filter((m) => Math.hypot(m.x - jx, m.z - jz) < FARTHEST + 20);
            for (const p of alongLine(own.flat(), 0.5, NEAREST)) {
                if (p.along > FARTHEST) break;
                const o = r.w / 2 + OUT, x = p.x + p.uz * o, z = p.z - p.ux * o;
                if (mouths.some((m) => Math.hypot(x - m.x, z - m.z) < m.r) || lineDist(l, x, z) < o - 0.2 || others.some((q) => lineDist(line(q), x, z) < q.w / 2 + OFF)) continue;
                out.push({ x, z, yaw: Math.atan2(p.ux, p.uz) });
                break;
            }
        }
    }
    return out;
}
