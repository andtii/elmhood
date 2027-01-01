// Ice rinks (spolade isbanor) and what being on one means (pure, tested in rink.test.ts).
// A tile places a rink in its rinks.json, found by path like its games.json, so adding one never
// touches a shared list. In a cold winter the rink is ice: whoever steps on it gets skates, a
// helmet and a scarf and glides; the rest of the year it is an asphalt court inside its boards.
// Nothing is sent: every client sees a player skating from where the player is and the shared
// weather (`anim` 'skate' goes out with the snapshots as any other).

/** A rink: its middle, the way its long side runs (`yaw`, radians from +x towards +z), its length
 *  and width (m) and the radius of its rounded corners. */
export type Rink = { id: string; name: string; x: number; z: number; yaw: number; len: number; wid: number; corner: number };
export type RinksFile = { rinks: Rink[] };

/** The ice (or the court) lies this far (m) over the highest ground under it: a level pad. */
export const ICE_UP = 0.15;
/** The boards: this high over the ice, and a gap this wide (m) in the middle of each long side. */
export const BOARD_H = 1.0, GATE = 2.4;
/** Skating speeds (m/s): pushing, and with Shift. Walking is 3, running 7 (player/Player.tsx). */
export const SKATE = 5.2, SKATE_FAST = 8.5;
/** Freezes at this temperature (°C) and colder in the season, thaws above THAW. */
export const ICE_AT = -1, THAW = 3;
/** The months a school rink is flooded and kept (1 = January). */
const SEASON = new Set([12, 1, 2]);

/** Problems with a rink a tile declares ('' when fine): the client leaves a bad one out. */
export function rinkProblem(r: Rink): string {
    if (!r.id || !/^[a-z0-9-]+$/.test(r.id)) return 'id: lowercase letters, digits and dashes';
    if (![r.x, r.z, r.yaw, r.len, r.wid, r.corner].every(Number.isFinite)) return 'numbers';
    if (r.len < 10 || r.len > 70 || r.wid < 8 || r.wid > 35 || r.wid > r.len) return 'size: 10–70 m long, 8–35 m wide, longer than wide';
    if (r.corner < 0 || r.corner > r.wid / 2) return 'corner: 0 up to half the width';
    return '';
}

/** (x, z) in the rink's own frame: `a` along its length, `b` across. */
export function local(r: Rink, x: number, z: number): { a: number; b: number } {
    const ux = Math.cos(r.yaw), uz = Math.sin(r.yaw), dx = x - r.x, dz = z - r.z;
    return { a: dx * ux + dz * uz, b: -dx * uz + dz * ux };
}

/** The world point at (a, b) in the rink's frame. */
export function world(r: Rink, a: number, b: number): [number, number] {
    const ux = Math.cos(r.yaw), uz = Math.sin(r.yaw);
    return [r.x + a * ux - b * uz, r.z + a * uz + b * ux];
}

/** Signed distance (m) from (x, z) to the rink's edge: below 0 inside, above 0 outside. */
export function edgeDistance(r: Rink, x: number, z: number): number {
    const { a, b } = local(r, x, z);
    const qa = Math.abs(a) - (r.len / 2 - r.corner), qb = Math.abs(b) - (r.wid / 2 - r.corner);
    return Math.hypot(Math.max(qa, 0), Math.max(qb, 0)) + Math.min(Math.max(qa, qb), 0) - r.corner;
}

/** The bank round the pad is this much wider than it is high, and no wider than BANK_MAX (m). */
export const BANK = 2, BANK_MAX = 12;
/** The top of what is built at (x, z), the pad at `y`: the pad, or its bank falling away from it until the ground is higher (the
 *  caller's to see); null farther off. */
export function builtTop(r: Rink, y: number, x: number, z: number): number | null {
    const d = edgeDistance(r, x, z);
    return d <= 0.3 ? y : d < BANK_MAX ? y - d / BANK : null;
}

/** The rink whose ice (x, z) is on, at least `margin` m inside its edge; or null. */
export function rinkAt(x: number, z: number, rinks: readonly Rink[], margin = 0): Rink | null {
    for (const r of rinks) if (edgeDistance(r, x, z) <= -margin) return r;
    return null;
}

