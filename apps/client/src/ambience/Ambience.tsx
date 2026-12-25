// The town's soundscape: what is around you (sense.ts) and the hour, season and weather (air.ts)
// set the layers (mix.ts, engine.ts); birds sing from the trees (singers.ts) and the flocks you
// see chatter. Everything goes through the menu's "Omgivning" volume and ducks under voices and
// the radio. Ten light updates a second, nothing per frame, and nothing at all while it is off.
import { hashString } from '@elmhood/protocol';
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import { Vector3 } from 'three';
import { me } from '../state.ts';
import { hallUi } from '../hall/notes.ts';
import { rideView } from '../rideview/state.ts';
import { ride as busRide } from '../buses/riding.ts';
import { rideUi } from '../trains/riding.ts';
import { keepAudioRunning } from '../voice/unlock.ts';
import { speaking } from '../voice/mesh.ts';
import { voiceHud } from '../voice/mic.ts';
import { radio } from '../radio/store.ts';
import { musicTaken } from '../radio/ownMusic.ts';
import { music } from '../music/store.ts';
import { tileData } from '../world/tileIndex.ts';
import { rng } from '../world/nature/rand.ts';
import { serverNow } from '../trains/timetable.ts';
import { birdPose, newPose } from '../wildlife/birds.ts';
import { liveFlocks, scaredFlocks } from '../wildlife/liveFlocks.ts';
import { environment } from '../sky/environment.ts';
import { airOf, newAir } from './air.ts';
import { ambienceBus } from './bus.ts';
import { aloft } from './town.ts';
import { inPlane } from '../airplane/riding.ts';
import { inBasket } from '../balloon/riding.ts';
import { windAloft } from '../balloon/sound.ts';
import { heightAt } from '../world/terrain.ts';
import { AmbienceEngine } from './engine.ts';
import { carry, duck, hushGain, mix, panOf, silence, snowHush } from './mix.ts';
import { nowhere, RAIL_EAR, sense, sounding, tileDist, type Sounding } from './sense.ts';
import { KIND, singersIn, SLOT, type Singing } from './singers.ts';
import { sing } from './songs.ts';
import { AMBIENCE_OFF, ambienceGain } from './store.ts';
import { TownSounds } from './townSounds.ts';
import { graphsAt, trackDist } from './tracks.ts';

const TICK = 0.1;          // s between updates
const LOOK = 2;            // m walked before looking around again
const EAR = 120;           // m: no bird is heard beyond
const FLOCK_EAR = 55;
const CHATTER = 1.5;       // s per slot in which a flock's bird calls or not

/** For the probe (probe.ts). */
export const ambienceProbe = { engine: null as AmbienceEngine | null };

