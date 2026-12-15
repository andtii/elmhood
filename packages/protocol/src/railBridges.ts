// The railway's own bridges: where a road, a river or a track passes under the line. The ground by a track is
// levelled to it (`bedGround`, the one rule for the towns' tiles, tools/pipeline rail.ts, and for the light ground
// between them, world/light/lightWork.ts), which by itself dams what passes under; here are the places where it
// doesn't (`underBridges`). The client draws the deck and its abutments from the same numbers
// (world/rail/bridges.ts), so the ground, the concrete and the road agree. The rails' heights are never changed.
//
// Places: every railway=rail way with bridge=yes in OpenStreetMap inside the kommun; the pipeline stops at one that is
// missing here (tools/pipeline rail-bridges.ts). Heights: Lantmäteriet's ground (every 2 m) along what passes under;
// under the bridges themselves it has remains of the decks, so there it is read across from both sides.
// Pure: only + − × ÷ and sqrt.

type XZ = [number, number];

export type RailBridge = {
    id: string; name: string;
    /** the OSM ways of the tracks on it */
    ways: string[];
    under: 'road' | 'river' | 'track';
    /** what passes under it: its middle line x, z and the ground's height there, out to where it meets the ground round it */
    line: [x: number, z: number, h: number][];
    /** from the line to each abutment's face (m): the ground is level to BEHIND it, and then rises or falls STEEP */
    open: number;
    /** the least height there must be under it (m): the sign's, or what it measures; over the water for a river */
    clear: number;
    /** the water's height under it (m over the sea) */
    water?: number;
};

export const RAIL_BRIDGES: RailBridge[] = [
    {
        id: 'linnevagen', name: 'Linnévägen, Diö', ways: ['w133539911', 'w309487651'], under: 'road',
        line: [[4957.4, -9123.8, 138], [4955.8, -9138.7, 137.65], [4953.73, -9159.12, 137.6], [4953.36, -9171, 137.95], [4953, -9183, 138.6], [4952.79, -9190.18, 138.85], [4953.6, -9200.1, 138.9], [4954.11, -9206.99, 139.2], [4956.88, -9214.63, 139.6], [4959.9, -9224.2, 140.15]],
        open: 5.5, clear: 3.5,
    },
    {
        id: 'helge-a', name: 'Helge å, Diö', ways: ['w60047349', 'w309487649'], under: 'river',
        // (its middle as the water lies, 3 m east of OpenStreetMap's line)
        line: [[5398.2, -9466, 140.2], [5395.6, -9475.8, 140.2], [5384.1, -9498.3, 140.2], [5378, -9508, 140.2]],
        open: 6, clear: 1.4, water: 141.19,
    },
    {
        id: 'liatorp-eneryda', name: 'Väg 600 between Liatorp and Eneryda', ways: ['w957659660', 'w957659663'], under: 'road',
        // the light ground lies 2 m over the road's cutting here (a height every 50 m): down to it and up again
        line: [[10500.1, -14852.6, 156.5], [10541.61, -14846.53, 154.9], [10565, -14842.4, 154.5], [10613, -14834, 154.5], [10622.45, -14832.34, 154.7], [10690, -14820.9, 157.4]],
        open: 6, clear: 4.5,
    },
    {
        id: 'skogsvag-eneryda', name: 'The forest track north of Eneryda', ways: ['w300708710', 'w311177862'], under: 'track',
        line: [[13393, -18318.1, 159.2], [13408, -18308, 159.1], [13432.5, -18289.6, 159.2], [13450, -18277, 160]],
        open: 3, clear: 2.2,
    },
];

/** How steeply the ground rises or falls beside what passes under a bridge (m a metre): behind the abutments' faces. */
export const STEEP = 1.5;
/** How far behind an abutment's face the ground stays level (m): its 5 m squares rise behind the concrete, not in front of it. */
const BEHIND = 2;
/** From the top of the rail down to a deck's underside, with ballast, sleepers and slab (m). */
export const DECK_DEEP = 1.1;
/** How far beyond where the ground has come up to the track a deck's ends go (m): more than half a 5 m ground square. */
const PAST = 2.5;

/** The nearest point of a bridge's line: how far off it is, the ground's height there, how far along (m) and which way the line goes. */
export function underLine(b: RailBridge, x: number, z: number): { d: number; h: number; p: XZ; t: XZ } {
    let best = { d: Infinity, h: 0, p: [0, 0] as XZ, t: [1, 0] as XZ };
    for (let i = 0; i + 1 < b.line.length; i++) {
        const [ax, az, ah] = b.line[i]!, [bx, bz, bh] = b.line[i + 1]!, dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
        const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * u, pz = az + dz * u;
        const d = Math.sqrt((x - px) * (x - px) + (z - pz) * (z - pz));
        if (d < best.d) { const l = Math.sqrt(l2); best = { d, h: ah + (bh - ah) * u, p: [px, pz], t: [dx / l, dz / l] }; }
    }
    return best;
}

/** How far round its line a bridge has a say (m): the highest bank beside it, at STEEP. */
const REACH = 20;
const boxes = new Map(RAIL_BRIDGES.map((b) => [b, b.line.reduce((o, [x, z]) => [Math.min(o[0]!, x - REACH), Math.max(o[1]!, x + REACH), Math.min(o[2]!, z - REACH), Math.max(o[3]!, z + REACH)], [Infinity, -Infinity, Infinity, -Infinity])]));

/** The bridges whose line passes within REACH of (x, z). */
export const railBridgesBy = (x: number, z: number): RailBridge[] => RAIL_BRIDGES.filter((b) => { const o = boxes.get(b)!; return x > o[0]! && x < o[1]! && z > o[2]! && z < o[3]!; });

/** Ground at height `h`, with what passes under the railway's bridges open: level at its own height, the banks STEEP beside it. */
export function underBridges(x: number, z: number, h: number): number {
    for (const b of railBridgesBy(x, z)) {
        const n = underLine(b, x, z), off = Math.max(0, n.d - b.open - BEHIND) * STEEP;
        h = Math.max(n.h - off, Math.min(n.h + off, h));
    }
    return h;
}

/** Is (x, z) in what passes under a railway bridge, or in the bank by it, `margin` m more counting? (No mast stands there.) */
export const inOpening = (x: number, z: number, margin = 0): boolean => railBridgesBy(x, z).some((b) => underLine(b, x, z).d < b.open + margin);

/** From what passes under bridge `b` to its deck's ends (m), where the rail's top is at `top`: where the ground has come up to the track. */
export const deckEnd = (b: RailBridge, x: number, z: number, top: number): number => b.open + BEHIND + Math.max(0, top - 0.25 - underLine(b, x, z).h) / STEEP + PAST;

const smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

/** The ground at natural height `h`, `d` m from a track whose rail's top is at `top`: the bed, its shoulder, and the
 *  bank's side easing out to the ground (1:2 or gentler, at most 25 m). */
export function bedGround(d: number, top: number, h: number): number {
    if (d > 40) return h;
    if (d <= 2.2) return top - 0.25;
    if (d <= 3.2) return top - 0.25 - 0.55 * (d - 2.2);
    const foot = top - 0.8, L = Math.min(25, Math.max(4, Math.abs(h - foot) * 2));
    if (d >= 3.2 + L) return h;
    const u = smooth((d - 3.2) / L);
    return foot * (1 - u) + h * u;
}
