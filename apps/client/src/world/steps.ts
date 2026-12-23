// Hand-made content (a tile.tsx, a building.tsx) built in parts, so a big one never takes a frame
// for itself (AGENTS.md section 29). The build is a generator that yields between parts:
//
//   const root = new Group();
//   inParts(ctx, root, (function* () {
//       addColliders(); // what others read (colliders, gaps, doors, routes): before the first yield
//       root.add(walls()); yield;
//       root.add(signs()); yield;
//       root.add(trees());
//   })(), `${tile.id} tile`);
//   return () => <primitive object={root} />;
//
// The first part runs at once, where the component is mounted, as all of it did before; the rest a
// part a step (world/slots.ts) in the frames after. `root` is shown only when the last part is done,
// so nobody sees half a street. A component that goes before it is done stops there: the
// generator is finished (its `finally` runs) and its onUnmounted frees what was made.
import type { Object3D } from 'three';
import { timed } from '../meter/timing.ts';
import { stepThrough, type Parts } from './slots.ts';

/** The stepped builds: `n` how many are done (Tile.tsx lets go of their vertices then, letGo.ts;
 *  Shops.tsx looks for a shop's wall again), `pending` how many are under way. */
export const handBuilt = { n: 0, pending: 0 };

/** Builds `parts` into `root` (hidden until done) over the frames to come. Resolves true when built,
 *  false when the component went first. `what` names it in the performance overlay. */
export function inParts(ctx: { onUnmounted(f: () => void): void }, root: Object3D, parts: Parts, what = ''): Promise<boolean> {
    let gone = false;
    ctx.onUnmounted(() => { gone = true; });
    root.visible = false;
    const show = () => { root.visible = true; handBuilt.n++; return true; };
    // the first part where it is mounted
    let first: IteratorResult<unknown, unknown>;
    try { first = timed('handgjort', () => parts.next(), what); } catch (e) { parts.return?.(undefined); return Promise.reject(e); }
    if (first.done) return Promise.resolve(show());
    handBuilt.pending++;
    const over = () => { handBuilt.pending--; };
    return stepThrough(parts, () => gone, (f) => timed('handgjort', f, what), true).then((ok) => { over(); return ok && !gone ? show() : false; }, (e) => { over(); throw e; });
}