export const Ambience = component((ctx) => {
    if (AMBIENCE_OFF) return () => null;
    const three = useThree();
    const stopUnlock = keepAudioRunning(ambienceBus().ac);
    const engine = new AmbienceEngine();
    ambienceProbe.engine = engine;

    const place = nowhere(), air = newAir(), levels = silence();
    const near: Sounding[] = [], birds: Singing[] = [];
    const fwd = new Vector3();
    const town = new TownSounds(engine, place, air);
    const pose = newPose();
    let acc = 0, slow = 1e9, lookX = 1e9, lookZ = 1e9, lookTiles = -1, slot = -1, chat = -1;

    const onVisibility = () => { if (document.hidden) engine.setMaster(0, 0.05); };
    document.addEventListener('visibilitychange', onVisibility);

    /** Look around: after a few steps, or when more tiles have loaded. */
    const look = (x: number, z: number) => {
        const hall = hallUi.hall || ((busRide.key || rideUi.inside) && !rideView.on) ? 1 : 0;   // in a bus too: the town outside is muffled (buses/sound.ts)
        if (Math.hypot(x - lookX, z - lookZ) < LOOK && tileData.size === lookTiles && place.hall === hall) return;
        lookX = x; lookZ = z; lookTiles = tileData.size;
        near.length = 0;
        for (const t of tileData.values()) if (tileDist(t.bounds, x, z) < EAR) near.push(sounding(t));
        sense(x, z, near, trackDist(x, z, RAIL_EAR, graphsAt(x, z)), !!hall, place);
    };

    /** The birds that start singing in this slot. */
    const singers = (x: number, z: number, now: number) => {
        const s = Math.floor(now / 1000 / SLOT);
        if (s === slot) return;
        const late = now / 1000 - s * SLOT;
        slot = s;
        if (late > 1) return; // just started, or back from a pause: from the next slot on
        for (const t of near) {
            birds.length = 0;
            singersIn(hashString(`song:${t.id}`), t.nTrees, (i) => t.trees[i * 3 + 2] === 1, s, air, birds);
            for (const b of birds) {
                const dx = t.trees[b.tree * 3]! - x, dz = t.trees[b.tree * 3 + 1]! - z;
                const d = Math.hypot(dx, dz, 8), k = KIND[b.species]; // up in the crown
                const g = k.gain * carry(d, k.reach);
                if (g > 0.003) engine.song(sing(b.species, rng(b.seed)), g, panOf(dx, dz, fwd.x, fwd.z), d, Math.max(0, b.delay - late));
            }
        }
    };

    /** The flocks drawn in the trees (Birds.tsx) chatter, most when they take off. */
    const flocks = (x: number, z: number, now: number) => {
        const s = Math.floor(now / 1000 / CHATTER);
        if (s === chat) return;
        chat = s;
        const awake = air.sun > -5 ? 1 : 0;
        for (const list of liveFlocks.values()) for (const f of list) {
            if (Math.hypot(f.trees[0]!.x - x, f.trees[0]!.z - z) > 220) continue;
            const r = rng((f.seed ^ Math.imul(s, 0x9e3779b1)) >>> 0);
            birdPose(f, Math.floor(r() * f.birds.length), now / 1000, pose, scaredFlocks.get(f.id));
            const d = Math.hypot(pose.x - x, pose.y - me.position.y, pose.z - z);
            if (d > FLOCK_EAR || r() > (pose.flying ? 0.95 : 0.35 * awake)) continue;
            engine.song(sing(f.kind, r), 0.35 * carry(d, FLOCK_EAR), panOf(pose.x - x, pose.z - z, fwd.x, fwd.z), d, r() * 0.6);
        }
    };

    useTimedFrame('ljud', (_, dt) => {
        engine.prepare();
        acc += dt;
        if (acc < TICK) return;
        const step = acc;
        slow += acc; acc = 0;
        const gain = ambienceGain();
        engine.setMaster(document.hidden ? 0 : gain * hushGain(snowHush(air)) * duck(speaking.size > 0, (!!radio.station && !radio.blocked && !musicTaken()) || music.playing, voiceHud.speaking));
        if (!engine.alive) return;
        if (slow > 1) { slow = 0; airOf(environment, air); }
        const x = me.position.x, z = me.position.z;
        three.camera!.getWorldDirection(fwd);
        if (gain > 0) look(x, z);
        // high over the town (in the balloon, the jump plane) it is quieter, all but the wind
        mix(place, air, levels);
        const up = inBasket() || inPlane() ? aloft(me.position.y - (heightAt(x, z) ?? me.position.y)) : 1;
        if (up < 1) for (const k of Object.keys(levels) as (keyof typeof levels)[]) if (k !== 'wind') levels[k] *= up;
        if (inBasket()) levels.wind = Math.max(levels.wind, windAloft(me.position.y - (heightAt(x, z) ?? me.position.y)));
        engine.set(levels, panOf(place.waterX * 20, place.waterZ * 20, fwd.x, fwd.z), snowHush(air), gain === 0);
        if (gain === 0 || document.hidden) { engine.sweep(); return; }
        const now = serverNow();
        town.tick(Math.min(step, 0.5), now, fwd.x, fwd.z);
        singers(x, z, now);
        flocks(x, z, now);
    });

    ctx.onUnmounted(() => {
        document.removeEventListener('visibilitychange', onVisibility);
        stopUnlock();
        engine.dispose();
        ambienceProbe.engine = null;
    });
    return () => null;
});
