// Diö ishall's measures, in the building's frame (LocalFrame.of: u along the hall, 67.5 m; v across
// it, 38 m; y above the generated base, the highest ground under it). Shared by building.tsx (what
// is drawn, and the collider) and ../../halls.ts (the room people walk into). Plain numbers.

/** Half the hall's length and width (the outer wall faces), from the generated footprint. */
export const HU = 33.74, HV = 19.02;
/** Wall thickness. */
export const WALL = 0.3;
/** The roof at the wall line and at the ridge (above the floor; nearly flat, as Street View shows it), and the wall's foot (below the
 *  floor: the ground falls about 4.2 m across the hall, towards +v). */
export const EAVE = 7.0, RIDGE = 7.8, FOOT = -6.0;

/** The rink: 56 × 26 m inside the boards, corners rounded 7 m, centred in the hall. */
export const RINK = { len: 56, wid: 26, r: 7 };
/** The boards' height, and the glass above them. */
export const BOARDS_H = 1.1, GLASS_H = 1.6;
/** Where the goal lines, the blue lines and the end face-off spots lie (u from the middle, m). */
export const GOAL_U = 24, BLUE_U = 7.2, SPOT_U = 18, SPOT_V = 7;
/** The goal's mouth (m): 1.83 wide, 1.22 high, a metre deep. */
export const GOAL = { w: 1.83, h: 1.22, d: 1.0 };

/** The way in: a glazed double door in the high long side (v = -HV), and the gate to the ice by
 *  the home bench. */
export const DOOR = { u: -24, w: 2.4, h: 2.5 };
/** How far the ground before the door lies below the floor (m): terrain measured 1.5 m out, 144.78 against base 145.01 (Lantmäteriet's ground).
 *  Both the drawn ramp and its collider use it, since `collider(gen)` has no `heightAt`. */
export const DOOR_DROP = 0.23;
/** The players' benches on the side of the door (v < 0), and the gates in the boards there. */
export const BENCHES = [{ u0: -9, u1: -2 }, { u0: 2, u1: 9 }];
export const GATE_W = 1.2;

/** The stands along the other long side: rows from the walkway behind the boards to the wall. */
export const STANDS = { u0: -22, u1: 22, v0: 14.6, rows: 5, depth: 0.82, rise: 0.4 };

/** The rink's outline (u, v), corners rounded, counter-clockwise seen from above, `n` points a corner. */
export function rinkOutline(inset = 0, n = 10): [number, number][] {
    const a = RINK.len / 2 - inset, b = RINK.wid / 2 - inset, r = Math.max(0.1, RINK.r - inset);
    const out: [number, number][] = [];
    const corners: [number, number, number][] = [[a - r, b - r, 0], [-(a - r), b - r, Math.PI / 2], [-(a - r), -(b - r), Math.PI], [a - r, -(b - r), 1.5 * Math.PI]];
    for (const [cu, cv, t0] of corners) {
        for (let i = 0; i <= n; i++) {
            const t = t0 + (i / n) * (Math.PI / 2);
            out.push([cu + r * Math.cos(t), cv + r * Math.sin(t)]);
        }
    }
    return out;
}

/** The low houses built against the south-west gable (+u), seen in Street View: a tall black boarded
 *  one at the +v corner, a white rendered one (the visitors' entrance) over the -v half, and a small
 *  grey-green box between them. u0..u1, v0..v1 in the frame; `gnd`, the ground below the floor in the
 *  middle of their outer side (sampled from tile.gen.json's terrain once, as DOOR_DROP was: `collider(gen)`
 *  has no `heightAt`); `h`, their height above it. */
export const ANNEX_BLACK = { u0: HU, u1: HU + 6.3, v0: 10, v1: HV, gnd: -3.79, h: 5.0 };
export const ANNEX_WHITE = { u0: HU, u1: HU + 9.3, v0: -HV, v1: 4, gnd: -2.27, h: 3.3 };
export const BOX = { u0: HU + 0.6, u1: HU + 3.0, v0: 5.4, v1: 8.2, gnd: -3.31, h: 2.6 };
