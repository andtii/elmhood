// What a tile says of its churchyard (churchyard.tsx draws it), and where a headstone may stand in it. Pure.
import { lineDist, outsideDist } from '../../../../packages/protocol/src/segment.ts';
import type { Species } from './nature/placement.ts';

type XZ = readonly [number, number];
type Foot = readonly [x: number, z: number, y?: number];
export type ChurchyardPlan = {
    /** dry-stone walls, `h` high and `w` thick, a line for each stretch between two gates; `top`: a terrace's, level all along so high above the sea */
    walls?: readonly { pts: readonly XZ[]; h?: number; w?: number; top?: number }[];
    /** railings of tubes, or of upright bars (`iron`), `h` high; `on`: on a low wall of smooth stone (then `h` is both together); `y`: so high above the sea, on a
     *  terrace's wall, instead of on the ground */
    rails?: readonly { pts: readonly XZ[]; h?: number; colour?: string; iron?: boolean; on?: { wall: number; colour?: string }; y?: number }[];
    /** stone steps up a bank from `lo` to `hi` (x, z, and the height above the sea where it isn't the ground's), `w` wide; `rail`: with a railing of that colour on both sides */
    steps?: readonly { lo: Foot; hi: Foot; w: number; rail?: string }[];
    /** where one goes in: the middle, the way the wall runs there (radians from east towards south), how wide */
    gates?: readonly { at: XZ; angle: number; w: number; iron?: boolean; h?: number }[];
    paths?: readonly { pts: readonly XZ[]; w: number; colour?: string }[];
    /** quarters of graves: the middle, the way the rows run, how long and how deep (`headstones` in town-kit) */
    graves?: readonly { at: XZ; angle: number; l: number; w: number; row?: number; gap?: number; full?: number }[];
    hedges?: readonly { pts: readonly XZ[]; w?: number; h?: number }[];
    /** x, z, how high it is, how far out its crown goes, what it is */
    trees?: readonly (readonly [x: number, z: number, high: number, crown: number, sp: Species])[];
    /** x, z; a third word for one that isn't as the rest of them */
    lamps?: readonly (readonly [x: number, z: number, kind?: 'ball' | 'lantern'])[];
    /** what the lamps are: a ball of glass or a lantern, on a post of a colour */
    lamp?: { ball?: boolean; post?: string };
    /** flagpoles, without a flag */
    poles?: readonly XZ[];
    /** x, z and the way the bench runs */
    benches?: readonly (readonly [number, number, number])[];
};

/** Whether a headstone may stand at (x, z): clear of the paths, the hedges, the walls, the trunks and every house (pure). */
export function mayStand(p: ChurchyardPlan, houses: readonly (readonly XZ[])[], x: number, z: number): boolean {
    const off = (lines: readonly { pts: readonly XZ[]; w?: number }[] | undefined, w: number, room: number) => !lines?.some((l) => lineDist(l.pts, x, z) < (l.w ?? w) / 2 + room);
    return off(p.paths, 2, 0.7) && off(p.hedges, 0.7, 0.8) && off(p.walls, 0.7, 1) && off(p.rails, 0.2, 1) && off(p.steps?.map((s) => ({ pts: [[s.lo[0], s.lo[1]], [s.hi[0], s.hi[1]]] as const, w: s.w })), 2, 0.7) && !p.trees?.some((t) => Math.hypot(t[0] - x, t[1] - z) < 1.6)
        && !p.lamps?.some((l) => Math.hypot(l[0] - x, l[1] - z) < 0.8) && !p.benches?.some((b) => Math.hypot(b[0] - x, b[1] - z) < 1.8) && !houses.some((h) => outsideDist(h, x, z) < 2.2);
}
