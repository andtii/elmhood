// Blåljushuset's plan: where things stand round the building, in world metres (x east, z south).
// Plain data and a few pure helpers, shared by the drawing (building.tsx, yard.ts) and the collider.

export type XZ = [number, number];

/** The fire side's walls by the footprint's corners (OSM w1408926450, `tile.gen.json`): edge i runs from corner i to i + 1. */
export const EDGE = {
    hallEast: 0, hallFront: 23, hallNorth: 24, hallYard: 6, hallYardWest: 22,
    wingYard: 5, wingEast: 2, wingSouth: 3, wingYardSouth: 4,
    office: 21, officeYard: 7,
    police: 19, policeBack: 13, policeSouth: 16, policeEnd: 17, policeEndEast: 15,
} as const;

/** Where the police part starts (world z: south of this along the west front it is the police's). */
export const POLICE_Z = 1092.5;

/** The training and hose-drying tower in the yard: its middle, side and height. */
export const TOWER = { x: -500.5, z: 1124.0, side: 4.4, h: 18.5 };

/** The yard's fence across the gap south of the courtyard, the gate in it (fraction along). */
export const YARD_FENCE: XZ[] = [[-483.3, 1130.7], [-512.7, 1135.5]];
export const YARD_GATE = [0.36, 0.72];

/** The police's fenced car yard west of their wing: its corners. */
export const POLICE_YARD: XZ[] = [[-528.0, 1125.0], [-538.8, 1123.4], [-542.2, 1147.0], [-531.4, 1148.6]];
/** the gate in its street side (fraction along the edge 1 -> 2) */
export const POLICE_GATE = [0.15, 0.55];

/** Flag poles in front of the fire side's office entrance. */
export const FLAGS: XZ[] = [[-519.1, 1063.0], [-519.6, 1066.0], [-520.0, 1069.0]];

/** Height of the fences round the yards. */
export const FENCE_H = 2.1;

/** A point a fraction t of the way from p to q. */
export const lerp = (p: XZ, q: XZ, t: number): XZ => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

/** The polygon's edges as fence runs, leaving out the gate (fraction g0..g1 of edge `gateEdge`), and the edge along the wall. */
export function fenceRuns(ring: XZ[], gateEdge: number, gate: number[], skip: number): [XZ, XZ][] {
    const out: [XZ, XZ][] = [];
    for (let i = 0; i < ring.length; i++) {
        if (i === skip) continue;
        const p = ring[i], q = ring[(i + 1) % ring.length];
        if (i === gateEdge) { out.push([p, lerp(p, q, gate[0])], [lerp(p, q, gate[1]), q]); } else out.push([p, q]);
    }
    return out;
}

/** All the fence runs: the yard's and the police's (the gates shut: they are fence too, drawn as gates). */
export function allFences(): [XZ, XZ][] {
    return [[YARD_FENCE[0], YARD_FENCE[1]], ...POLICE_YARD.slice(0, 3).map((p, i): [XZ, XZ] => [p, POLICE_YARD[i + 1]])];
}
