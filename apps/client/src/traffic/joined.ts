// The cars drawn: those of the graph the player is on and, near a road that goes on into another town's graph
// (town/links.gen.json, @elmhood/traffic links.ts), that town's too, so a car is seen driving on where it is handed
// over. Asked as one CarView by the drawing, the colliders and the sounds (store.ts `traffic.view`). Each car is in one
// graph at a time (areas.ts takes it out of the other when it comes), and its id is the same in both.
import type { CarPose, CarView, Graph } from '@elmhood/traffic';

type Cars = CarView['cars'];

/** Where on the roads something is: on the edge `edge` (roads.gen.json id); or, from one edge over to
 *  the next through a node, `k` (0..1) of the way from `edge` to `to`. */
export type OnRoad = { edge: string; to: string; k: number };

/** The road `s` metres into a path of the graph. */
export function onRoad(g: Graph, path: number, s: number): OnRoad {
    const p = g.paths[path], id = (lane: number) => g.edgeIds[g.paths[lane]?.edge ?? -1] ?? '';
    if (!p) return { edge: '', to: '', k: 0 };
    if (!p.conn) return { edge: id(path), to: '', k: 0 };
    return { edge: id(p.from), to: id(p.next[0] ?? -1), k: Math.max(0, Math.min(1, s / (p.len || 1))) };
}

export class JoinedView {
    /** the graph the player is on first, then the linked towns' loaded near a link */
    views: CarView[] = [];
    private merged: Cars = new Map();
    private stamp = -1;
    /** bumped whenever any of the views changed (areas.ts) */
    version = 0;

    /** Every car of every view (rebuilt only after a change). */
    get cars(): Cars {
        if (this.stamp !== this.version) {
            this.merged = this.views.length === 1 ? this.views[0]!.cars : new Map();
            if (this.views.length > 1) for (const v of this.views) for (const [id, c] of v.cars) this.merged.set(id, c);
            this.stamp = this.version;
        }
        return this.merged;
    }

    /** The view that has car `id`. */
    of(id: number): CarView | undefined {
        for (const v of this.views) if (v.cars.has(id)) return v;
        return undefined;
    }

    exact(id: number, t: number, out: CarPose): boolean { return this.of(id)?.exact(id, t, out) ?? false; }
    pose(id: number, t: number, out: CarPose): boolean { return this.of(id)?.pose(id, t, out) ?? false; }
    signals(id: number, v: number): number { return this.of(id)?.signals(id, v) ?? 0; }

    /** The road car `id` is on, as of its last pose: null when we don't have the car. */
    roadOf(id: number): OnRoad | null {
        const v = this.of(id), c = v?.cars.get(id);
        return v && c ? onRoad(v.g, c.cur.lane, c.cur.s) : null;
    }
}
