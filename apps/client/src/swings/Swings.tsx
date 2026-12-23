// The playgrounds' swings near the player: their seats on their chains, all in one draw call and none when no playground is near, each out as
// far as who is on it has it; one just left swings on until it hangs still. And their places among the seats on offer (seats/).
import { component } from 'sigx';
import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { SWING } from '@elmhood/town-kit';
import { useTimedFrame } from '../meter/timing.ts';
import { offerSeats, withdrawSeats } from '../seats/state.ts';
import { sitting } from '../seats/sitting.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { Geo } from '../world/nature/geo.ts';
import { propMaterial } from '../world/nature/materials.ts';
import { swung } from './figure.ts';
import { PLACES, type Place } from './places.ts';
import { swingSeat } from './ride.ts';
import { CHAIN, Swing } from './swing.ts';

/** Drawn this near (m), and offered; looked for this often (s). */
const FAR = 110, REACH = 8, LOOK = 0.4;
const STEEL = new Color('#a3a9ac'), BLACK = new Color('#26282a'), AXIS = new Vector3(0, 1, 0), SIDE = new Vector3(1, 0, 0), ONE = new Vector3(1, 1, 1);

/** A seat on its two chains, hung from the origin, the beam along x. */
function model() {
    const g = new Geo(), { half } = SWING;
    for (const e of [-half + 0.01, half - 0.01]) g.tube([e, -CHAIN, 0], [e, 0, 0], 0.013, 0.013, 4, STEEL);
    g.box([-half, -CHAIN - 0.05, -0.1], [half, -CHAIN, 0.1], BLACK);
    return g.geometry();
}

export const Swings = component((ctx) => {
    const mesh = new InstancedMesh(model(), propMaterial(0.45), Math.max(1, PLACES.length));
    mesh.name = 'swings';
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0; mesh.visible = false;
    let near: { p: Place; y: number }[] = [], look = 0, offered = false;
    /** those just left: how they go on */
    const free = new Map<string, { s: Swing; yaw: number; was: number }>();
    const m = new Matrix4(), q = new Quaternion(), t = new Quaternion(), v = new Vector3();
    const put = (i: number, { p, y }: { p: Place; y: number }, a: number, yaw: number) => mesh.setMatrixAt(i, m.compose(v.set(p.x, y + SWING.beam, p.z), q.setFromAxisAngle(AXIS, yaw).multiply(t.setFromAxisAngle(SIDE, a)), ONE));
    useTimedFrame('swings', (_, dt) => {
        look -= dt;
        const { x, z } = me.position, now = performance.now();
        let anew = false;
        if (look <= 0) {
            look = LOOK;
            near = PLACES.filter((p) => Math.hypot(p.x - x, p.z - z) < FAR).flatMap((p) => { const y = heightAt(p.fx, p.fz); return y == null ? [] : [{ p, y }]; });
            anew = near.length > 0 || mesh.count > 0;
            mesh.count = near.length; mesh.visible = near.length > 0;
            // (while one sits on one it stays as it was offered)
            if (!sitting.seat?.ride) {
                const here = near.filter(({ p }) => Math.hypot(p.x - x, p.z - z) < REACH);
                if (here.length) offerSeats('swings', here.map(({ p, y }) => swingSeat(p, y, x, z, heightAt))); else if (offered) withdrawSeats('swings');
                offered = here.length > 0;
            }
        }
        if (!near.length) { free.clear(); return; }
        if (!anew && !swung.size && !free.size) return;
        for (const [i, n] of near.entries()) {
            const on = swung.get(n.p.key), f = free.get(n.p.key);
            if (on && now - on.at < 120) {
                put(i, n, on.a, on.yaw);
                const s = f?.s ?? new Swing(), d = (now - (f?.was ?? now)) / 1000;
                if (d > 0.001) s.v = Math.max(-4, Math.min(4, (on.a - s.a) / d));
                s.a = on.a;
                free.set(n.p.key, { s, yaw: on.yaw, was: now });
            } else if (f) {
                if (on) swung.delete(n.p.key);
                // (empty it comes to rest sooner)
                f.s.tick(Math.min(dt, 0.05), -0.25);
                put(i, n, f.s.a, f.yaw);
                if (!f.s.a && !f.s.v) free.delete(n.p.key);
            } else if (anew) put(i, n, 0, -n.p.angle);
        }
        mesh.instanceMatrix.needsUpdate = true;
    });
    ctx.onUnmounted(() => { withdrawSeats('swings'); mesh.geometry.dispose(); mesh.dispose(); });
    return () => <primitive object={mesh} />;
});
