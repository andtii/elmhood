// The jump plane drawn, its propeller and door, its lamps in the dark, its colliders, and the sign with the next flights by where it stands.
// Nothing is made before somebody is near enough to see it.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { hour } from '../boat/riding.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { onTick } from '../physics/loop.ts';
import { light } from '../sky/materials.ts';
import { me } from '../state.ts';
import { frameMatrix } from '../vehicles/cabin.ts';
import { TimeSigns, type SignText } from '../world/timeSign.ts';
import { onStrip } from './field.ts';
import { flights, STAND } from './flight.ts';
import { airplane, PROP } from './model.ts';
import { DOOR } from './plan.ts';
import { byField, calledOff, dropPlane, HOURS, isOff, plane, planeDrawn, planeTick, SEEN } from './riding.ts';

/** Where the sign stands, by the way from the hangars, and the way its board faces. */
export const SIGN = { ...onStrip(STAND.s + 10.5, STAND.w - 2), yaw: -0.45 };

function signText(ms: number): SignText {
    const f = plane.f, a = flights.next(ms, isOff), b = flights.next(a, isOff), rows: [string, string][] = Number.isNaN(a) ? [] : [['Nästa flygtur', hour(a)], ['Sedan', hour(b)]];
    if (f.off) { rows.length = 1; rows.unshift([calledOff(f.at), `Ej ${hour(f.at)}`]); }
    return { title: 'Flygplanet', name: HOURS, rows };
}

export const Airplane = component((ctx) => {
    const root = new Group(), it = new Group();
    root.name = 'flygplanet';
    it.matrixAutoUpdate = false;
    root.add(it);
    const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), pane = new MeshStandardMaterial({ vertexColors: true, roughness: 0.1, transparent: true, opacity: 0.28, depthWrite: false });
    const blur = new MeshBasicMaterial({ color: '#30343a', transparent: true, opacity: 0.22, depthWrite: false, side: 2 }), glow = new MeshBasicMaterial({ vertexColors: true }), wood = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    paint.defines = { ...paint.defines, NO_WEATHER: '' }; pane.defines = { ...pane.defines, NO_WEATHER: '' };
    let made: { geos: { dispose(): void }[]; door: Mesh; prop: Mesh; disc: Mesh; lamps: Mesh } | null = null, slid = 1, spin = 0;
    const make = () => {
        const g = airplane(), body = new Mesh(g.body, paint), door = new Mesh(g.door, paint), prop = new Mesh(g.prop, paint), disc = new Mesh(g.disc, blur), lamps = new Mesh(g.lamps, glow);
        body.castShadow = body.receiveShadow = true;
        for (const p of [prop, disc]) p.position.set(0, PROP.y, PROP.z);
        it.add(body, new Mesh(g.glass, pane), door, prop, disc, lamps);
        return { geos: Object.values(g), door, prop, disc, lamps };
    };
    const signs = new TimeSigns(root, wood), rapier = useRapier();
    const off = onTick('pre', (dt, world) => planeTick(rapier.rapier!, world, dt, me.position.x, me.position.y, me.position.z));
    let lookIn = 0;
    useTimedFrame('flygplan', (_, dt) => {
        const { x, y, z } = me.position, f = byField(x, z) ? planeDrawn() : null, near = !!f && Math.hypot(f.x - x, f.y - y, f.z - z) < SEEN;
        if (it.visible !== near) it.visible = near;
        if (!f) return;
        if ((lookIn -= dt) <= 0) { lookIn = 1; signs.keep('field', SIGN.x, SIGN.z, SIGN.yaw, () => signText(serverNow())); }
        if (!near) return;
        const m = (made ??= make());
        frameMatrix(f, it.matrix);
        it.matrixWorldNeedsUpdate = true;
        // open where it stands, and up there while one may jump
        const open = f.standing || f.jump ? 1 : 0;
        slid += Math.max(-dt * 1.2, Math.min(dt * 1.2, open - slid));
        m.door.position.z = slid * (DOOR.w - 0.05);
        // its engine starts a minute before it goes
        const runs = !f.standing || (f.at - serverNow() < 60_000 && !f.off && f.t < 0 && f.at > serverNow());
        m.prop.visible = !runs; m.disc.visible = runs;
        if (runs) { spin += dt * 9; m.prop.rotation.z = spin % (Math.PI * 2); }
        m.lamps.visible = light.night > 0.1;
    });
    ctx.onUnmounted(() => {
        off(); if (rapier.world) dropPlane();
        signs.dispose();
        if (made) for (const g of made.geos) g.dispose();
        for (const m of [paint, pane, blur, glow, wood]) m.dispose();
    });
    return () => <primitive object={root} />;
});
