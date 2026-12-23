// The same cross-section under the skis, on the surface and under swimmers.
// Distances from the centre line and above the undisturbed lake, in metres.
export const RIDGE = 2.1, RIDGE_W = 0.55, RIDGE_H = 0.3;
export const LIFETIME = 7;

export function wakeAt(d: number, ridge = RIDGE, width = RIDGE_W, height = RIDGE_H) {
    return height * (Math.exp(-(((d - ridge) / width) ** 2)) + Math.exp(-(((d + ridge) / width) ** 2)));
}

/** Bubbles disperse before the underlying wave reaches the bank. */
export function foamLeft(age: number) {
    const f = Math.max(0, 1 - age / 3.8);
    return f * f;
}

export type Section = { x: number; z: number; s: number; c: number; ridge: number; width: number; height: number; foam: number };
export const section = (): Section => ({ x: 0, z: 0, s: 0, c: 1, ridge: 0, width: 0, height: 0, foam: 0 });
export type Source = { x: number; z: number; yaw: number; v: number };

/** A row left by the transom 'age' seconds ago. Until the skier crosses,
 * keep the ridges at the rope's own section. Beyond it they spread more
 * freely. A slower launch makes less wash, which still travels outwards. */
export function spread(out: Section, boat: Source, beam: number, stern: number, age: number, tow = 0) {
    const s = Math.sin(boat.yaw), c = Math.cos(boat.yaw);
    out.x = boat.x + s * stern;
    out.z = boat.z + c * stern;
    out.s = s; out.c = c;
    const past = tow ? age - (tow - stern) / Math.max(1, boat.v) : age;
    const behind = Math.max(0, past);
    const energy = Math.min(1, boat.v / 8);
    const remaining = Math.max(0, 1 - age / LIFETIME);
    out.ridge = tow ? RIDGE + Math.min(0, past) * (RIDGE - beam) * Math.max(1, boat.v) / (tow - stern) + behind * 2.3
        : beam + age * 2.8;
    out.width = RIDGE_W + behind * 0.16;
    out.height = RIDGE_H * energy * remaining * remaining / Math.max(0.01, (1 - (age - behind) / LIFETIME) ** 2);
    out.foam = energy * foamLeft(age);
}

/** Find the transverse section through this point in the curved trail.
 * Stations come in order from the transom aft. Signed distance to their
 * planes changes sign here, including on bends and during deceleration. */
export function washAt(rows: readonly Section[], x: number, z: number) {
    let a = rows[0]!;
    let along = (x - a.x) * a.s + (z - a.z) * a.c;
    if (along < 0) return 0;
    for (let i = 1; i < rows.length; i++) {
        const b = rows[i]!;
        const next = (x - b.x) * b.s + (z - b.z) * b.c;
        if (next <= 0 && next < along) {
            const t = along / (along - next);
            const left = (x - a.x) * a.c - (z - a.z) * a.s;
            const right = (x - b.x) * b.c - (z - b.z) * b.s;
            return wakeAt(left + t * (right - left), a.ridge + t * (b.ridge - a.ridge),
                a.width + t * (b.width - a.width), a.height + t * (b.height - a.height));
        }
        a = b; along = next;
    }
    return 0;
}

/** One shared-clock flight of a drop. Repeating it from a fixed phase
 * keeps a distant skier's spray independent of our frame rate. */
export function sprayHeight(fraction: number, speed: number) {
    const initial = Math.min(3.6, speed * 0.26);
    const age = fraction * 2 * initial / 9.81;
    return age * (initial - 4.905 * age);
}

export type Trail = { rows: readonly Section[]; level: number; active: boolean };
const trails: Trail[] = [];

/** Registered once per visible craft, released with its mesh. */
export function registerTrail(t: Trail) {
    trails.push(t);
    return () => {
        const i = trails.indexOf(t);
        if (i !== -1) trails.splice(i, 1);
    };
}

export function passingWash(x: number, z: number, depth: number, level: number) {
    if (depth <= 0) return 0;
    let h = 0;
    for (let i = 0; i < trails.length; i++) {
        const t = trails[i]!;
        if (!t.active || Math.abs(level - t.level) > 0.02) continue;
        const start = t.rows[0]!;
        if ((x - start.x) ** 2 + (z - start.z) ** 2 > 150 ** 2) continue;
        h += washAt(t.rows, x, z);
    }
    return Math.min(0.35, h) * Math.min(1, depth / 0.6);
}
