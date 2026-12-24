// Many small things of one model that lie on the ground near the camera, each on the slope where it is: the fallen leaves (litter.ts), the snow round the trunks (drifts.ts).
// Only those in view are drawn; they come and go as a whole when what hides them does (snow), also while the camera stands still.
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { asSeen, inView, mayBeInView } from '../asSeen.ts';
import { sampleGrid } from '../terrain.ts';
import { noGrass } from './noGrass.ts';
import type { PutStand } from './undergrowth.ts';

/** `y`: the height it lies at, where that isn't the ground's. */
export type Lying = { x: number; z: number; yaw: number; s: number; y?: number };

/** Has `list` drawn by `put` within `reach` m of the camera, shrinking to nothing over the last `grows`; one is `wide` m from its middle at `s` 1. What it gives takes it away.
 *  None in a room one can walk into (noGrass.ts), nor within `clear` m of one at `s` 1 (0: what the wind has gathered along its wall stays).
 *  `tint` writes one's colour, asked as it comes near (white else); `low`: how far down in the ground all of them are now, in metres at `s` 1. */
export function scatter(t: GenTile, list: readonly Lying[], put: ReturnType<PutStand>, { reach, grows, wide, hidden, low = () => 0, clear = 0, tint }: { reach: number; grows: number; wide: number; hidden: () => boolean; low?: () => number; clear?: number; tint?: (l: Lying, out: Float32Array, at: number) => void }): () => void {
    const n = list.length, m = new Float32Array(n * 16), c = new Float32Array(n * 3).fill(1), order = new Uint16Array(n), done = new Uint8Array(n), indoors = new Uint8Array(n), at = (x: number, z: number) => sampleGrid(t.terrain[0], x, z);
    const one = new Matrix4(), q = new Quaternion(), turn = new Quaternion(), up = new Vector3(0, 1, 0), slope = new Vector3(), p = new Vector3(), sv = new Vector3(), whole = new Float32Array(n * 16);
    const near = new Uint16Array(n);
    let rooms = 0, k = 0, away = false, lx = Infinity, lz = 0, down = 0;
    /** Has those in view drawn, but while they are hidden. */
    const fill = () => {
        let seen = 0;
        if (!away) for (let j = 0; j < k; j++) { const o = near[j]! * 16; if (mayBeInView(m[o + 12]!, m[o + 13]!, m[o + 14]!, 2 * wide)) order[seen++] = near[j]!; }
        put.set(m, c, order, 0, seen, 0);
    };
    const far = asSeen(t.bounds, reach, (x, z) => {
        // (asked again and again, also while the camera stands still, for snow comes and goes: little to do then)
        const was = away, deep = low();
        away = hidden();
        if (was === away && rooms === noGrass.version && Math.abs(deep - down) < 0.01 && Math.hypot(x - lx, z - lz) < 1.5) return;
        lx = x; lz = z; down = deep;
        if (rooms !== noGrass.version) { rooms = noGrass.version; list.forEach((l, i) => { indoors[i] = +noGrass.inRoom(l.x, l.z, clear * l.s); }); }
        k = 0;
        list.forEach((l, i) => {
            const d = Math.hypot(l.x - x, l.z - z);
            if (d >= reach || indoors[i]) return;
            if (!done[i]) {
                done[i] = 1;
                tint?.(l, c, i * 3);
                slope.set(at(l.x - 1, l.z) - at(l.x + 1, l.z), 2, at(l.x, l.z - 1) - at(l.x, l.z + 1)).normalize();
                one.compose(p.set(l.x, l.y ?? at(l.x, l.z), l.z), q.setFromUnitVectors(up, slope).multiply(turn.setFromAxisAngle(up, l.yaw)), sv.setScalar(l.s)).toArray(whole, i * 16);
            }
            const s = Math.min(1, (reach - d) / grows);
            for (let j = 0; j < 16; j++) m[i * 16 + j] = whole[i * 16 + j]! * (j < 12 ? s : 1);
            m[i * 16 + 13]! -= down * l.s;
            near[k++] = i;
        });
        fill();
    }, 0);
    const turned = inView(fill);
    return () => { far(); turned(); };
}
