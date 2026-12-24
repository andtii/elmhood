// The squirrels near the player (squirrels.ts), three draw calls for them all: leaping over the grass, on the bark, sitting up with something to eat. By day only.
import { component } from 'sigx';
import { Euler, Group, Matrix4, Quaternion, Vector3 } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { LITE } from '../device.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { environment } from '../sky/environment.ts';
import { me } from '../state.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { contactAt, contacts, SMALL_FAR, UNDER_FEET } from '../world/contact.ts';
import { placeTrees } from '../world/nature/placement.ts';
import { ROOTS_OUT, trunkOf } from '../world/nature/trunkLine.ts';
import { treeNow } from '../world/nature/turn.ts';
import { seasonLook } from '../sky/materials.ts';
import { groundUnder } from '../world/ground/groundRay.ts';
import { heightAt } from '../world/terrain.ts';
import { tileData } from '../world/tileIndex.ts';
import { Pool, WHITE } from './pool.ts';
import { liveSquirrels, newScare, newSquirrelPose, scared, squirrelPose, squirrelsOf, type Scare, type Squirrel, type Tree } from './squirrels.ts';
import { NAPE, RUMP, SIZE, squirrelBody, squirrelHead, squirrelMaterial, squirrelTail, WINTER } from './squirrelModel.ts';

const DEER = new URLSearchParams(location.search).get('deer'), CALM = DEER === 'calm', OFF = DEER === 'off';
const VIEW = LITE ? 45 : 65;
/** A leap is so long and so high (m). */
const LEAP = 0.62, HIGH = 0.1;
/** How steep the ground is there is felt so far out (m). */
const STEP = 0.25;
/** How the ground slopes to the east and to the south there, and how much of a crease it has: 1 on a plane, 0 where a flat patch would be cut off. */
const lies = { x: 0, z: 0, even: 1 };
function slopes(x: number, z: number, y: number) {
    const h = (dx: number, dz: number) => heightAt(x + dx, z + dz) ?? y, a = h(STEP, 0), b = h(-STEP, 0), c = h(0, STEP), d = h(0, -STEP);
    lies.x = (a - b) / (2 * STEP); lies.z = (c - d) / (2 * STEP);
    lies.even = Math.max(0, 1 - (Math.abs(a + b - 2 * y) + Math.abs(c + d - 2 * y)) / 0.06);
    return lies;
}

/** The trees a squirrel lives in: the town's and the gardens', none of the woods, no spruces, none whose trunk soon ends. */
function treesOf(t: GenTile): Tree[] {
    const trees = t.trees.filter(([, , , hint = 'g']) => hint[0] !== 'f' && hint !== 'y'), { x: leaves, y: autumn, w: dull } = seasonLook.value, now = { leaves, autumn, dull };
    return trees.length < 3 ? [] : placeTrees({ ...t, trees }).flatMap((i): Tree[] => {
        const line = trunkOf(i, treeNow(i, now).bare), leafy = trunkOf(i, false);
        // (no higher than the leafy crown's first boughs)
        const top = Math.min(6, leafy ? leafy.at(-1)![0] * 0.94 : 0);
        return line && top > 1.7 ? [{ x: i.x, z: i.z, r: line[0]![3], foot: line[0]![3] * ROOTS_OUT, line, top }] : [];
    });
}

type Kept = { s: Squirrel; scare: Scare; way: number; run: number; /** how much higher than the terrain what it is on lies, and where that was looked up */ lift: number; lx: number; lz: number };

