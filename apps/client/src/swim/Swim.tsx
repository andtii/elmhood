// What swimming looks like round the swimmers, ours and the others': rings on the water and drops from a splash (two
// draw calls, only while somebody near is in it), with their sounds; and the bathing places' jetties, made near the
// player: drawn, solid, and a floor to land on. And the halls' pools (hall/types.ts), fetched and made as one comes near.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Color, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, RingGeometry, SphereGeometry, MeshBasicMaterial } from 'three';
import { MeshBuilder, standingBox } from '@elmhood/town-kit';
import { solidMesh } from '../physics/solidMesh.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { avatarGroups } from '../net/RemotePlayers.tsx';
import { remotes } from '../net/net.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { environment } from '../sky/environment.ts';
import { bed } from './bed.ts';
import { shafts } from './shafts.ts';
import { onStrand } from '../strand/place.ts';
import { immersion } from './dive.ts';
import { serverNow } from '../net/clock.ts';
import { me } from '../state.ts';
import { FOOT } from '../physics/playerBody.ts';
import { waterAt } from '../world/light/state.ts';
import { loadedHalls } from '../hall/found.ts';
import { roomShown } from '../hall/shown.ts';
import { timed } from '../meter/timing.ts';
import { entry, lake, poolAt } from './state.ts';
import { addFloor, heightAt, removeFloor } from '../world/terrain.ts';
import { WATER_ORDER, WATER_RGB } from '../world/water/material.ts';
import { DECK_UP, onJetty, over, type Jetty } from './jetty.ts';
import { BATHS, STONES } from './places.ts';
import { stone } from './stone.ts';
import { entrySpeed, inWater, isSwim } from './rules.ts';
import { splashSound, strokeSound } from './sound.ts';

const NEAR = 220, DROP = 300;           // m: a jetty is made and let go
const POOL = 60, POOL_DROP = 90;        // m: a hall's pool is made and let go
const SEEN = 60;                        // m: others' rings
const RINGS = 40, RING_S = 1.8, DROPS = 90, DROP_S = 0.9;
const PLANK = new Color('#9a7f5c'), DARK = new Color('#6d5840'), STEEL = new Color('#c9ced2');

/** The deck of `j` over water at `level`, into `m`: planks, posts down to the bottom, and a ladder at its end if it is the `last`.
 *  False when the ground there isn't loaded. `up`: a hair over the deck it meets. */
function deck(m: MeshBuilder, j: Jetty, level: number, last: boolean, up: number): boolean {
    const ux = -Math.sin(j.yaw), uz = -Math.cos(j.yaw), y = level + DECK_UP + up, n = Math.round(j.len / 0.16);
    for (let i = 0; i < n; i++) {
        const [x, z] = onJetty(j, ((i + 0.5) / n) * j.len, 0);
        standingBox(m, x, z, y - 0.05, y, j.len / n / 2 - 0.008, j.wid / 2, ux, uz, i % 3 ? PLANK : PLANK.clone().multiplyScalar(0.93));
    }
    for (const b of [-1, 1]) {
        const [x, z] = onJetty(j, j.len / 2, b * (j.wid / 2 - 0.1));
        standingBox(m, x, z, y - 0.2, y - 0.05, j.len / 2, 0.05, ux, uz, DARK);
        for (let a = 1; a < j.len; a += 3) {
            const [px, pz] = onJetty(j, a, b * (j.wid / 2 - 0.1)), g = heightAt(px, pz);
            if (g == null) return false;
            if (g < y - 0.3) standingBox(m, px, pz, g - 0.4, y - 0.05, 0.08, 0.08, ux, uz, DARK);
        }
        if (!last) continue;
        const [lx, lz] = onJetty(j, j.len + 0.06, b * 0.22);
        standingBox(m, lx, lz, level - 1.1, y + 0.75, 0.02, 0.02, ux, uz, STEEL);
    }
    if (last) for (let k = 0; k < 5; k++) { const [x, z] = onJetty(j, j.len + 0.06, 0); standingBox(m, x, z, y - 0.25 - k * 0.27, y - 0.21 - k * 0.27, 0.03, 0.22, ux, uz, STEEL); }
    return true;
}

