// The soft dark patches (contact.ts) under what stands still: benches, bins, posts, bicycles in their stands. Whoever draws such
// things says once where they stand (`stillPatches.put`), and takes it back when they go; the nearest few of all of them are looked up now
// and then, and pushed with the patches of what moves, in the same draw call.

/** Something standing: its foot, turned `yaw`; half its width and length where it meets the ground (m), how dark there, and how far past it that fades. */
export type Patch = { x: number; y: number; z: number; yaw: number; wide: number; long: number; dark: number; fade: number };

/** What each kind of thing has under it: [half width, half length, dark, fade]. Thin posts little, what stands on the ground with all of itself most. */
export const UNDER: Record<string, readonly [number, number, number, number]> = {
    bench: [0.8, 0.14, 0.42, 0.3], waste_basket: [0.08, 0.1, 0.42, 0.24], lamp: [0.04, 0.04, 0.5, 0.18], signals: [0.03, 0.03, 0.5, 0.18], clock: [0.03, 0.03, 0.5, 0.18],
    post: [0.02, 0.02, 0.45, 0.14], bollard: [0.05, 0.05, 0.5, 0.16], block: [0.46, 0.26, 0.55, 0.22], hoop: [0.55, 0.02, 0.35, 0.14], bicycle: [0.03, 0.62, 0.42, 0.2],
};
/** The patch under a thing of kind `k`; null: it has none. */
export function under(k: string, x: number, y: number, z: number, yaw: number): Patch | null {
    const u = UNDER[k];
    return u ? { x, y, z, yaw, wide: u[0], long: u[1], dark: u[2], fade: u[3] } : null;
}

/** At most so many are pushed, and looked for again when the player has gone this far (m). */
export const MOST_STILL = 100;
const MOVED = 1.5;

export class StillPatches {
    private readonly lots = new Map<string, { list: readonly Patch[]; x: number; z: number; r: number }>();
    private x = NaN; private z = NaN;
    private readonly found: Patch[] = [];
    private readonly far: number[] = [];

    /** What stands at `key` (a tile's benches, its bicycles): instead of what stood there. */
    put(key: string, list: readonly Patch[]) {
        this.x = NaN;
        if (!list.length) { this.lots.delete(key); return; }
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const p of list) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
        this.lots.set(key, { list, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 });
    }
    drop(key: string) { if (this.lots.delete(key)) this.x = NaN; }

    /** The nearest, at most MOST_STILL, within `reach` m of (x, z) and a little more. The same list each time, until somebody has moved or something else stands there. */
    near(x: number, z: number, reach: number): readonly Patch[] {
        if (Math.abs(x - this.x) < MOVED && Math.abs(z - this.z) < MOVED) return this.found;
        this.x = x; this.z = z;
        const { found, far } = this, out = reach + 2 * MOVED;
        let n = 0;
        for (const l of this.lots.values()) {
            if (Math.hypot(l.x - x, l.z - z) > out + l.r) continue;
            for (const p of l.list) {
                const d = (p.x - x) ** 2 + (p.z - z) ** 2;
                if (d > out * out || (n === MOST_STILL && d >= far[n - 1]!)) continue;
                // into its place among those found, the farthest out when there is no more room
                let i = n < MOST_STILL ? n++ : n - 1;
                for (; i > 0 && far[i - 1]! > d; i--) { far[i] = far[i - 1]!; found[i] = found[i - 1]!; }
                far[i] = d; found[i] = p;
            }
        }
        found.length = far.length = n;
        return found;
    }
}

export const stillPatches = new StillPatches();
