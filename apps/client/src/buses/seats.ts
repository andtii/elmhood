// Where things stand inside a bus: the seats, the pram and wheelchair place, the driver's cab and
// the poles, from the bus's own sizes (models.ts). Pure, tested in seats.test.ts: interior.ts draws
// from it, and the riding (getting on, sitting down) goes by it.
// Bus frame as in models.ts: -z forward (front at z = -len/2), x to the right (the doors' side), y up from the road.

/** What the plan needs of a bus model's spec. */
export type BusSpec = {
    len: number; width: number; height: number;
    floor: number; winLo: number; winHi: number;
    doors: [number, number][];
    axles: [number, number]; wheelR: number;
};
/** Where across the windscreen the two wipers turn, and how long they are (m). */
export const WIPERS: readonly [number, number] = [-0.85, 0.12], WIPER_LONG = 0.75;
/** A door's two leaves: how far each slides, from where to where along the bus and up it is, and its pane (from, to, foot, top). */
export const leavesOf = (s: Pick<BusSpec, 'floor' | 'winHi'>, z0: number, z1: number) => {
    const zm = (z0 + z1) / 2, y0 = s.floor + 0.05, y1 = s.winHi;
    return ([[z0, zm, -1], [zm, z1, 1]] as const).map(([from, to, way]) => ({ far: way * (to - from) * 0.96, a: from + 0.008, e: to - 0.008, y0, y1, pane: [from + 0.055, to - 0.055, y0 + 0.13, y1 - 0.08] as const }));
};

/** How far out from the middle a wheel's well begins (models.ts: the shell's own, seen from outside). */
export const WELL = (s: BusSpec) => s.width / 2 - 0.68;

/** The rear window: how much of the back's half width it reaches out to, and half its width there (m: the back is a little narrower than the bus). */
export const BEHIND = 0.62, REAR_PANE = (s: BusSpec) => (BEHIND * 0.95 * s.width) / 2;

/** A seat: its middle across (x), the front edge of its cushion (z), the floor it stands on (y), which way it faces (-1: forward). */
export type Seat = { x: number; z: number; y: number; face: -1 | 1; podium: boolean; fold: boolean };

export type SeatPlan = {
    /** the floor's height above the road */
    floor: number;
    /** the ceiling's height */
    ceil: number;
    /** inner face of the side walls (|x|) */
    wall: number;
    /** front and rear inner ends (z) */
    front: number; rear: number;
    /** where the driver's cab ends (z): the partition behind the driver */
    cab: number;
    /** the pram and wheelchair place, on the left opposite the second door: [from z, to z] */
    pram: [number, number];
    /** the rear bench's front edge (z) and the podium's height under it */
    bench: number;
    podium: number;
    seats: Seat[];
    /** vertical poles: [x, z] */
    poles: [number, number][];
    /** the walkway: |x| below this is clear from the front door to the rear bench */
    aisle: number;
};

export const SEAT_W = 0.44;      // m across a seat
export const PITCH = 0.78;       // m from one row to the next
export const CUSHION = 0.46;     // m deep
export const SEAT_H = 0.44;      // m: the cushion's top above the floor it stands on
const PODIUM = 0.24;             // m: seats over the wheels and at the back stand this much higher

/** The seat plan of a bus (cached per spec by the caller). */
export function seatPlan(s: BusSpec): SeatPlan {
    const f = -s.len / 2, r = s.len / 2, wall = s.width / 2 - 0.07;
    const floor = s.floor + 0.1, ceil = s.height - 0.38;
    const [d0, d1] = s.doors as [[number, number], [number, number]];
    const cab = d0[1] + 0.1;
    const pram: [number, number] = [d1[0] - 0.8, d1[1] + 0.35];
    const bench = r - 0.95;
    const seats: Seat[] = [];
    const poles: [number, number][] = [];
    const pair = [-(wall - 0.04 - SEAT_W * 1.5), -(wall - 0.04 - SEAT_W / 2)];     // left: aisle seat, window seat
    const overWheel = (z: number) => s.axles.some((a) => z + CUSHION > a - 0.75 && z < a + 0.55);
    // rows between z0 and z1 on one side (sx: -1 left, 1 right)
    const rows = (sx: -1 | 1, z0: number, z1: number) => {
        let k = 0;
        for (let z = z0; z + PITCH - 0.1 <= z1; z += PITCH, k++) {
            const podium = overWheel(z);
            for (const x of pair) seats.push({ x: sx * Math.abs(x), z, y: floor + (podium ? PODIUM : 0), face: -1, podium, fold: false });
            if (k % 2 === 0) poles.push([sx * 0.3, z - 0.07]);
        }
    };
    rows(-1, cab + 0.12, pram[0] - 0.05);
    rows(-1, pram[1] + 0.05, bench - 0.05);
    rows(1, d0[1] + 0.28, d1[0] - 0.1);
    rows(1, d1[1] + 0.3, bench - 0.05);
    // the rear bench, across the whole width, on the engine's podium
    const across = Math.floor((wall * 2 - 0.08) / SEAT_W);
    for (let i = 0; i < across; i++) seats.push({ x: -wall + 0.04 + SEAT_W * (i + 0.5), z: bench, y: floor + PODIUM, face: -1, podium: true, fold: false });
    // two fold-down seats against the wall in the pram place, facing across (drawn folded, sat on unfolded)
    for (const z of [pram[0] + 0.35, pram[0] + 0.85]) seats.push({ x: -wall + 0.24, z, y: floor, face: -1, podium: false, fold: true });
    // poles at the doors and the pram place
    for (const [a, b] of s.doors) poles.push([0.4, a - 0.12], [0.4, b + 0.12]);
    poles.push([-0.36, pram[0]], [-0.36, pram[1]]);
    return { floor, ceil, wall, front: f + 0.12, rear: r - 0.08, cab, pram, bench, podium: PODIUM, seats, poles, aisle: 0.27 };
}

/** The poles to hold on to in a doorway from z0 to z1 ([x, z]): one by each side of it, one in its middle. In a bus far off (models.ts) and in one with an inside alike. */
export const doorPoles = (s: BusSpec, z0: number, z1: number): [number, number][] => { const x = s.width / 2 - 0.28; return [[x, z0 + 0.07], [x, z1 - 0.07], [0.15, (z0 + z1) / 2]]; };

/** Is (x, z) in a door's opening on the right (where nothing may stand)? */
export function inDoorway(s: BusSpec, x: number, z: number): boolean {
    return x > 0 && s.doors.some(([a, b]) => z > a - 0.05 && z < b + 0.05);
}
