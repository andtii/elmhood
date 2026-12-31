// Draws other players from the network state. Objects are managed imperatively (no
// re-render per packet); positions are written every frame.
import { costumeOf } from '../kuller/costume.ts';
import { remoteDress, sameWorld, shownName } from '../adventure/wear.ts';
import { atWheel, wrapAngle } from '@elmhood/protocol';
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { Group } from 'three';
import { me } from '../state.ts';
import { walkerY } from '../world/terrain.ts';
import { remotes, poseAt, INTERP_DELAY } from './net.ts';
import { onToy } from '../swings/figure.ts';
import { type Avatar } from '../player/avatar.ts';
import { makeKullerAvatar, seedOf } from '../kuller/avatar.ts';
import { decodeLook } from '../kuller/lookCode.ts';
import { DEFAULT_LOOK, randomLook } from '../kuller/look.ts';
import { isWaitingHost, play } from '../games/state.ts';
import { makeGlow, type Glow } from '../games/glow.ts';
import { towards, FRIENDS_IN } from '../selfie/frame.ts';
import { isFriend, phone, selfie } from '../selfie/state.ts';
import { inTheWay, tableSight } from '../games/sight.ts';
import { veil } from '../games/veil.ts';
import { Sprite } from 'three';
import { speaking } from '../voice/mesh.ts';
import { lookTo, mouths } from '../voice/mouths.ts';
import { showTalking } from '../voice/talkIndicator.ts';
import { showBubble, stateTalks } from '../voice/talkFlag.ts';
import { RiddenBike } from '../bikes/model.ts';
import { alongs, riders } from '../bikes/store.ts';
import { speechOf } from '../chat/store.ts';
import { BLOCKED_TAG, GREY, isBlockedId, silencedId } from '../safety/store.ts';
import { showSpeech } from '../chat/speech.ts';
import { GearRig } from '../glide/gear.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { coldSki, WETSUIT } from '../waterski/wear.ts';
import { alongVehicle } from '../vehicles/along.ts';
import { inTrain, type Rider } from '../trains/inside/others.ts';
import { RiddenBoard } from '../skateboard/model.ts';
import { boardKindOf, isBoardId } from '../skateboard/parks.ts';
import { isCarId } from '../taxi/carIds.ts';
import { alongTaxi } from '../taxi/taxis.ts';
import { figureOf } from '../townsfolk/company.ts';
import { boardTip } from '../skateboard/tip.ts';
import { DARK } from '../flashlight/state.ts';
import { OtherTorches } from '../flashlight/others.ts';
import { light } from '../sky/materials.ts';
import { useThree } from '@sigx/three';

/** Somebody in a train is drawn within this of us (m): farther off its panes show nobody. */
const INSIDE = 45;

/** Each remote player's avatar root by id (voice chat hangs their voice on it). */
export const avatarGroups = new Map<number, Group>();

/** Who of them is in a bus or in a train's inside now. */
export const ridesIn = new Set<number>();

/** Stands for the look of a player we block: a plain grey figure (safety/). */
const BLOCKED = 'blocked';

/** The player's own figure, or (older clients without one) a look picked from their name. */
function avatarFor(name: string, code: string, dress = '', tag = name): Avatar {
    if (code === BLOCKED) return makeKullerAvatar(GREY, tag, seedOf(name), false);
    let s = Math.floor(seedOf(name) * 2147483646) + 1;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const look = decodeLook(code) ?? (name ? randomLook(r) : DEFAULT_LOOK);
    return makeKullerAvatar(look, tag, seedOf(name), false, costumeOf(dress));
}

type Latest = { samples: { e: { anim?: string; costume?: string; adv?: number; torch?: boolean } }[] };
/** A remote player's level in Liatorp Adventures (0: not in it), from their newest state. */
const advOf = (r: Latest) => r.samples[r.samples.length - 1]?.e.adv ?? 0;
/** The costume a remote player is drawn in now (adventure/wear.ts), from their newest state. */
const dressOf = (r: Latest) => (coldSki(r.samples[r.samples.length - 1]?.e.anim ?? '') ? WETSUIT : remoteDress(r.samples[r.samples.length - 1]?.e.costume, advOf(r)));

type Entry = { a: Avatar; look: string; name: string; tag: string; dress: string; glow?: Glow; x: number; y: number; z: number; vx: number; vy: number; vz: number; fresh: boolean; /** which way they are drawn turned while they look into our phone */ facing: number; bike?: RiddenBike; /** in a taxi: the figure isn't drawn */ inCar?: boolean; board?: RiddenBoard; gear?: GearRig; /** left out of a table's camera (games/sight.ts) */ veiled: '' | 'tag' | 'all' };

