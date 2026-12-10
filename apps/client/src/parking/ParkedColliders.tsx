// The parked cars right by the player are solid: a fixed box each, a handful at a time.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Matrix4, Quaternion, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { me } from '../state.ts';
import { onTick } from '../physics/loop.ts';
import { carModels, modelOf } from '../traffic/models.ts';
import { nearby, type Parked } from './nearby.ts';
import type { Stall } from './parked.ts';

/** Solid within this distance of the player (m), and at most this many. */
const RANGE = 14, MOST = 24;
/** Looked at every so many ticks. */
const EACH = 6;

export const ParkedColliders = component((ctx) => {
    const rapier = useRapier();
    const R = rapier.rapier!;
    const solid = new Map<Stall, { c: RAPIER.Collider; kind: number }>();
    const v = new Vector3(), q = new Quaternion(), s = new Vector3(), inv = new Matrix4();
    let tick = 0;

    /** Someone who stands where a car is (they jumped there) isn't shut into it. */
    const within = (p: Parked, hx: number, hz: number) => {
        v.set(me.position.x, me.position.y, me.position.z).applyMatrix4(inv.copy(p.m).invert());
        return Math.abs(v.x) < hx + 0.35 && Math.abs(v.z) < hz + 0.35 && v.y > -1.9 && v.y < 1.2;
    };

    const off = onTick('pre', (_dt, world) => {
        if (tick++ % EACH) return;
        const px = me.position.x, pz = me.position.z, keep = new Set<Stall>();
        for (const p of nearby) {
            if (keep.size >= MOST) break;
            if (p.stall.car !== undefined) continue;   // (a garden's: solid already)
            if ((p.x - px) ** 2 + (p.z - pz) ** 2 > RANGE * RANGE) continue;
            const have = solid.get(p.stall);
            if (have?.kind === p.kind) { keep.add(p.stall); continue; }
            const model = carModels()[modelOf(p.kind, p.stall.seed)]!;
            const hx = model.width / 2, hy = model.height / 2 - 0.1, hz = model.len / 2;
            if (within(p, hx, hz)) continue;
            if (have) world.removeCollider(have.c, false);
            p.m.decompose(v, q, s);
            v.addScaledVector(s.set(0, 1, 0).applyQuaternion(q), hy + 0.2);
            const c = world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(v.x, v.y, v.z)
                .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setFriction(0.8));
            solid.set(p.stall, { c, kind: p.kind });
            keep.add(p.stall);
        }
        for (const [k, h] of solid) if (!keep.has(k)) { world.removeCollider(h.c, false); solid.delete(k); }
    });

    ctx.onUnmounted(() => {
        off();
        for (const h of solid.values()) rapier.world?.removeCollider(h.c, false);
    });
    return () => null;
});
