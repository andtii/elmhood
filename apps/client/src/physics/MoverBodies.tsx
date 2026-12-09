// Deer, boar and commuters as bodies: every feed (feeds.ts) becomes a set of kinematic capsules
// (capsules.ts) each tick, so loose props bounce off them and the local player bumps into them
// (crowd.ts). The layers react to the player as they always did (deer and boar run off).
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { onTick } from './loop.ts';
import { addMoverSource } from './movers.ts';
import { CapsuleSet } from './capsules.ts';
import { feeds } from './feeds.ts';

export const MoverBodies = component((ctx) => {
    const rapier = useRapier();
    const R = rapier.rapier!;
    const sets = new Map<string, { set: CapsuleSet<string>; off: () => void }>();

    const offTick = onTick('pre', (_dt, world) => {
        for (const [name, f] of feeds) {
            let s = sets.get(name);
            if (!s) {
                const set = new CapsuleSet<string>(R);
                s = { set, off: addMoverSource(set.source) };
                sets.set(name, s);
            }
            s.set.begin();
            for (let i = 0; i < f.n; i++) {
                const it = f.items[i];
                s.set.put(world, it.key, it.x, it.y, it.z, it.r, it.h, f.t);
            }
            s.set.end(world);
        }
    });

    ctx.onUnmounted(() => {
        offTick();
        for (const s of sets.values()) { s.off(); s.set.clear(rapier.world); }
        sets.clear();
    });
    return () => null;
});