export const RemotePlayers = component((ctx) => {
    const root = new Group();
    root.name = 'remote-players';
    const avatars = new Map<number, Entry>();
    const pose: Rider = { x: 0, y: 0, z: 0, yaw: 0, anim: 'idle', speed: 0, dir: 0 };
    const hiding = new Set<number>();
    const three = useThree();
    let torches: OtherTorches | null = null;    // made when the first flashlight is lit (flashlight/)
    /** Whom player `id` may be talking with: us and the others that are drawn. */
    function* others(id: number) { yield me.position; for (const [o, e] of avatars) if (o !== id && e.a.group.visible) yield e; }
    const drop = (e: Entry) => { e.gear?.dispose(); e.board?.dispose(); root.remove(e.a.group); e.a.dispose(); if (e.glow) { root.remove(e.glow.group); e.glow.dispose(); } };

    useTimedFrame('spelare', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.1);
        const now = performance.now();
        hiding.clear();
        for (const g of play.games) if (g.phase === 'counting' || g.phase === 'seeking') for (const p of g.players) hiding.add(p);
        for (const [id, r] of remotes) {
            let e = avatars.get(id);
            // whom we block is a plain grey figure, called "blockerad" (they aren't told)
            const blocked = isBlockedId(id);
            const look = blocked ? BLOCKED : r.look, dress = blocked ? '' : dressOf(r), tag = blocked ? BLOCKED_TAG : shownName(r.name, advOf(r));
            if (e && (e.look !== look || e.name !== r.name || e.tag !== tag || e.dress !== dress)) { root.remove(e.a.group); e.a.dispose(); e.a = avatarFor(r.name, look, dress, tag); e.look = look; e.name = r.name; e.tag = tag; e.dress = dress; root.add(e.a.group); e.bike?.seat(e.a); e.board?.seat(e.a); e.inCar = false; }
            if (!e) {
                e = { a: avatarFor(r.name, look, dress, tag), look, name: r.name, tag, dress, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fresh: true, facing: 0, veiled: '' };
                avatars.set(id, e); root.add(e.a.group);
            }
            avatarGroups.set(id, e.a.group); // after a look change too
            poseAt(r, now, pose);
            const inBus = alongTaxi(id, now, pose) || alongVehicle(r, now, pose, INTERP_DELAY); // riding a bus: where they are in it now (vehicles/along.ts)
            // in a train: at their place in it when it has an inside (trains/inside/others.ts), else not drawn
            const aboard = inTrain(r.samples, now - INTERP_DELAY, pose);
            if (inBus || aboard) ridesIn.add(id); else ridesIn.delete(id);
            e.a.group.visible = aboard ? Math.hypot(pose.x - me.position.x, pose.z - me.position.z) < INSIDE : pose.anim !== RIDE_ANIM;
            // Liatorp Adventures is a world of its own: those in it and those outside don't see each other
            if (!sameWorld(advOf(r))) e.a.group.visible = false;
            if (blocked && selfie.on) e.a.group.visible = false;   // nobody blocked in a selfie
            if (!e.a.group.visible) { e.fresh = true; continue; }
            if (!inBus && !aboard) pose.y = walkerY(pose.x, pose.y, pose.z, pose.anim);
            e.a.group.position.set(pose.x, pose.y, pose.z);
            e.a.group.rotation.y = pose.yaw;
            // velocity from the interpolated motion, lightly smoothed (the animator smooths more);
            // a jump of > 150 m/s is a teleport, not motion
            if (!e.fresh && dt > 0) {
                const vx = (pose.x - e.x) / dt, vy = (pose.y - e.y) / dt, vz = (pose.z - e.z) / dt;
                if (Math.hypot(vx, vz) > 150) { e.vx = 0; e.vy = 0; e.vz = 0; }
                else { const k = Math.min(1, dt * 15); e.vx += (vx - e.vx) * k; e.vy += (vy - e.vy) * k; e.vz += (vz - e.vz) * k; }
            }
            e.x = pose.x; e.y = pose.y; e.z = pose.z; e.fresh = false;
            const rides = inBus || aboard, speed = rides ? pose.speed : Math.hypot(e.vx, e.vz);
            // direction of travel relative to facing, in rotation.y sense (forward = -z at yaw 0)
            const dir = rides ? pose.dir : speed > 0.05 ? Math.atan2(-e.vx, -e.vz) - pose.yaw : 0;
            // a friend who stands near looks into our phone and waves, or smiles: on our screen alone (selfie/)
            const poses = selfie.on && phone.at && speed < 0.3 && (pose.anim === 'idle' || pose.anim === 'blow') && Math.hypot(pose.x - me.position.x, pose.z - me.position.z) < FRIENDS_IN && isFriend(r.pid);
            if (poses) { pose.anim = (selfie.count > 0 || phone.snap) && id % 3 ? 'wave' : 'idle'; e.facing += wrapAngle(towards(pose.x, pose.z, phone.at!) - e.facing) * Math.min(1, dt * 6); e.a.group.rotation.y = e.facing; }
            else e.facing = pose.yaw;
            // on a swing, a seesaw, a slide: where that has them, leaning with it (swings/)
            if (e.a.group.rotation.x) e.a.group.rotation.x = 0;
            onToy(e.a.group, r.samples[r.samples.length - 1]?.e.seat, pose.yaw, pose.anim);
            const has = riders.get(id), taxi = isCarId(has), ridden = taxi ? undefined : has, board = isBoardId(ridden) ? ridden : undefined;
            if (e.bike && e.bike.id !== ridden) { e.bike.unseat(); e.bike = undefined; }
            if (e.board && e.board.id !== board) { e.board.dispose(); e.board = undefined; }
            if (board && !e.board) { e.board = new RiddenBoard(board, boardKindOf(board)); e.board.seat(e.a); }
            if (ridden && !board && !e.bike) { e.bike = new RiddenBike(ridden); e.bike.seat(e.a); }
            if (e.board) {
                // on a skateboard, a longboard or a kick scooter (skateboard/): the anim says what they do
                if (RiddenBoard.riding(pose.anim)) {
                    e.a.update(dt, 0, 'still', 0);
                    e.board.update(dt, pose.x, pose.y, pose.z, pose.yaw, { anim: pose.anim, tip: boardTip(pose, e.board.kind), v: speed, balance: 0 });
                } else { e.a.update(dt, speed, pose.anim, dir, id); e.board.update(dt, pose.x, pose.y, pose.z, pose.yaw, { anim: pose.anim, tip: 0, v: 0, balance: 0 }); }
            } else if (e.bike) {
                e.a.update(dt, 0, pose.anim === 'run' || pose.anim === 'walk' || pose.anim === 'idle' ? 'still' : pose.anim, 0);
                e.bike.update(dt, pose.x, pose.y, pose.z, pose.yaw, speed * Math.cos(dir));
            } else e.a.update(dt, speed, pose.anim, pose.anim === 'sled' ? 0 : dir, id);   // (a pulka points the way it slides)
            // in a taxi, at the wheel or along, they are the head behind its glass (traffic/Cars.tsx draws it); the name stays over its roof
            const sits = (taxi && atWheel(pose.anim)) || alongs.has(id);
            if (sits !== !!e.inCar) { e.inCar = sits; const f = figureOf(e.a); if (f) f.visible = !sits; }
            // under a parachute or on wings from Vattentornet, or falling from the plane with the parachute on the back (glide/gear.ts)
            const falls = pose.anim === 'fall', gear = falls ? 'chute' : pose.anim === 'chute' || pose.anim === 'wings' ? pose.anim : '';
            if (gear && !e.gear) e.gear = new GearRig();
            if (e.gear) {
                e.gear.show(gear, falls ? 0 : 1);
                e.gear.pose(e.a.group, pose.yaw, falls ? -Math.PI / 2 : gear === 'wings' ? -Math.PI / 2 + Math.atan2(e.vy, Math.max(speed, 1)) : 0, 0, falls ? '' : gear);
                if (!gear) { e.gear.dispose(); e.gear = undefined; }
            }
            // a flashlight in the dark
            const lit = light.night > DARK && !blocked && !!r.samples[r.samples.length - 1]?.e.torch;
            e.a.torch(lit);
            if (lit) (torches ??= new OtherTorches(root)).add(pose.x, pose.y, pose.z, pose.yaw, three.camera.position);
            // kurragömma: the host of a waiting game glows; during a round no name tags give anyone away
            const glowing = isWaitingHost(id);
            if (glowing && !e.glow) { e.glow = makeGlow(); root.add(e.glow.group); }
            if (e.glow) { e.glow.group.visible = glowing; e.glow.group.position.copy(e.a.group.position); if (glowing) e.glow.update(dt); }
            const hide = hiding.has(id) || selfie.on;
            e.a.group.traverse((o) => { if (o instanceof Sprite) o.visible = !hide; });
            const talks = showBubble(speaking.has(id), stateTalks(r), hide || silencedId(id));
            const own = hide ? undefined : mouths.of.get(id);
            e.a.talk(talks, own, talks ? lookTo(e.x, e.z, pose.yaw, others(id)) : NaN);
            showTalking(e.a.group, talks); // after the line above, which shows every Sprite
            showSpeech(e.a.group, hide ? '' : speechOf(id, now));
            const veiled = tableSight.now ? inTheWay(tableSight.now, pose.x, pose.y, pose.z, e.veiled) : '';
            veil(e.a.group, veiled, e.veiled);
            e.veiled = veiled;
        }
        torches?.flush(light.night);
        for (const [id, e] of avatars) if (!remotes.has(id)) { drop(e); avatars.delete(id); avatarGroups.delete(id); ridesIn.delete(id); }
    });

    ctx.onUnmounted(() => { torches?.dispose(); for (const e of avatars.values()) drop(e); avatars.clear(); avatarGroups.clear(); ridesIn.clear(); });
    return () => <primitive object={root} />;
});
