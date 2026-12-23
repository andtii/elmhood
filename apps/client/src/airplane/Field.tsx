// What stands at Älmhults flygfält: the markers along its strip, each with a glow in the dark (no light on anything), so that one finds the
// field from the air, and the windsock. Three draw calls, made when somebody first comes near enough to see it.
import { component } from 'sigx';
import { Color, Group, Mesh, MeshStandardMaterial, type BufferGeometry } from 'three';
import { LocalFrame, MeshBuilder, bar } from '@elmhood/town-kit';
import { useTimedFrame } from '../meter/timing.ts';
import { environment } from '../sky/environment.ts';
import { lampHalos } from '../sky/lamps.ts';
import { windVector } from '../sky/weather.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { windsock } from '../world/windsock.ts';
import { MARKERS, onStrip, SOCK, stripGround, U } from './field.ts';

/** Seen so far off (m, from its middle). */
const SEEN = 2200;
const WHITE = new Color('#eceee6'), ORANGE = new Color('#e8641e'), GALV = new Color('#9ea4a7');
const MID = onStrip(300);

/** A low ridge of two boards, `long` m along the strip. */
function marker(m: MeshBuilder, s: number, w: number, orange: boolean) {
    const at = onStrip(s, w), f = new LocalFrame(at.x, at.z, Math.atan2(U.z, U.x), stripGround(s, w)), l = orange ? 0.45 : 0.75, d = orange ? 0.75 : 0.32, h = 0.42;
    const c = orange ? ORANGE : WHITE;
    const [a, b, top0, top1] = [f.P(-l, d, -0.25), f.P(l, d, -0.25), f.P(-l, 0, h), f.P(l, 0, h)], [p, q] = [f.P(-l, -d, -0.25), f.P(l, -d, -0.25)];
    m.quad(a, b, top1, top0, c, f.N(0, 0.8, 0.6)); m.quad(q, p, top0, top1, c, f.N(0, -0.8, 0.6));
    m.tri(p, a, top0, c, f.N(-1, 0, 0)); m.tri(b, q, top1, c, f.N(1, 0, 0));
}

export const Field = component((ctx) => {
    const root = new Group(), wind = { x: 0, z: 0 };
    root.name = 'flygfältet';
    let made: { geos: BufferGeometry[]; mat: MeshStandardMaterial; sock: Mesh } | null = null, lookIn = 0;
    const make = () => {
        const m = new MeshBuilder(), w = new MeshBuilder(), g = heightAt(SOCK.x, SOCK.z) ?? stripGround(300, -15);
        for (const [s, v, orange] of MARKERS) marker(m, s, v, orange);
        bar(m, [SOCK.x, g - 0.4, SOCK.z], [SOCK.x, g + SOCK.high, SOCK.z], 0.06, GALV, 6);
        windsock(w, new LocalFrame(0, 0, 0, 0), 0, 0, 3.2, 0.42, 0.25);
        const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), sock = new Mesh(w.geometry(), mat), all = new Mesh(m.geometry(), mat);
        const lights = lampHalos([...MARKERS, ...MARKERS, ...MARKERS].map(([s, v]) => {   // (three in one: to be seen from high up)
            const { x, z } = onStrip(s, v); return { x, y: stripGround(s, v) + 0.6, z, r: 0, k: 0 }; }));
        sock.position.set(SOCK.x, g + SOCK.high - 0.45, SOCK.z);
        all.castShadow = sock.castShadow = true;
        root.add(all, sock, lights);
        return { geos: [all.geometry, sock.geometry, lights.geometry], mat, sock };
    };
    useTimedFrame('flygfält', (_, dt) => {
        if ((lookIn -= dt) > 0) return;
        lookIn = 0.5;
        const near = Math.hypot(me.position.x - MID.x, me.position.z - MID.z) < SEEN;
        if (root.visible !== near) root.visible = near;
        if (!near) return;
        const { sock } = (made ??= make());
        // it points where the wind goes, and hangs when there is none
        windVector(1, environment.windDirection, wind);
        sock.rotation.set(0, Math.atan2(-wind.z, wind.x), -1.25 + 1.2 * Math.min(1, environment.wind / 7), 'YXZ');
    });
    ctx.onUnmounted(() => { if (made) { for (const g of made.geos) g.dispose(); made.mat.dispose(); } });
    return () => <primitive object={root} />;
});