export const Swim = component((ctx) => {
    const root = new Group();
    root.name = 'swim';
    // lit by the scene, so neither glows at night; clear of snow and puddles
    const foam = new MeshStandardMaterial({ roughness: 0.6, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const wet = new MeshStandardMaterial({ color: '#cfe4ec', roughness: 0.3 }), wood = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    foam.defines = { NO_WEATHER: '' }; wet.defines = { NO_WEATHER: '' };
    const rings = new InstancedMesh(new RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2), foam, RINGS);
    const drops = new InstancedMesh(new IcosahedronGeometry(1, 0), wet, DROPS);
    for (const m of [rings, drops]) { m.count = 0; m.visible = false; m.frustumCulled = false; root.add(m); }
    rings.renderOrder = WATER_ORDER + 1;
    // A diver's exhaled bubbles reach the surface where others can follow them.
    const film = new MeshBasicMaterial({ color: '#dcffff', transparent: true, depthWrite: false });
    film.onBeforeCompile = (sh) => {
        sh.vertexShader = 'varying float rim;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
            float grazing = 1.0 - abs((normalMatrix * normal).z);
            rim = 0.08 + 0.85 * grazing * grazing;`);
        sh.fragmentShader = 'varying float rim;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= rim;');
    };
    const bubbles = new InstancedMesh(new SphereGeometry(1, 10, 7), film, 160);
    bubbles.visible = bubbles.frustumCulled = false;
    root.add(bubbles);
    let bottom: ReturnType<typeof bed> | null = null;
    let rays: ReturnType<typeof shafts> | null = null;
    let bubbleCount = 0;
    const ringList = Array.from({ length: RINGS }, () => ({ x: 0, y: 0, z: 0, t: 0, r: 0, depth: 0 }));
    const dropList = Array.from({ length: DROPS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, r: 0 }));
    let ringCount = 0, dropCount = 0;
    const m4 = new Matrix4(), FOAM = new Color('#dcebf0'), WATER = new Color(WATER_RGB), TURQUOISE = new Color('#4fc4c0'), tone = new Color();
    rings.setColorAt(0, FOAM);

    const ring = (x: number, y: number, z: number, r: number) => {
        if (ringCount === RINGS) return;
        const p = ringList[ringCount++]!;
        p.x = x; p.y = y; p.z = z; p.t = 0; p.r = r;
        p.depth = y - (lake.ground(x, z, y) ?? y);
    };
    const spray = (x: number, y: number, z: number, hard: number, near: number, leaving: boolean) => {
        const k = Math.min(1, hard / 11);
        if (!leaving) { splashSound(hard, near); ring(x, y, z, 0.8 + 1.1 * k); }
        for (let i = leaving ? 14 : Math.round(4 + 30 * k); i > 0 && dropCount < DROPS; i--) {
            const p = dropList[dropCount++]!;
            const a = Math.random() * Math.PI * 2, out = leaving ? 0.22 : (0.4 + Math.random() * 1.6) * (0.5 + k);
            p.x = x + Math.cos(a) * 0.25; p.z = z + Math.sin(a) * 0.25;
            p.y = leaving ? y + 0.25 + 1.1 * Math.random() : y;
            p.vx = Math.cos(a) * out; p.vz = Math.sin(a) * out;
            p.vy = leaving ? 0 : (1.5 + Math.random() * 3) * (0.4 + k);
            p.t = 0; p.r = (0.02 + Math.random() * 0.035) * (leaving ? 0.6 : 1);
        }
    };

    /** Each one in the water: whether they were, and how long to their next ring. */
    const seen = new Map<number, { in: boolean; next: number; y: number; x: number; z: number }>();
    const swimmer = (id: number, anim: string, x: number, y: number, z: number, d: number, dt: number) => {
        const was = seen.get(id), wet = inWater(anim);
        if (!was && !isSwim(anim)) return;
        const s = was ?? { in: false, next: 0, y, x, z };
        if (!was) seen.set(id, s);
        const l = wet || s.in ? lake.level(x, z, y) : null, near = Math.max(0, 1 - d / 40), fall = dt > 0 ? (s.y - y) / dt : 0;
        const moved = Math.hypot(s.x - x, s.z - z);
        if (s.in && !wet && moved < 1 && Math.abs(y - s.y) < 1) spray(x, y, z, 0, near, true);
        s.y = y; s.x = x; s.z = z;
        if (l != null) {
            if (wet && !s.in) spray(x, l, z, id === -1 ? entry.speed : Math.max(0.6, entrySpeed(-fall, dt > 0 ? moved / dt : 0)), near, false);
            if (anim === 'swim-under') {
                const time = environment.now / 1000;
                for (let i = 0; i < 10 && bubbleCount < bubbles.instanceMatrix.count; i++) {
                    const u = (time * 0.62 + i * 0.1) % 1;
                    const r = 0.012 + u * 0.019;
                    const a = i * 2.4 + u * 4;
                    bubbles.setMatrixAt(bubbleCount++, m4.makeScale(r, r, r).setPosition(
                        x + Math.sin(a) * (0.25 + 0.22 * u), y + 0.8 + (l - y - 0.7) * u, z + Math.cos(a) * 0.35,
                    ));
                }
            }
            s.next -= dt;
            if (wet && s.next <= 0) {
                const on = anim === 'swim';
                s.next = on ? 0.75 : anim === 'swim-under' ? 0.5 : 1.3;
                ring(x, l, z, anim === 'swim-under' ? 0.4 : on ? 0.75 : 0.65);
                if (on) strokeSound(near);
            }
        }
        s.in = wet;
        if (!isSwim(anim)) seen.delete(id);
    };

    // ---------- the jetties ----------
    const rapier = useRapier();
    const made = new Map<string, { mesh: Mesh; collider: number }>();
    const drop = (id: string) => {
        const d = made.get(id)!;
        dropCollider(rapier.world, d.collider); removeFloor(`jetty-${id}`);
        d.mesh.geometry.dispose(); d.mesh.removeFromParent(); made.delete(id);
    };
    const put = (id: string, m: MeshBuilder) => {
        const t = m.trimesh(), mesh = new Mesh(m.geometry(), wood);
        mesh.castShadow = mesh.receiveShadow = true;
        root.add(mesh);
        made.set(id, { mesh, collider: solidMesh(rapier.world!, rapier.rapier!, t) });
    };
    const stones = () => STONES.forEach((s, i) => {
        const id = `stone-${i}`, d = Math.hypot(s.x - me.position.x, s.z - me.position.z);
        if (made.has(id)) { if (d > DROP) drop(id); return; }
        if (d > NEAR || !rapier.rapier || !rapier.world) return;
        const l = waterAt(s.x, s.z), g = heightAt(s.x, s.z), m = new MeshBuilder();
        if (l == null || g == null) return;
        stone(m, s, l, g);
        put(id, m);
    });
    const jetties = () => {
        for (const p of BATHS) {
            const j = p.decks[0]!, d = Math.hypot(j.x - me.position.x, j.z - me.position.z), R = rapier.rapier, world = rapier.world;
            if (made.has(p.id)) { if (d > DROP) drop(p.id); continue; }
            if (d > NEAR || !R || !world) continue;
            const [ex, ez] = onJetty(j, Math.min(j.len - 0.5, 15), 0), l = waterAt(ex, ez), m = new MeshBuilder();
            // (a deck ends where no other goes on from it)
            const ends = (q: Jetty) => { const [x, z] = onJetty(q, q.len, 0); return !p.decks.some((o) => o !== q && over(o, x, z, 0.1)); };
            if (l == null || !p.decks.every((q, i) => deck(m, q, l, ends(q), i * 0.004))) continue;
            put(p.id, m);
            addFloor(`jetty-${p.id}`, (x, z) => (p.decks.some((q) => over(q, x, z)) ? l + DECK_UP : null));
        }
    };

    // ---------- the pools ----------
    type Made = { pool: ReturnType<typeof import('./poolModel.ts').buildPool>; collider: number };
    const pools = new Map<string, Made | null>();   // (null: on its way)
    let gone = false, clock = 0;
    const empty = (id: string) => { const q = pools.get(id); pools.delete(id); if (q) { dropCollider(rapier.world, q.collider); q.pool.object.removeFromParent(); q.pool.dispose(); } };
    const basins = () => {
        const halls = loadedHalls();
        for (const [id, q] of pools) { const p = halls.find((h) => h.id === id)?.pool; if (q && (!p || Math.hypot(p.x - me.position.x, p.z - me.position.z) > POOL_DROP)) empty(id); }
        for (const h of halls) {
            const p = h.pool;
            if (!p) continue;
            const q = pools.get(h.id);
            if (q) q.pool.object.visible = roomShown(h.name);
            if (pools.has(h.id) || Math.hypot(p.x - me.position.x, p.z - me.position.z) > POOL || !rapier.rapier || !rapier.world) continue;
            pools.set(h.id, null);
            void import('./poolModel.ts').then(({ buildPool, poolSolid }) => timed('bad', () => {
                const R = rapier.rapier, world = rapier.world;
                if (gone || !R || !world) { pools.delete(h.id); return; }
                const t = poolSolid(p), pool = buildPool(p);
                pool.object.visible = roomShown(h.name);
                root.add(pool.object);
                pools.set(h.id, { pool, collider: solidMesh(world, R, t) });
            }), () => { pools.delete(h.id); });
        }
    };

    let lookIn = 0;
    useTimedFrame('bad', ({ camera, scene }, raw) => {
        const dt = Math.min(raw, 0.05);
        if ((lookIn -= dt) <= 0) { lookIn = 0.5; jetties(); stones(); basins(); }
        clock += dt;
        for (const q of pools.values()) if (q?.pool.object.visible) q.pool.tick(clock);
        const p = me.position;
        const level = immersion.depth > 0 ? lake.level(p.x, p.z, p.y) : null;
        if (immersion.depth > 0) {
            if (!rays) { rays = shafts(); root.add(rays.mesh); }
            rays.frame(p.x, level ?? p.y, p.z);
        } else if (rays) rays.mesh.visible = false;
        if (level != null && !immersion.pool) {
            if (!bottom) { bottom = bed(); root.add(bottom.mesh); }
            bottom.frame(p.x, p.y + FOOT, p.z, level, dt, clock, camera, scene.fog && 'far' in scene.fog ? scene.fog.far : Infinity);
        } else if (bottom) { bottom.mesh.removeFromParent(); bottom.dispose(); bottom = null; }
        bubbleCount = 0;
        swimmer(-1, me.anim, me.position.x, me.position.y, me.position.z, 0, dt);
        for (const [id, r] of remotes) {
            const anim = r.samples[r.samples.length - 1]?.e.anim ?? '';
            if (!isSwim(anim) && !seen.has(id)) continue;
            const g = avatarGroups.get(id), p = g?.position;
            if (!p || !g.visible) { seen.delete(id); continue; }
            const d = Math.hypot(p.x - me.position.x, p.z - me.position.z);
            if (d < SEEN) swimmer(id, anim, p.x, p.y, p.z, d, dt); else seen.delete(id);
        }
        for (const id of seen.keys()) if (id >= 0 && !remotes.has(id)) seen.delete(id);
        bubbles.visible = bubbleCount > 0;
        bubbles.count = bubbleCount;
        if (bubbleCount) bubbles.instanceMatrix.needsUpdate = true;
        if (!ringCount && !dropCount) { if (rings.visible || drops.visible) rings.visible = drops.visible = false; return; }
        // in a hall the rings are as light as its room, whatever the sky does
        const first = ringList[0]!;
        const hall = ringCount > 0 && !!poolAt(first.x, first.y, first.z);
        foam.emissive.set(hall ? '#e8f6f8' : '#000000');
        const seconds = serverNow() / 1000;
        let n = 0;
        for (let i = ringCount - 1; i >= 0; i--) {
            const r = ringList[i]!;
            r.t += dt;
            if (r.t > RING_S) { ringList[i] = ringList[--ringCount]!; ringList[ringCount] = r; continue; }
            // out it goes, and into the water's own colour as it dies
            const u = r.t / RING_S, k = r.r * (0.25 + 0.95 * Math.sqrt(u));
            rings.setColorAt(n, tone.copy(FOAM).lerp(onStrand(r.x, r.z) ? TURQUOISE : WATER, u));
            rings.setMatrixAt(n++, m4.makeScale(k, 1, k).setPosition(r.x, r.y + 0.02 + lake.wave!(r.x, r.z, seconds, r.depth, r.y), r.z));
        }
        rings.count = n; rings.visible = n > 0; rings.instanceMatrix.needsUpdate = true;
        if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
        n = 0;
        for (let i = dropCount - 1; i >= 0; i--) {
            const p = dropList[i]!;
            p.t += dt; p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
            if (p.t > DROP_S) { dropList[i] = dropList[--dropCount]!; dropList[dropCount] = p; continue; }
            drops.setMatrixAt(n++, m4.makeScale(p.r, p.r, p.r).setPosition(p.x, p.y, p.z));
        }
        drops.count = n; drops.visible = n > 0; drops.instanceMatrix.needsUpdate = true;
    });

    ctx.onUnmounted(() => {
        rays?.dispose();
        bottom?.dispose();
        bubbles.geometry.dispose(); film.dispose(); bubbles.dispose();
        gone = true;
        for (const id of [...made.keys()]) drop(id);
        for (const id of [...pools.keys()]) empty(id);
        for (const m of [rings, drops]) { m.geometry.dispose(); m.dispose(); }
        for (const m of [foam, wet, wood]) m.dispose();
    });
    return () => <primitive object={root} />;
});
