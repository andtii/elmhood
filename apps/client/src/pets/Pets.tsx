// Draws the animals that follow players: ours and the others'. Which one somebody has is in their look
// code; where it is each page works out from how it draws its owner (follow.ts). A draw call for each
// kind's body, head, legs and tail, and none while nobody near has one.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { Color, Frustum, Group, Matrix4, Quaternion, Sphere, Vector3, Euler, type Camera } from 'three';
import { encodeLook } from '@elmhood/protocol';
import { useTimedFrame } from '../meter/timing.ts';
import { TOUCH } from '../device.ts';
import { me } from '../state.ts';
import { savedLook } from '../kuller/look.ts';
import { creator } from '../kuller/creatorState.ts';
import { figureMaterial } from '../kuller/material.ts';
import { remotes } from '../net/net.ts';
import { avatarGroups, ridesIn } from '../net/RemotePlayers.tsx';
import { sameWorld } from '../adventure/wear.ts';
import { isBlockedId } from '../safety/store.ts';
import { heightAt } from '../world/terrain.ts';
import { linbana } from '../paradis/state.ts';
import { ridden } from '../vehicles/rider.ts';
import { play } from '../games/state.ts';
import { inTheWay, tableSight } from '../games/sight.ts';
import { contactAt, SMALL_FAR, standsAt, UNDER_FEET } from '../world/contact.ts';
import { breath, BREATH_SEEN, muzzleOf, newLungs, type Lungs } from '../world/breath.ts';
import { Pool } from '../wildlife/pool.ts';
import { Follow, type Owner } from './follow.ts';
import { newParts, petModel, posePet, type Pet, type PetModel } from './models.ts';
import { emoteOf, petOf, playersIn, waits } from './owners.ts';
import { pets } from './state.ts';

/** At most so many are drawn, the nearest ones, and none farther off than this (m). */
const MOST = TOUCH ? 8 : 12, VIEW = 45;
/** Within this one throws a shadow (m). */
const SHADOW = 20;

type Entry = { code: string; kind: Pet; tint: Color; f: Follow; d: number; veiled: '' | 'tag' | 'all'; seen: number; lungs: Lungs };

