// The secret portal in the wood (docs/agents/87-strand.md): there only for who has walked up to it, with nothing that tells
// of it from afar but a light in the sky for who stands on the southern lookout tower (glow.ts), and a deep pulse one hears within 60 m (hum.ts), and the beach behind it (beach.ts) while one is there. What the beach changes, the sun and the summer,
// goes by where one is, so whichever way one leaves, by the portal, the map or a friend, the town is as it was.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import { Group } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me, teleport, travel } from '../state.ts';
import { say } from '../hud/say.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { solidMesh } from '../physics/solidMesh.ts';
import { trunkTrimesh } from '../physics/trunks.ts';
import { environment, setOverrides } from '../sky/environment.ts';
import { watched } from '../version/watch.ts';
import { heightAt } from '../world/terrain.ts';
import { loadTile } from '../world/tileIndex.ts';
import { arch, type Arch } from './arch.ts';
import type { Beach } from './beach.ts';
import { glowing, makeGlow } from './glow.ts';
import { shadersFor } from '../world/shadersAhead.ts';
import { arrived, found } from './found.ts';
import { Hum } from './hum.ts';
import { FIELD_OUT, onStrand, shine, SHORE_OUT, WOOD } from './place.ts';
import { strand, strandPress, walked } from './state.ts';

/** A July afternoon on Menorca, whatever Älmhult has. */
const SUMMER = 'time=15:20&date=2026-07-08&weather=clear';
/** The light one steps into has come up after so long, and is gone at the latest after so long (s). */
const VEIL = 0.4, MOST = 9;
/** So long after one has come out (s) a line says how to get home. */
const HINT = 8;
/** The light over the wood comes up so slowly once one stands up in the tower, and goes so fast (s). */
const RISE = 5, FALL = 2;
const AT_FIELD = tileOfWorld(FIELD_OUT.x, FIELD_OUT.z), FIELD = tileId(AT_FIELD.tx, AT_FIELD.ty);
const loadBeach = watched(() => import('./beach.ts'));

export const Strand = component((ctx) => {
    const { rapier, world } = useRapier(), root = new Group();
    root.name = 'strand portals';
    /** The light over the wood, seen from the lookout tower only; how much of it there is now. */
    let glow: ReturnType<typeof makeGlow> | null = null, lit = 0;
    const hum = new Hum();
    let gate: Arch | null = null, solid = -1, t = 0, since = 0, hint = 0, to: 'there' | 'home' | '' = '';
    /** all of the beach can be drawn: the light stays till then */
    let whole = false;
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
    /** The airfield one lands at, fetched while one is on the beach: '' not asked for, 'no' it didn't come. */
    let field: '' | 'coming' | 'here' | 'no' = '';
    const fetchField = () => {
        if (field === 'coming' || field === 'here') return;
        field = 'coming';
        void Promise.resolve(loadTile(FIELD)).then(() => { field = 'here'; }, () => { field = 'no'; });
    };
    const leave = () => { if (!beach) return; root.remove(beach.object); beach.dispose(); beach = null; setOverrides(location.search); };
    const done = () => { to = ''; strand.going = false; };
    const refuse = (why: string) => { done(); strandPress.refused = true; say(why); };

    useTimedFrame('strand', (_s, raw) => {
        const dt = Math.min(raw, 0.1), here = onStrand(me.position.x, me.position.z);
        t += dt;
        if (strandPress.pressed) {
            strandPress.pressed = false;
            if (!to && !travel.target) { to = here ? 'home' : 'there'; since = 0; strand.going = true; strand.prompt = ''; if (here) fetchField(); else fetchBeach(); }
        }
        if (to) {
            since += raw;
            if (to === 'there' && !beach) {
                if (failed && !coming) { refuse('Portalen skimrar bara. Försök igen om en stund.'); }
                else if (coming && since > VEIL && world && rapier) {
                    setOverrides(SUMMER);
                    beach = coming.makeBeach(world, rapier);
                    root.add(beach.object);
                    whole = false;
                    void shadersFor(beach.object).then(() => { whole = true; });
                    teleport(SHORE_OUT.x, SHORE_OUT.z, SHORE_OUT.yaw);
                }
            } else if (to === 'home' && here) {
                // (without the network one stays, rather than stand nowhere)
                if (field === 'no' || since > MOST) { refuse('Inget plan går just nu. Försök igen om en stund.'); }
                else if (field === 'here' && since > VEIL) { leave(); teleport(FIELD_OUT.x, FIELD_OUT.z, FIELD_OUT.yaw); }
            } else if (since > VEIL + 0.3 && !travel.target && (to === 'home' || whole) || since > MOST) { if (to === 'there' && here) { hint = HINT; fetchField(); void arrived(); } else if (to === 'home' && !here) say('Välkommen hem! Du har landat på Möcklanda.', 5000); done(); }
        }
        if (hint > 0 && ((hint -= dt) <= 0 || !here)) { hint = 0; if (here) say('Vill du hem? Gå genom portalen till flygplatsen, till höger.', 6000); }
        // gone some other way: the map, a friend, a game
        if (beach && !onStrand(me.position.x, me.position.z)) leave();
        beach?.tick(dt, me.position.x, me.position.z, me.yaw);
        beach?.tell(found.count, found.mine);
        if (walked.shown && !here) { if (!gate) summon(); } else if (gate) banish();
        const now = performance.now() / 1000;
        gate?.tick(dt, t, shine(Math.hypot(me.position.x - WOOD.x, me.position.z - WOOD.z)) * (0.95 - 0.3 * environment.daylight) * (0.62 + 0.38 * hum.pulse(now)));
        hum.tick(now, me.position.x, me.position.z, me.yaw, walked.here);
        const up = glowing(me.position.x, me.position.y, me.position.z, heightAt);
        lit = Math.max(0, Math.min(1, lit + (up ? dt / RISE : -dt / FALL)));
        if (lit > 0 && !glow) { glow = makeGlow(heightAt(WOOD.x, WOOD.z) ?? me.position.y); root.add(glow.object); }
        else if (!lit && glow) { root.remove(glow.object); glow.dispose(); glow = null; }
        glow?.tick(lit, t, environment);
    });
    ctx.onUnmounted(() => { banish(); glow?.dispose(); leave(); done(); });
    return () => <primitive object={root} />;
});
