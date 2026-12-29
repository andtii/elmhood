// The fireplaces drawn and solid near the player, their benches to sit on, and the fire while it burns: the flame, its light on the
// stones, the benches and the grass, smoke, and its crackle.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { FIRE_PLACES, type FirePlace } from '@elmhood/protocol';
import { burst } from '../ambience/synth.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { solidMesh } from '../physics/solidMesh.ts';
import { offerSeats, withdrawSeats } from '../seats/state.ts';
import { environment } from '../sky/environment.ts';
import { light } from '../sky/materials.ts';
import { me } from '../state.ts';
import { firelit, flameHull, flameMaterial } from '../world/flame.ts';
import { Puffs } from '../world/puffs.ts';
import { heightAt } from '../world/terrain.ts';
import { fireplace, fireSeats } from './model.ts';
import { burning, grill, lookForFire } from './state.ts';

const NEAR = 160, DROP = 220, SEATS = 40, HEARD = 22;   // m
const HIGH = 0.42, GLOW = 6, SMOKE = 18;

/** The grass round it, lit: a disc laid on the ground, brightest in the middle. */
function glowOf(p: FirePlace, y: number): BufferGeometry {
    const N = 28, RINGS = 6, pos: number[] = [], col: number[] = [], index: number[] = [];
    for (let r = 0; r <= RINGS; r++) for (let i = 0; i < N; i++) {
        const d = 0.5 + (r / RINGS) * (GLOW - 0.5), a = (i / N) * Math.PI * 2, x = Math.cos(a) * d, z = Math.sin(a) * d, k = (1 - r / RINGS) ** 2 / (0.7 + d * 0.5);
        pos.push(x, (heightAt(p.x + x, p.z + z) ?? y) - y + 0.05, z); col.push(k, k * 0.5, k * 0.17);
        if (r < RINGS) { const q = r * N + i, n = r * N + ((i + 1) % N); index.push(q, n, q + N, n, n + N, q + N); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(index);
    return g;
}

export const Grill = component((ctx) => {
    const root = new Group(), rapier = useRapier();
    root.name = 'grill';
    const by = { fire: { value: 0 }, dark: { value: 0 }, time: { value: 0 } };
    const stuff = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    stuff.onBeforeCompile = (s) => {
        s.uniforms.uDark = by.dark; s.uniforms.uFire = by.fire;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFrom, vFacing;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFrom = position; vFacing = normal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDark, uFire;\nvarying vec3 vFrom, vFacing;')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + firelit([0, 0.5, 0]));
    };
    stuff.customProgramCacheKey = () => 'grill';
    const FOOT = [0, 0, 0], tongue = flameMaterial('grill-flame', FOOT, by, { many: true, wood: true }), shine = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    shine.defines = { NO_WEATHER: '' };
    const smoke = new Puffs('grill-smoke', SMOKE);
    root.add(smoke.points);
    // (one is near at a time: they lie far apart)
    let here: { p: FirePlace; y: number; group: Group; flame: Mesh; how: InstancedBufferAttribute; glow: Mesh; collider: number } | null = null;
    let lookIn = 0, seated = false, crackIn = 0, hushIn = 0;
    const seats = (on: boolean) => { if (on === seated) return; seated = on; if (on) offerSeats('grill', fireSeats(here!.p, heightAt)); else withdrawSeats('grill'); };
    const drop = () => {
        if (!here) return;
        seats(false);
        dropCollider(rapier.world, here.collider);
        for (const o of here.group.children) (o as Mesh).geometry.dispose();
        here.group.removeFromParent(); here = null;
        if (grill.near) grill.near = false;
    };
    const make = (p: FirePlace) => {
        const R = rapier.rapier, world = rapier.world, y = heightAt(p.x, p.z);
        if (!R || !world || y == null) return;
        const ground = (x: number, z: number) => (heightAt(p.x + x, p.z + z) ?? y) - y, { m, solid } = fireplace(p, ground);
        const all = solid.trimesh(), group = new Group(), body = new Mesh(m.geometry(), stuff);
        for (let i = 0; i < all.vertices.length; i += 3) { all.vertices[i]! += p.x; all.vertices[i + 1]! += y; all.vertices[i + 2]! += p.z; }
        body.castShadow = body.receiveShadow = true;
        const hull = flameHull(FOOT), g = new InstancedBufferGeometry(), how = new InstancedBufferAttribute(new Float32Array([1, 0, 0]), 3);
        g.index = hull.index;
        for (const [k, a] of Object.entries(hull.attributes)) g.setAttribute(k, a);
        g.setAttribute('iAt', new InstancedBufferAttribute(new Float32Array([p.x, y + 0.1, p.z, HIGH]), 4)); g.setAttribute('iHow', how);
        g.instanceCount = 1;
        const flame = new Mesh(g, tongue), glow = new Mesh(glowOf(p, y), shine);
        flame.frustumCulled = false; flame.visible = glow.visible = false;
        group.position.set(p.x, y, p.z);
        group.add(body, flame, glow);
        root.add(group);
        here = { p, y, group, flame, how, glow, collider: solidMesh(world, R, all) };
    };

    useTimedFrame('grill', (_, raw) => {
        const dt = Math.min(raw, 0.05), at = me.position, now = serverNow();
        if ((lookIn -= dt) <= 0) {
            lookIn = 0.25;
            const far = (p: FirePlace) => Math.hypot(p.x - at.x, p.z - at.z);
            if (here && far(here.p) > DROP) drop();
            if (!here) { const p = FIRE_PLACES.find((q) => far(q) < NEAR); if (p) make(p); }
            if (here) { seats(far(here.p) < SEATS); lookForFire(at.x, at.z, Math.abs(at.y - here.y), now); }
        }
        if (!here) return;
        const k = burning(here.p.id, now), on = k > 0;
        here.flame.visible = here.glow.visible = on;
        by.dark.value = light.night; by.time.value = (now / 1000) % 3600;
        if (!on) { by.fire.value = 0; smoke.flush(); return; }
        const t = by.time.value, flicker = 0.86 + 0.09 * Math.sin(t * 11.3) + 0.05 * Math.sin(t * 23.7 + 1.3 * Math.sin(t * 5.1));
        by.fire.value = k * flicker;
        here.how.setZ(0, Math.max(0.02, k * (0.42 + 0.1 * flicker))); here.how.needsUpdate = true;
        shine.color.setScalar(k * flicker * (0.05 + 0.5 * light.night));
        const d = Math.hypot(here.p.x - at.x, here.p.z - at.z);
        if (d < 90) {
            const from = environment.windDirection * Math.PI / 180, wind = Math.min(4, environment.wind * 0.3), wx = -Math.sin(from) * wind, wz = Math.cos(from) * wind;
            for (let i = 0; i < SMOKE; i++) {
                const u = (t * 0.2 + i / SMOKE) % 1, s = i * 2.4;
                smoke.put(here.p.x + wx * u * u * 2 + Math.sin(s + u * 5) * 0.16 * (0.4 + u), here.y + 1.1 + u * 3.6, here.p.z + wz * u * u * 2 + Math.cos(s + u * 4) * 0.16 * (0.4 + u), 0.35 + u * 1.5, 0.2 * k * Math.sin(Math.PI * Math.min(1, u * 1.05)));
            }
        }
        smoke.flush();
        const near = Math.max(0, 1 - d / HEARD) ** 2 * k;
        if (near > 0.01) {
            if ((crackIn -= dt) <= 0) { crackIn = 0.05 + Math.random() ** 2 * 0.7; burst(1400 + Math.random() * 3200, 1.6, 0.02 + Math.random() * 0.05, (0.02 + 0.07 * Math.random()) * near, 0.002); }
            if ((hushIn -= dt) <= 0) { hushIn = 0.7; burst(260 + Math.random() * 120, 0.5, 1.5, 0.03 * near, 0.5); }
        }
    });
    ctx.onUnmounted(() => { drop(); smoke.dispose(); for (const m of [stuff, tongue, shine]) m.dispose(); });
    return () => <primitive object={root} />;
});
