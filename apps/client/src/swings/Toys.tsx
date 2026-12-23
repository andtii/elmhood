// The playgrounds' seesaws and spring horses near the player, a draw call each and none when no playground is near, going while somebody is
// on them (toys.ts); and their places, and the slides', among the seats on offer (seats/).
import { component } from 'sigx';
import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { LocalFrame, MeshBuilder, SEESAW, playColour, seesawBoard, springHorse } from '@elmhood/town-kit';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { remotes } from '../net/net.ts';
import { offerSeats, withdrawSeats } from '../seats/state.ts';
import { sitting } from '../seats/sitting.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { propMaterial } from '../world/nature/materials.ts';
import { goingOf, goings, toySeats } from './toyRide.ts';
import { BEND, played, TOYS, toyOf, type Toy } from './toys.ts';

/** Drawn this near (m), and offered; looked for this often (s). */
const FAR = 110, REACH = 8, LOOK = 0.4;
const WHITE = new Color(1, 1, 1), UP = new Vector3(0, 1, 0), ACROSS = new Vector3(0, 0, 1), ONE = new Vector3(1, 1, 1);

/** All of one kind in one mesh, each in its own colour, hung at the height it turns round. */
function mesh(kind: Toy['kind'], draw: (m: MeshBuilder) => void) {
    const m = new MeshBuilder();
    draw(m);
    const im = new InstancedMesh(m.geometry(), propMaterial(0.45), Math.max(1, TOYS.filter((t) => t.kind === kind).length));
    im.name = kind === 'horse' ? 'spring horses' : 'seesaws';
    im.instanceMatrix.setUsage(DynamicDrawUsage);
    im.setColorAt(0, WHITE);
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    im.count = 0; im.visible = false;
    return im;
}

export const Toys = component((ctx) => {
    const drawn = {
        seesaw: { up: SEESAW.middle as number, im: mesh('seesaw', (m) => seesawBoard(m, new LocalFrame(0, 0, 0, 0), WHITE, 0, 0)) },
        horse: { up: BEND, im: mesh('horse', (m) => springHorse(m, new LocalFrame(0, 0, 0, -BEND), WHITE)) },
    };
    let near: { t: Toy; y: number; i: number }[] = [], look = 0, offered = false;
    const on = new Map<string, number>(), m = new Matrix4(), q = new Quaternion(), r = new Quaternion(), v = new Vector3();
    const sits = (key: string | undefined) => { const t = toyOf(key)?.toy; if (t) on.set(t.id, (on.get(t.id) ?? 0) + 1); };
    useTimedFrame('playground', (_, dt) => {
        look -= dt;
        const { x, z } = me.position;
        let anew = false;
        if (look <= 0) {
            look = LOOK;
            const n = { seesaw: 0, horse: 0, slide: 0 }, had = near.length;
            near = TOYS.filter((t) => Math.hypot(t.x - x, t.z - z) < FAR).flatMap((t) => { const y = heightAt(t.x, t.z); return y == null ? [] : [{ t, y, i: n[t.kind]++ }]; });
            anew = near.length > 0 || had > 0;
            for (const k of ['seesaw', 'horse'] as const) { drawn[k].im.count = n[k]; drawn[k].im.visible = n[k] > 0; }
            // (while one is on one it stays as it was offered)
            if (!sitting.ride) {
                const here = near.filter(({ t }) => Math.hypot(t.x - x, t.z - z) < REACH);
                if (here.length) offerSeats('toys', here.flatMap(({ t, y }) => toySeats(t, y, heightAt))); else if (offered) withdrawSeats('toys');
                offered = here.length > 0;
            }
        }
        if (!near.length) { goings.clear(); return; }
        on.clear();
        sits(sitting.seat?.key);
        for (const o of remotes.values()) if (o.kind === 'player') sits(o.samples[o.samples.length - 1]?.e.seat);
        for (const key of played) sits(key);
        const now = serverNow();
        for (const { t, y, i } of near) {
            if (t.kind === 'slide') continue;
            const busy = on.get(t.id) ?? 0, g = busy ? goingOf(t) : goings.get(t.id), moves = !!g?.moves;
            g?.tick(dt, busy);
            if (!anew && !moves && !busy) continue;
            const d = drawn[t.kind], tilt = g ? g.tilt(now) : t.rest;
            d.im.setMatrixAt(i, m.compose(v.set(t.x, y + d.up, t.z), q.setFromAxisAngle(UP, -t.angle).multiply(r.setFromAxisAngle(ACROSS, t.kind === 'horse' ? -tilt : tilt)), ONE));
            d.im.instanceMatrix.needsUpdate = true;
            if (anew) { d.im.setColorAt(i, playColour(t.x, t.z)); d.im.instanceColor!.needsUpdate = true; }
        }
    });
    ctx.onUnmounted(() => { withdrawSeats('toys'); for (const { im } of Object.values(drawn)) { im.geometry.dispose(); im.dispose(); } });
    return () => <group><primitive object={drawn.seesaw.im} /><primitive object={drawn.horse.im} /></group>;
});