/** Points along the rink's edge, about `step` m apart, going round (a closed loop: the last is
 *  not the first again), with the outward direction at each. */
export function outline(r: Rink, step = 1): { x: number; z: number; nx: number; nz: number }[] {
    const ha = r.len / 2 - r.corner, hb = r.wid / 2 - r.corner, c = r.corner;
    const out: { a: number; b: number; na: number; nb: number }[] = [];
    const line = (a0: number, b0: number, a1: number, b1: number, na: number, nb: number) => {
        const n = Math.max(1, Math.round(Math.hypot(a1 - a0, b1 - b0) / step));
        for (let i = 0; i < n; i++) out.push({ a: a0 + (a1 - a0) * (i / n), b: b0 + (b1 - b0) * (i / n), na, nb });
    };
    const arc = (ca: number, cb: number, from: number) => {
        const n = Math.max(2, Math.round((c * Math.PI / 2) / step));
        for (let i = 0; i < n; i++) { const t = from + (i / n) * Math.PI / 2; out.push({ a: ca + c * Math.cos(t), b: cb + c * Math.sin(t), na: Math.cos(t), nb: Math.sin(t) }); }
    };
    // anticlockwise in (a, b): the +a end, the +b side, the -a end, the -b side
    line(ha + c, -hb, ha + c, hb, 1, 0); if (c > 0) arc(ha, hb, 0);
    line(ha, hb + c, -ha, hb + c, 0, 1); if (c > 0) arc(-ha, hb, Math.PI / 2);
    line(-ha - c, hb, -ha - c, -hb, -1, 0); if (c > 0) arc(-ha, -hb, Math.PI);
    line(-ha, -hb - c, ha, -hb - c, 0, -1); if (c > 0) arc(ha, -hb, 1.5 * Math.PI);
    const ux = Math.cos(r.yaw), uz = Math.sin(r.yaw);
    return out.map((p) => { const [x, z] = world(r, p.a, p.b); return { x, z, nx: p.na * ux - p.nb * uz, nz: p.na * uz + p.nb * ux }; });
}

/** Whether an edge point (in the rink's frame) is in one of the two gates: the middle of each long side. */
export const inGate = (r: Rink, a: number, b: number) => Math.abs(a) < GATE / 2 && Math.abs(b) > r.wid / 2 - r.corner - 0.01;

/** How high the level pad stands: over the highest ground under the rink, or null while some of
 *  that ground isn't loaded. */
export function padHeight(r: Rink, y: (x: number, z: number) => number | null): number | null {
    let top = -Infinity;
    for (let a = -r.len / 2; a <= r.len / 2 + 0.01; a += r.len / 10) for (let b = -r.wid / 2; b <= r.wid / 2 + 0.01; b += r.wid / 6) {
        const [x, z] = world(r, a, b), g = y(x, z);
        if (g == null) return null;
        top = Math.max(top, g);
    }
    return top + ICE_UP;
}

/** Whether the rinks are ice: in the season, from ICE_AT down, until it is warmer than THAW (so
 *  weather hovering at the edge doesn't flick them to and fro). `month` 1..12. */
export function iceWeather(temp: number, month: number, was: boolean): boolean {
    if (!SEASON.has(month)) return false;
    return was ? temp <= THAW : temp <= ICE_AT;
}

/** On the ice: steps on when this far (m) inside the edge, off again this far outside it. */
export const STEP_ON = 0.3, STEP_OFF = 0.6;
/** Whether a player at (x, z) skates: `was` whether they did at the last look. */
export function onIce(x: number, z: number, rinks: readonly Rink[], was: boolean): boolean {
    return rinks.some((r) => edgeDistance(r, x, z) <= (was ? STEP_OFF : -STEP_ON));
}

/** Skates glide even longer than skis: the push you give (`ahead`, -1..1) builds up quickly and
 *  dies away slowly. Returns the new glide. A player held still (`frozen`) stops at once. */
export function skateGlide(cur: number, ahead: number, dt: number, frozen = false): number {
    if (frozen) return 0;
    const pushing = Math.abs(ahead) > Math.abs(cur) || (Math.sign(ahead) !== Math.sign(cur) && ahead !== 0);
    return cur + (ahead - cur) * Math.min(1, dt * (pushing ? 2.2 : 0.3));
}
