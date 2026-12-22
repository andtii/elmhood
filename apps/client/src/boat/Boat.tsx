// The boats on Möckeln drawn (one mesh each, and its gate while it is shut), their wake, their colliders, and a sign at
// each jetty that says when the next one goes. Nothing is made before one is near, nor worked out but where the two are.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, type BufferGeometry as Geo } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { onTick, renderTime } from '../physics/loop.ts';
import { me } from '../state.ts';
import { BATHS } from '../swim/places.ts';
import { frameMatrix } from '../vehicles/cabin.ts';
import { dropPostSign, postSign } from '../world/postSign.ts';
import { heightAt } from '../world/terrain.ts';
import { WATER_ORDER } from '../world/water/material.ts';
import { buildBoat, LAMPS } from './model.ts';
import { HALF_L, HALF_W } from './plan.ts';
import { byLake, departures, FAST, STOPS } from './route.ts';
import { boats, boatTick, drawnAt, dropBoats, gateOpen, hour, LEVEL, SEEN, signSpot } from './riding.ts';

/** How far off a sign is made and let go (m). */
const SIGN = 160;

/** The wake: two arms from the bow and the wash behind, flat on the water, fading out (its frame; drawn longer the faster). */
function wakeGeometry(): Geo {
    const pos: number[] = [], col: number[] = [], strip = (pts: [number, number, number, number][]) => {
        for (let i = 1; i < pts.length; i++) {
            const [x0, z0, w0, a0] = pts[i - 1]!, [x1, z1, w1, a1] = pts[i]!;
            // whitest along its middle, nothing at its edges
            for (const [l, r] of [[-1, 0], [0, 1]] as const) {
                const A = [x0 + l * w0, z0, l ? 0 : a0], C = [x0 + r * w0, z0, r ? 0 : a0], D = [x1 + l * w1, z1, l ? 0 : a1], E = [x1 + r * w1, z1, r ? 0 : a1];
                for (const [x, z, a] of [A, E, C, A, D, E]) { pos.push(x!, 0, z!); col.push(1, 1, 1, a!); }
            }
        }
    };
    for (const s of [-1, 1]) strip([[s * 0.5, -HALF_L + 0.3, 0.1, 0], [s * HALF_W, -2, 0.35, 0.9], [s * 2.6, 5, 0.6, 0.6], [s * 5, 18, 1, 0.28], [s * 8.5, 38, 1.6, 0]]);
    strip([[0, HALF_L - 0.4, 1.8, 0.95], [0, 12, 2.2, 0.55], [0, 24, 2.8, 0.25], [0, 46, 3.8, 0]]);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(col), 4));
    return g;
}

function paintSign(d: CanvasRenderingContext2D, name: string, rows: [string, string][]) {
    d.fillStyle = '#1f4d73'; d.fillRect(0, 0, 512, 256);
    d.strokeStyle = '#eef0ea'; d.lineWidth = 6; d.strokeRect(9, 9, 494, 238);
    d.fillStyle = '#eef0ea'; d.textBaseline = 'middle';
    d.font = '700 46px system-ui, sans-serif'; d.fillText('Båten', 34, 54);
    d.font = '400 28px system-ui, sans-serif'; d.textAlign = 'right'; d.fillText(name, 478, 56);
    d.fillRect(34, 88, 444, 3);
    rows.forEach(([to, at], i) => {
        const y = rows.length > 1 ? 130 + i * 68 : 162;
        d.textAlign = 'left'; d.font = '500 40px system-ui, sans-serif'; d.fillText(`Till ${to}`, 34, y);
        d.textAlign = 'right'; d.font = '700 46px system-ui, sans-serif'; d.fillText(at, 478, y);
    });
}

