// The post's rounds near the player (post.ts): fetched when there is somebody on one, made into walks one at a time, and only those
// that come by here. Asked now and then by Townsfolk.tsx.
import { dayOf } from './clock.ts';
import type { Walk } from './plan.ts';
import { postDay, roundNear, roundWalk, roundAt, type Rounds } from './post.ts';
import type { Town } from './town.ts';

const load = async () => { const r = await fetch('/post.json'); if (!r.ok) throw new Error(`post.json: ${r.status}`); return await r.json() as Rounds; };
let rounds: Rounds | null = null, asked = -Infinity;
/** A round is made when its carrier is within the view and this (m). */
const MARGIN = 150;
/** From the first round's beginning to the last one's end (h). */
const LAST = 5.2;

/** Puts the rounds that come by (x, z) at moment `t` in `town`, whose key is `key`; at most one more a call. */
export function postHere(town: Town, key: string, t: number, x: number, z: number, view: number) {
    const day = dayOf(t);
    if (!postDay(day) || t < roundAt(day, 0) || t > roundAt(day, 0) + LAST * 3_600_000) { town.post.clear(); return; }
    if (!rounds) {
        // (asked for again after a while when it didn't come)
        if (performance.now() - asked > 30_000) { asked = performance.now(); void load().then((r) => { rounds = r; }, () => {}); }
        return;
    }
    const list = rounds[key];
    if (!list) return;
    for (const [id, l] of town.post) if (l.some((w) => w.day !== day)) town.post.delete(id);
    for (let i = 0; i < list.length; i++) {
        const id = `${day}.${i}`;
        if (town.post.has(id) || roundNear(list[i]!, roundAt(day, i), t, x, z) > view + MARGIN) continue;
        const w: Walk | null = roundWalk(town.net, list[i]!, key, i, day);
        town.post.set(id, w ? [w] : []);
        return;
    }
}
