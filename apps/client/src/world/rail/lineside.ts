// The strip along the main line that is kept clear of trees, so that none can fall on its contact wires or its trains: the woods stand back from it in the tiles and
// between the towns, and grass and scrub grow there. How wide it is (KEPT) is a guess. The branch to Olofström, which has no wires, isn't in the file. Pure, tested.
import file from '../../../../../town/lineside.gen.json' with { type: 'json' };
import type { Clearing } from '../nature/clearings.ts';

/** So far from the middle of a track (m) no scattered tree stands. */
export const KEPT = 17;
const LINES = (file as { lines: number[][] }).lines.map((l) => { let x = 0, z = 0; return Array.from({ length: l.length / 2 }, (_, i): [number, number] => [x += l[2 * i]!, z += l[2 * i + 1]!]); });

/** In pieces: whoever asks what reaches a tile goes by a piece's ends. */
export const LINE_CLEARINGS: Clearing[] = LINES.flatMap((pts) => pts.slice(1).flatMap((q, i) => {
    const p = pts[i]!, n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 60) || 1, at = (k: number): [number, number] => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n];
    return Array.from({ length: n }, (_, k): Clearing => ({ pts: [at(k), at(k + 1)], r: KEPT }));
}));