export const Boat = component((ctx) => {
    const root = new Group();
    root.name = 'boat';
    const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), wood = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const foam = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    foam.defines = { NO_WEATHER: '' };
    type Drawn = { group: Group; gate: Mesh; wake: Mesh };
    let shapes: { hull: Geo; gate: Geo; wake: Geo; lamp: Geo; lamps: MeshBasicMaterial[] } | null = null;
    const drawn: (Drawn | null)[] = boats.map(() => null);
    const make = (): Drawn => {
        shapes ??= { ...buildBoat(), wake: wakeGeometry(), lamp: new SphereGeometry(0.07, 8, 6), lamps: LAMPS.map((l) => new MeshBasicMaterial({ color: new Color(l.c) })) };
        const group = new Group(), hull = new Mesh(shapes.hull, paint), gate = new Mesh(shapes.gate, paint), wake = new Mesh(shapes.wake, foam);
        hull.castShadow = hull.receiveShadow = true;
        LAMPS.forEach((l, i) => { const p = new Mesh(shapes!.lamp, shapes!.lamps[i]!); p.position.set(...l.p); group.add(p); });
        group.matrixAutoUpdate = false;
        wake.renderOrder = WATER_ORDER + 1;
        group.add(hull, gate);
        root.add(group, wake);
        return { group, gate, wake };
    };

    const signs = new Map<number, { sign: Group; text: string }>();
    const signTick = (now: number) => {
        STOPS.forEach((s, k) => {
            const first = BATHS.find((b) => b.id === s.id)!.decks[0]!, [x, z] = signSpot(first), d = Math.hypot(x - me.position.x, z - me.position.z), have = signs.get(k);
            if (d > SIGN) { if (have) { dropPostSign(have.sign); signs.delete(k); } return; }
            const rows = departures(k, now).map((q): [string, string] => [STOPS[q.to.at(-1)!]!.name, hour(q.at)]).sort((a, b) => (a[1] < b[1] ? -1 : 1)), text = rows.flat().join(' '), y = heightAt(x, z);
            if (have?.text === text || y == null) return;
            if (have) dropPostSign(have.sign);
            const sign = postSign({ w: 1.7, y: 1.55, at: 0.75, top: 1.98 }, wood, (g) => paintSign(g, s.name, rows));
            sign.position.set(x, y, z); sign.rotation.y = first.yaw;
            root.add(sign);
            signs.set(k, { sign, text });
        });
    };

    const rapier = useRapier();
    const off = onTick('pre', (dt, world) => boatTick(rapier.rapier!, world, dt, me.position.x, me.position.z));
    let lookIn = 0;
    useTimedFrame('båt', (_, dt) => {
        if (!byLake(me.position.x, me.position.z, SEEN)) { if (root.visible) root.visible = false; return; }
        root.visible = true;
        const now = renderTime() ?? serverNow();
        if ((lookIn -= dt) <= 0) { lookIn = 1; signTick(now); }
        for (const b of boats) {
            const f = drawnAt(b), near = Math.hypot(f.x - me.position.x, f.z - me.position.z) < SEEN;
            const d = near ? (drawn[b.k] ??= make()) : drawn[b.k];
            if (!d) continue;
            d.group.visible = near;
            const go = near ? f.v / FAST : 0;
            d.wake.visible = go > 0.05;
            if (!near) continue;
            frameMatrix(f, d.group.matrix);
            d.group.matrixWorldNeedsUpdate = true;
            d.gate.visible = !gateOpen(f);
            if (go > 0.05) { d.wake.position.set(f.x, LEVEL + 0.03, f.z); d.wake.rotation.y = f.yaw; d.wake.scale.set(1, 1, 0.35 + 0.65 * go); }
        }
    });
    ctx.onUnmounted(() => {
        off(); if (rapier.world) dropBoats();
        for (const s of signs.values()) dropPostSign(s.sign);
        if (shapes) { for (const g of [shapes.hull, shapes.gate, shapes.wake, shapes.lamp]) g.dispose(); for (const m of shapes.lamps) m.dispose(); }
        for (const m of [paint, wood, foam]) m.dispose();
    });
    return () => <primitive object={root} />;
});
