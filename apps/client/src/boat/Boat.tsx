// The boats on Möckeln drawn (one mesh each, and its gate while it is shut), their wake, their colliders, and a sign at
// each jetty that says when the next one goes. Nothing is made before one is near, nor worked out but where the two are.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useRapier } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, type BufferGeometry as Geo } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { environment } from '../sky/environment.ts';
import { serverNow } from '../net/clock.ts';
import { onTick, renderTime } from '../physics/loop.ts';
import { me } from '../state.ts';
import { BATHS } from '../swim/places.ts';
import { Wake, wakeMaterial } from '../vehicles/wake.ts';
import { frameMatrix } from '../vehicles/cabin.ts';
import { TimeSigns } from '../world/timeSign.ts';
import { buildBoat, HULL, LAMPS } from './model.ts';
import { boatAt, byLake, departures, newBoatFrame, STOPS } from './route.ts';
import { boats, boatTick, drawnAt, dropBoats, gateOpen, hour, LEVEL, SEEN, signSpot } from './riding.ts';

export const Boat = component((ctx) => {
    const three = useThree();
    const root = new Group();
    root.name = 'boat';
    const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), wood = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const foam = wakeMaterial();
    const lenses = LAMPS.map(l => new Color(l.c));
    type Drawn = { group: Group; gate: Mesh; wake: Wake; past: (age: number) => ReturnType<typeof newBoatFrame> };
    let shapes: { hull: Geo; gate: Geo; lamp: Geo; lamps: MeshBasicMaterial[] } | null = null;
    const drawn: (Drawn | null)[] = boats.map(() => null);
    let now = 0;
    const make = (k: number): Drawn => {
        shapes ??= { ...buildBoat(), lamp: new SphereGeometry(0.07, 8, 6), lamps: LAMPS.map((l) => new MeshBasicMaterial({ color: new Color(l.c) })) };
        const group = new Group(), hull = new Mesh(shapes.hull, paint), gate = new Mesh(shapes.gate, paint), wake = new Wake(foam, HULL, LEVEL);
        hull.castShadow = hull.receiveShadow = true;
        LAMPS.forEach((l, i) => { const p = new Mesh(shapes!.lamp, shapes!.lamps[i]!); p.position.set(...l.p); group.add(p); });
        group.matrixAutoUpdate = false;
        const sample = newBoatFrame();
        group.add(hull, gate);
        root.add(group, wake.mesh);
        return { group, gate, wake, past: age => boatAt(k, now - 1000 * age, LEVEL, sample) };
    };

    const signs = new TimeSigns(root, wood);
    const signTick = (now: number) => STOPS.forEach((s, k) => {
        const first = BATHS.find((b) => b.id === s.id)!.decks[0]!, [x, z] = signSpot(first);
        signs.keep(s.id, x, z, first.yaw, () => ({ title: 'Båten', name: s.name, rows: departures(k, now).map((q) => [`Till ${STOPS[q.to.at(-1)!]!.name}`, hour(q.at)] as const).sort((a, b) => (a[1] < b[1] ? -1 : 1)) }));
    });

    const rapier = useRapier();
    const off = onTick('pre', (dt, world) => boatTick(rapier.rapier!, world, dt, me.position.x, me.position.z));
    let lookIn = 0;
    useTimedFrame('båt', (_, dt) => {
        if (!byLake(me.position.x, me.position.z, SEEN)) { if (root.visible) { root.visible = false; for (const d of drawn) d?.wake.hide(); } return; }
        root.visible = true;
        // Daylight catches the coloured glass. At dusk the lenses shine.
        if (shapes) for (let i = 0; i < shapes.lamps.length; i++) {
            shapes.lamps[i]!.color.copy(lenses[i]!).multiplyScalar(0.35 + 2.8 * (1 - environment.daylight));
        }
        now = renderTime() ?? serverNow();
        if ((lookIn -= dt) <= 0) { lookIn = 1; signTick(now); }
        for (const b of boats) {
            const f = drawnAt(b), near = Math.hypot(f.x - me.position.x, f.z - me.position.z) < SEEN;
            const d = near ? (drawn[b.k] ??= make(b.k)) : drawn[b.k];
            if (!d) continue;
            d.group.visible = near;
            if (!near) { d.wake.hide(); continue; }
            frameMatrix(f, d.group.matrix);
            d.group.matrixWorldNeedsUpdate = true;
            d.gate.visible = !gateOpen(f);
            if ((f.x - me.position.x) ** 2 + (f.z - me.position.z) ** 2 < 320 ** 2)
                d.wake.update(now / 1000, f, d.past, three.camera?.position ?? me.position);
            else d.wake.hide();
        }
    });
    ctx.onUnmounted(() => {
        off(); if (rapier.world) dropBoats();
        signs.dispose();
        for (const d of drawn) d?.wake.dispose();
        if (shapes) { for (const g of [shapes.hull, shapes.gate, shapes.lamp]) g.dispose(); for (const m of shapes.lamps) m.dispose(); }
        for (const m of [paint, wood, foam]) m.dispose();
    });
    return () => <primitive object={root} />;
});