export const Squirrels = component((ctx) => {
    const root = new Group();
    root.name = 'squirrels';
    let pools: [Pool, Pool, Pool] | null = null;
    const here = new Map<string, Kept[]>(), o = newSquirrelPose();
    const m = new Matrix4(), part = new Matrix4(), tail = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), p = new Vector3(), one = new Vector3().setScalar(SIZE), X = new Vector3(), UP = new Vector3(0, 1, 0), lie = new Quaternion(), Y = new Vector3(), Z = new Vector3();
    let sync = 1;

    if (!OFF) useTimedFrame('ekorrar', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.1);
        sync += dt;
        if (sync > 0.5) {
            sync = 0;
            for (const id of here.keys()) if (!tileData.has(id)) { here.delete(id); liveSquirrels.delete(id); }
            // (one tile a time)
            for (const [id, t] of tileData) if (!here.has(id)) { const l = squirrelsOf(t, treesOf(t)); here.set(id, l.map((s) => ({ s, scare: newScare(), way: 0, run: 0, lift: 0, lx: NaN, lz: NaN }))); liveSquirrels.set(id, l); break; }
        }
        // (they sleep at night)
        if (environment.daylight > 0.12) {
            const t = serverNow() / 1000, px = me.position.x, pz = me.position.z, month = Number(environment.date.slice(5, 7)), coat = month > 10 || month < 4 ? WINTER : WHITE;
            const afoot = me.anim !== RIDE_ANIM;
            for (const list of here.values()) for (const own of list) {
                const { s } = own, home = s.trees[0]!;
                if (Math.hypot(home.x - px, home.z - pz) > VIEW + 25) continue;
                squirrelPose(s, t, o);
                if (!CALM && afoot) scared(s, own.scare, dt, px, pz, o);
                const d = Math.hypot(o.x - px, o.z - pz), land = d < VIEW ? heightAt(o.x, o.z) : null;
                if (land === null) continue;
                // (a path lies a little over the terrain)
                if (d < 30 && !(Math.hypot(o.x - own.lx, o.z - own.lz) < 0.3)) { const top = groundUnder(o.x, land, o.z); own.lx = o.x; own.lz = o.z; own.lift = top === null ? 0 : Math.max(0, Math.min(0.25, top - land)); }
                const ground = land + own.lift;
                pools ??= [new Pool(squirrelBody(), squirrelMaterial, root, 8, true), new Pool(squirrelTail(), squirrelMaterial, root, 8, true), new Pool(squirrelHead(), squirrelMaterial, root, 8, true)];
                own.way = (own.way + (o.v * dt) / LEAP) % 1;
                own.run += ((o.v > 0.5 ? 1 : 0) - own.run) * Math.min(1, dt * 9);
                const leap = Math.sin(own.way * Math.PI), rock = Math.cos(own.way * Math.PI) * own.run;
                if (o.rear > 0 && o.rear < 1) {
                    // the leap on to the trunk and off it: its nose comes up, or was down
                    q.setFromEuler(e.set((o.up > 0 ? 1 : -1) * o.rear * (Math.PI / 2), o.yaw, 0));
                    m.compose(p.set(o.x, ground + o.h + 0.12 * o.rear, o.z), q, one);
                } else if (o.rear) {
                    // on the bark: its back out from the trunk, its nose up or down it, by way of the side as it turns
                    Y.set(Math.sin(o.yaw), 0, Math.cos(o.yaw));
                    const side = Math.sqrt(Math.max(0, 1 - o.up * o.up));
                    Z.set(-Y.z * side, -o.up, Y.x * side).normalize();
                    X.crossVectors(Y, Z).normalize();
                    m.makeBasis(X, Y, Z).scale(one).setPosition(o.x, ground + o.h + 0.12, o.z);
                } else {
                    // along the ground, and its shade too, as that would be cut off on a slope
                    const by = d < SMALL_FAR ? slopes(o.x, o.z, land) : null, gx = by?.x ?? 0, gz = by?.z ?? 0;
                    if (by) {
                        const back = 0.03 + 0.1 * o.sit;
                        lie.setFromUnitVectors(UP, X.set(-gx, 1, -gz).normalize()).multiply(q.setFromAxisAngle(UP, o.yaw));
                        contacts.push(part.makeRotationFromQuaternion(lie).setPosition(o.x + Math.sin(o.yaw) * back, ground + (gx * Math.sin(o.yaw) + gz * Math.cos(o.yaw)) * back, o.z + Math.cos(o.yaw) * back), 0.05, 0.13 - 0.03 * o.sit, UNDER_FEET * by.even * contactAt(d, SMALL_FAR), null, 0.14);
                    }
                    q.setFromEuler(e.set(0.32 * rock - Math.atan(gx * Math.sin(o.yaw) + gz * Math.cos(o.yaw)) * (1 - o.sit), o.yaw, 0));
                    m.compose(p.set(o.x, ground + HIGH * leap * own.run, o.z), q, one);
                    // up on its haunches: it turns about them, and nibbles
                    if (o.sit > 0) m.multiply(part.makeRotationX(1.02 * o.sit).setPosition(0, 0.061 * o.sit, 0.012 * o.sit));
                }
                pools[0].push(m, coat);
                // the head: level when it sits, nibbling, a look aside now and then; lifted off the bark
                const gaze = t * 0.7 + (s.seed % 9), turn = Math.floor(gaze), side = (n: number) => Math.sin(n * 2.4), swing = Math.min(1, (gaze - turn) * 6);
                const look = 0.55 * (side(turn - 1) + (side(turn) - side(turn - 1)) * swing) * (1 - own.run) * (1 - 0.6 * o.sit);
                q.setFromEuler(e.set(-0.98 * o.sit + 0.07 * Math.sin(t * 17) * o.sit + (o.h > 0.02 ? 0.15 : 0) - 0.2 * rock, look, 0));
                pools[2].push(tail.multiplyMatrices(m, part.makeRotationFromQuaternion(q).setPosition(0, NAPE.y, NAPE.z)), coat);
                // the tail: up along its back when it sits, out behind when it runs or climbs, a flick now and then
                const flick = Math.max(0, Math.sin(t * 1.7 + s.seed % 7) - 0.93) * 4 * Math.sin(t * 26), out = Math.max(own.run, o.h > 0.02 ? 0.75 : 0);
                pools[1].push(tail.multiplyMatrices(m, part.makeRotationX(0.95 * out - 0.75 * o.sit + 0.25 * flick - 0.2 * rock).setPosition(0, RUMP.y, RUMP.z)), coat);
            }
        }
        if (pools) for (const x of pools) x.flush();
    });
    ctx.onUnmounted(() => { if (pools) for (const x of pools) x.dispose(); liveSquirrels.clear(); });
    return () => <primitive object={root} />;
});
