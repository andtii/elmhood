// The taxi's trips in the scene: nothing until somebody first drives one, then TripRun.ts.
import { component } from 'sigx';
import { Group } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { watched } from '../version/watch.ts';
import type { TripRun } from './TripRun.ts';
import { mine } from './taxis.ts';

export const tripProbe = { run: null as TripRun | null };

export const Trips = component((ctx) => {
    const root = new Group();
    let run: TripRun | null = null, asked = false, gone = false;
    useTimedFrame('taxiturer', (_, dt) => {
        if (run) { run.update(Math.min(dt, 0.1)); return; }
        if (!mine.on || mine.kind !== 'taxi' || asked) return;
        asked = true;
        void watched(() => import('./TripRun.ts'))().then((m) => {
            if (gone) return;
            run = tripProbe.run = new m.TripRun();
            root.add(run.root);
        }).catch(() => { asked = false; });
    });
    ctx.onUnmounted(() => { gone = true; run?.dispose(); tripProbe.run = null; });
    return () => <primitive object={root} />;
});
