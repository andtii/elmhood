// The town map's view: which world point is in the middle of the screen and how many CSS pixels
// a metre is. North is up: screen x grows east (world x), screen y grows south (world z).
// Pure, tested (view.test.ts).

/** World bounds (metres): x east, z = -north, so minZ is the north edge. */
export type Bounds = { minX: number; minZ: number; maxX: number; maxZ: number };

/** `cx, cz`: the world point in the middle of the `w` × `h` (CSS px) screen; `scale`: px per metre. */
export type MapView = { cx: number; cz: number; scale: number; w: number; h: number };

/** Closest zoom (px per metre); the farthest shows the whole town. */
export const MAX_SCALE = 6;

export function toScreen(v: MapView, x: number, z: number): [number, number] {
    return [v.w / 2 + (x - v.cx) * v.scale, v.h / 2 + (z - v.cz) * v.scale];
}

export function toWorld(v: MapView, sx: number, sy: number): [number, number] {
    return [v.cx + (sx - v.w / 2) / v.scale, v.cz + (sy - v.h / 2) / v.scale];
}

/** The scale at which the whole of `b` fits in the screen. */
export function fitScale(v: MapView, b: Bounds): number {
    return Math.min(v.w / (b.maxX - b.minX), v.h / (b.maxZ - b.minZ));
}

/** Keeps the scale within limits (never smaller than what shows the whole map, at most MAX_SCALE)
 *  and the screen on the map. */
export function clampView(v: MapView, b: Bounds): MapView {
    const scale = Math.min(MAX_SCALE, Math.max(v.scale, fitScale(v, b) * 0.9));
    // the screen's edges stay on the map where it is larger than the screen; else all of the map stays on the screen
    const hw = v.w / 2 / scale, hh = v.h / 2 / scale;
    const keep = (c: number, lo: number, hi: number, half: number) => (hi - lo > 2 * half ? Math.min(hi - half, Math.max(lo + half, c)) : Math.min(lo + half, Math.max(hi - half, c)));
    return { ...v, scale, cx: keep(v.cx, b.minX, b.maxX, hw), cz: keep(v.cz, b.minZ, b.maxZ, hh) };
}

/** Zooms by `k` keeping the world point under screen point (sx, sy) where it is. */
export function zoomAt(v: MapView, k: number, sx: number, sy: number, b: Bounds): MapView {
    const [x, z] = toWorld(v, sx, sy);
    const z1 = clampView({ ...v, scale: v.scale * k }, b);
    // the point under the finger stays under it
    return clampView({ ...z1, cx: x - (sx - v.w / 2) / z1.scale, cz: z - (sy - v.h / 2) / z1.scale }, b);
}

/** Moves the view by a drag of (dx, dy) CSS px. */
export function panBy(v: MapView, dx: number, dy: number, b: Bounds): MapView {
    return clampView({ ...v, cx: v.cx - dx / v.scale, cz: v.cz - dy / v.scale }, b);
}

/** The world rectangle the screen shows. */
export function visible(v: MapView): Bounds {
    const [minX, minZ] = toWorld(v, 0, 0), [maxX, maxZ] = toWorld(v, v.w, v.h);
    return { minX, minZ, maxX, maxZ };
}

/** Screen direction of a facing `yaw` (0 = north, the game's convention: forward is
 *  (-sin yaw, -cos yaw) in world x, z): the unit vector on screen. */
export function facing(yaw: number): [number, number] {
    return [-Math.sin(yaw), -Math.cos(yaw)];
}

/** The id of the player nearest screen point (sx, sy) within `r` px, or -1. */
export function pick(points: { id: number; sx: number; sy: number }[], sx: number, sy: number, r: number): number {
    let best = -1, bd = r * r;
    for (const p of points) {
        const d = (p.sx - sx) ** 2 + (p.sy - sy) ** 2;
        if (d <= bd) { bd = d; best = p.id; }
    }
    return best;
}
