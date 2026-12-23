// The hands of the platforms' clocks (world/platformThings.ts puts the clocks there, props/furniture.ts draws them), by the town's own time: one draw
// call for all of those near, moved once a minute.
import { component } from 'sigx';
import { BoxGeometry, InstancedMesh, Matrix4 } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { environment } from '../sky/environment.ts';
import { me } from '../state.ts';
import { figureMaterial } from '../kuller/material.ts';
import { painted } from '../world/painted.ts';
import { tileData, tileVersion } from '../world/tileIndex.ts';
import { CLOCK, turns } from '../world/platformThings.ts';

/** Seen so far off (m), and so many at once. */
const NEAR = 90, MOST = 6;
/** How long and how wide each hand is, of the dial's radius: the hour's, the minute's. */
const HANDS = [[0.52, 0.11], [0.8, 0.075]] as const;

export const PlatformClocks = component((ctx) => {
    const geo = painted(new BoxGeometry(1, 1, 0.008).translate(0, 0.42, 0), '#1b1c1f'), mesh = new InstancedMesh(geo, figureMaterial, MOST * 4), m = new Matrix4();
    mesh.name = 'platform-clocks'; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false;
    let every = 0, had = '';
    useTimedFrame('tåg', (_, dt) => {
        if ((every -= dt) > 0) return;
        every = 1;
        const at = turns(environment.hour), { x: px, z: pz } = me.position, near: { x: number; y: number; z: number; a: number }[] = [];
        for (const t of tileData.values()) {
            if (px < t.bounds.minX - NEAR || px > t.bounds.maxX + NEAR || pz < t.bounds.minZ - NEAR || pz > t.bounds.maxZ + NEAR) continue;
            for (const p of t.props) if (p.kind === 'clock' && near.length < MOST && Math.hypot(p.p[0] - px, p.p[1] - pz) < NEAR) near.push({ x: p.p[0], y: p.y ?? 0, z: p.p[1], a: p.a ?? 0 });
        }
        const now = `${at} ${tileVersion.n} ${near.map((c) => c.x)}`;
        if (now === had) return;
        had = now;
        let n = 0;
        for (const c of near) for (const face of [0, Math.PI]) for (const [i, [long, wide]] of HANDS.entries()) {
            // its own turn is clockwise as its reader sees it
            const a = c.a + face, turn = -at[i]! * Math.PI * 2, l = long * CLOCK.r, w = wide * CLOCK.r, s = Math.sin(a), k = Math.cos(a), cs = Math.cos(turn), sn = Math.sin(turn), out = CLOCK.out + 0.02 + i * 0.01;
            m.set(k * cs * w, -k * sn * l, s, c.x + s * out, sn * w, cs * l, 0, c.y + CLOCK.y, -s * cs * w, s * sn * l, k, c.z + k * out, 0, 0, 0, 1);
            mesh.setMatrixAt(n++, m);
        }
        mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true;
    });
    ctx.onUnmounted(() => { mesh.dispose(); geo.dispose(); });
    return () => <primitive object={mesh} />;
});
