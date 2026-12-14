// The cars drawn: those of the graph the player is on and, near a road that goes on into another town's graph
// (town/links.gen.json, @elmhood/traffic links.ts), that town's too, so a car is seen driving on where it is handed
// over. Asked as one CarView by the drawing, the colliders and the sounds (store.ts `traffic.view`). Each car is in one
// graph at a time (areas.ts takes it out of the other when it comes), and its id is the same in both.
import type { CarPose, CarView } from '@elmhood/traffic';

type Cars = CarView['cars'];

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

    /** The road edge (roads.gen.json id, '' in a junction) car `id` is on, as of its last pose. */
    edgeOf(id: number): string | null {
        const v = this.of(id), c = v?.cars.get(id);
        if (!v || !c) return null;
        const p = v.g.paths[c.cur.lane];
        return p && p.edge >= 0 ? v.g.edgeIds[p.edge]! : '';
    }
}
