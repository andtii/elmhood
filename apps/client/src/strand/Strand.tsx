// The secret portal in the wood (docs/agents/86-strand.md): there only for who has walked up to it, with nothing that tells
// of it from afar, and the beach behind it (beach.ts) while one is there. What the beach changes, the sun and the summer,
// goes by where one is, so whichever way one leaves, by the portal, the map or a friend, the town is as it was.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Group } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me, teleport, travel } from '../state.ts';
import { say } from '../hud/say.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { solidMesh } from '../physics/solidMesh.ts';
import { trunkTrimesh } from '../physics/trunks.ts';
import { setOverrides } from '../sky/environment.ts';
import { watched } from '../version/watch.ts';
import { heightAt } from '../world/terrain.ts';
import { arch, type Arch } from './arch.ts';
import type { Beach } from './beach.ts';
import { onStrand, SHORE_OUT, WOOD, WOOD_BACK } from './place.ts';
import { strand, strandPress, walked } from './state.ts';

/** A July afternoon on Menorca, whatever Älmhult has. */
const SUMMER = 'time=15:20&date=2026-07-08&weather=clear';
/** The light one steps into has come up after so long, and is gone at the latest after so long (s). */
const VEIL = 0.4, MOST = 9;
/** The greeting stands so long (s). */
const GREET = 6;
const loadBeach = watched(() => import('./beach.ts'));

export const Strand = component((ctx) => {
    const { rapier, world } = useRapier(), root = new Group();
    root.name = 'strand portals';
    let gate: Arch | null = null, solid = -1, t = 0, since = 0, greet = 0, to: 'there' | 'home' | '' = '';
    let beach: Beach | null = null, coming: Awaited<ReturnType<typeof loadBeach>> | null = null, asked = false, failed = false;

    const summon = () => {
        const g = heightAt(WOOD.x, WOOD.z);
        if (g == null) return;
        gate = arch(WOOD, g, true);
        root.add(gate.object);
        if (world && rapier) solid = solidMesh(world, rapier, trunkTrimesh(gate.sides));
        fetchBeach();   // (so that going through works though the network goes)
    };
    const banish = () => { if (!gate) return; root.remove(gate.object); gate.dispose(); gate = null; dropCollider(world, solid); solid = -1; };
    const fetchBeach = () => {
        if (coming || asked) return;
        asked = true; failed = false;
        void loadBeach().then((m) => { coming = m; }, () => { failed = true; }).finally(() => { asked = false; });
    };
    const leave = () => { if (!beach) return; root.remove(beach.object); beach.dispose(); beach = null; setOverrides(location.search); };
    const done = () => { to = ''; strand.going = false; };

    useTimedFrame('strand', (_s, raw) => {
        const dt = Math.min(raw, 0.1), here = onStrand(me.position.x, me.position.z);
        t += dt;
        if (strandPress.pressed) {
            strandPress.pressed = false;
            if (!to && !travel.target) { to = here ? 'home' : 'there'; since = 0; strand.going = true; strand.prompt = false; if (!here) fetchBeach(); }
        }
        if (to) {
            since += raw;
            if (to === 'there' && !beach) {
                if (failed && !coming) { done(); say('Portalen skimrar bara. Försök igen om en stund.'); }
                else if (coming && since > VEIL && world && rapier) {
                    setOverrides(SUMMER);
                    beach = coming.makeBeach(world, rapier);
                    root.add(beach.object);
                    teleport(SHORE_OUT.x, SHORE_OUT.z, SHORE_OUT.yaw);
                }
            } else if (to === 'home' && here && since > VEIL) { leave(); teleport(WOOD_BACK.x, WOOD_BACK.z, WOOD_BACK.yaw, 'spot'); }
            else if (since > VEIL + 0.3 && !travel.target || since > MOST) { if (to === 'there' && here) { greet = GREET; strand.welcome = true; } done(); }
        }
        if (greet > 0 && ((greet -= raw) <= 0 || !here)) { greet = 0; strand.welcome = false; }
        // gone some other way: the map, a friend, a game
        if (beach && !onStrand(me.position.x, me.position.z)) leave();
        beach?.tick(dt, me.position.x, me.position.z);
        if (walked.shown && !here) { if (!gate) summon(); } else if (gate) banish();
        gate?.tick(dt, t);
    });
    ctx.onUnmounted(() => { banish(); leave(); done(); strand.welcome = false; });
    return () => <primitive object={root} />;
});