export const Pets = component((ctx) => {
    const root = new Group();
    root.name = 'pets';
    const three = useThree();
    const all = new Map<number, Entry>(), near: Entry[] = [];
    const kinds = new Map<Pet, { m: PetModel; pools: Pool[] }>();
    const poolsOf = (kind: Pet) => {
        let k = kinds.get(kind);
        if (!k) {
            const m = petModel(kind);
            kinds.set(kind, k = { m, pools: [m.body, m.head, m.leg, ...(m.tail ? [m.tail] : [])].map((g, i) => new Pool(g, figureMaterial, root, i === 2 ? MOST * 4 : MOST, true)) });
        }
        return k;
    };
    const o: Owner = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, away: false, emote: '' };
    const playing = new Set<number>(), hiding = new Set<number>();
    const parts = newParts(), base = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), p = new Vector3(), s = new Vector3(), mouth = new Vector3();
    const frustum = new Frustum(), view = new Matrix4(), ball = new Sphere(new Vector3(), 1);
    let mine = '', version = -1, frame = 0;

    /** Whoever `id` is has the animal of `code`: it goes on after them. */
    function follow(id: number, code: string, dt: number) {
        let a = all.get(id);
        if (!a || a.code !== code) {
            const has = petOf(code);
            if (!has) { all.delete(id); return; }
            a = { code, ...has, f: a?.f ?? new Follow(), d: 0, veiled: '', seen: 0, lungs: a?.lungs ?? newLungs(Math.random()) };
            all.set(id, a);
        }
        a.seen = frame;
        a.f.update(dt, o, heightAt);
        a.d = Math.hypot(a.f.x - me.position.x, a.f.y - me.position.y, a.f.z - me.position.z);
        if (a.f.here && a.d < VIEW) near.push(a);
    }

    if (pets.on) useTimedFrame('följedjur', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.1), t = performance.now() / 1000;
        frame++;
        near.length = 0;
        if (version !== creator.version) { version = creator.version; const l = savedLook(); mine = l ? encodeLook(l) : ''; }
        if (mine.startsWith('k3') || remotes.size > 0) playersIn(play.games, playing, hiding);
        if (mine.startsWith('k3') && !hiding.has(play.myId)) {
            const v = me.velocity;
            o.x = me.position.x; o.y = me.position.y; o.z = me.position.z; o.yaw = me.yaw;
            o.speed = Math.hypot(v.x, v.z); o.emote = emoteOf(me.anim);
            o.away = playing.has(play.myId) || !!ridden() || !!linbana.ride || waits(me.anim, o.speed);
            follow(-1, mine, dt);
        }
        for (const [id, r] of remotes) {
            // (whom we block is a plain grey figure, alone; the adventure's players and the others don't meet)
            if (!r.look.startsWith('k3') || hiding.has(id) || isBlockedId(id)) continue;
            const g = avatarGroups.get(id), now = r.samples[r.samples.length - 1]?.e;
            if (!g || !now || !sameWorld(now.adv)) continue;
            const x = g.position.x, z = g.position.z;
            if (Math.hypot(x - me.position.x, z - me.position.z) > VIEW + 20 && !all.has(id)) continue;
            o.x = x; o.y = g.position.y; o.z = z; o.yaw = g.rotation.y;
            o.speed = Math.hypot(now.vx, now.vz); o.emote = emoteOf(now.anim);
            o.away = playing.has(id) || ridesIn.has(id) || waits(now.anim, o.speed);
            follow(id, r.look, dt);
        }
        for (let i = 0; i < pets.pretend; i++) { pets.walk(i, t, o); follow(-2 - i, pets.codes[i % pets.codes.length]!, dt); }
        for (const [id, a] of all) if (a.seen !== frame) all.delete(id);

        if (near.length > MOST) { near.sort((a, b) => a.d - b.d); near.length = MOST; }
        pets.drawn = near.length;
        if (near.length) {
            const cam = three.camera as unknown as Camera;
            frustum.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        }
        let shadows = false;
        for (const a of near) {
            const f = a.f;
            a.veiled = tableSight.now ? inTheWay(tableSight.now, f.x, f.y, f.z, a.veiled) : '';
            if (a.veiled === 'all' || f.grown <= 0) continue;
            standsAt(f.x, f.y, f.z, f.yaw, 0.1, 0.24, UNDER_FEET * f.grown * contactAt(a.d, SMALL_FAR));
            if (a.d > SHADOW && !frustum.intersectsSphere((ball.center.set(f.x, f.y + 0.4, f.z), ball))) continue;
            if (a.d <= SHADOW) shadows = true;
            const { m, pools } = poolsOf(a.kind), k = m.size * f.grown;
            // a dog goes round for joy
            const turn = a.kind === 'dog' && f.glad >= 0 && !f.no ? f.glad * 5 : 0;
            base.compose(p.set(f.x, f.y, f.z), q.setFromEuler(e.set(f.slope * (1 - f.sit), f.yaw + turn, 0)), s.set(k, k, k));
            posePet(m, f, base, t + (a.f.gait % 1), parts);
            if (breath.now > 0 && a.d < BREATH_SEEN) {
                const z = m.muzzle ??= muzzleOf(m.head);
                mouth.set(0, z.y, z.z).applyMatrix4(parts.head);
                breath.breathe(a.lungs, dt, 1.5, mouth.x, mouth.y, mouth.z, -Math.sin(f.yaw), -Math.cos(f.yaw), z.big * k);
            }
            pools[0]!.push(parts.body, a.tint); pools[1]!.push(parts.head, a.tint);
            for (const l of parts.legs) pools[2]!.push(l, a.tint);
            pools[3]?.push(parts.tail, a.tint);
        }
        for (const { pools } of kinds.values()) for (const x of pools) { x.mesh.castShadow = shadows; x.flush(); }
        pets.mine = all.get(-1)?.f ?? null;
        pets.all = all;
    });

    ctx.onUnmounted(() => { for (const { pools } of kinds.values()) for (const x of pools) x.dispose(); pets.mine = null; pets.all = null; });
    return () => <primitive object={root} />;
});
