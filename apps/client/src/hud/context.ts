// What is near the player, for the toolbar's contextual button (pure, tested): the station's
// platforms (departures) and bus stops (the bus board).

export type XZ = [number, number];
export type Platform = { a: XZ; b: XZ };

/** How near (m) the platforms or the station square count as "at the station". */
export const STATION_NEAR = 60;
/** How near (m) a bus stop counts as "at the stop". */
export const STOP_NEAR = 35;

/** Distance from (x, z) to the segment a–b. */
export function segDist(x: number, z: number, a: XZ, b: XZ): number {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)) : 0;
    return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
}

/** At the station: near one of its platforms, or near the station square `square`. */
export function atStation(x: number, z: number, platforms: Platform[], square: XZ, near = STATION_NEAR): boolean {
    return Math.hypot(x - square[0], z - square[1]) < near || platforms.some((p) => segDist(x, z, p.a, p.b) < near);
}

/** The nearest bus stop's name within `near` metres, or ''. */
export function nearStop(x: number, z: number, stops: { name: string; x: number; z: number }[], near = STOP_NEAR): string {
    let best = '', bd = near;
    for (const s of stops) {
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < bd) { bd = d; best = s.name; }
    }
    return best;
}
