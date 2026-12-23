// Älmhults station's frame and the waiting hall (vänthallen) at its south end: numbers shared by
// building.tsx (the drawing and the collider) and ../../halls.ts (the room and its door).
import type { GenBuilding } from '@elmhood/town-kit';

export const WALL_H = 5.6;    // eaves above the terrace-side ground
export const TERRACE_H = 0.85, TERRACE_D = 2.9;
export const GABLE_S = 11.7, GABLE_N = -12.5, GABLE_W = 7.6;
/** the pilasters along both long sides (u) */
export const PILASTERS = [-17.5, -6.5, 4.5, 17.5];
/** the walls' thickness where you can walk in */
export const WALL_T = 0.3;

/** The monitors on the waiting hall's north wall, left to right: trains, the live map, buses. Their foot is above the floor. */
export const MONITORS = { height: 1.4, y: 1.47, gap: 0.09, list: [['trains', 1.7], ['now', 2.0], ['buses', 1.7]] } as const;

/** Local frame: u along the ridge (+ = south), v across (+ = west / track side), y up from the base. */
export function stationFrame(g: GenBuilding) {
    const { cx, cz, angle, len, wid } = g.obb;
    const c = Math.cos(angle), s = Math.sin(angle);
    return {
        L: len / 2, W: wid / 2, y0: g.base,
        P: (u: number, v: number, y: number): [number, number, number] => [cx + u * c - v * s, g.base + y, cz + u * s + v * c],
        /** a direction in the frame, as a world vector */
        dir: (u: number, v: number): [number, number, number] => [u * c - v * s, 0, u * s + v * c],
    };
}

/** Town-side ground-floor window positions (u), as building.tsx lays them out. */
export const townBays = (L: number) => {
    const out: number[] = [];
    for (let a = -L + 2.0; a <= L - 1.8; a += 2.5) out.push(a);
    return out;
};

/**
 * The waiting hall: from the south cross gable to the south end wall, the full width. Its sliding
 * door replaces the town-side window nearest u = 19.3 (the one straight ahead from the square).
 */
export function hallLayout(g: GenBuilding) {
    const { L, W } = stationFrame(g);
    const door = townBays(L).reduce((a, b) => (Math.abs(b - 19.3) < Math.abs(a - 19.3) ? b : a));
    return {
        u0: GABLE_S + GABLE_W / 2 + 0.1, u1: L - WALL_T, v0: -W + WALL_T, v1: W - WALL_T,
        floor: TERRACE_H, ceiling: WALL_H - 0.3,
        door, doorW: 1.8, doorH: 2.5,
    };
}
