// Draws the railway's main signals (signals.ts) near the player: posts, lamps and the lit one's glow in a draw call each, none where there are none.
import { component } from 'sigx';
import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Points, PointsMaterial, Quaternion, Vector3 } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { renderTime } from '../physics/loop.ts';
import { haloTexture } from '../sky/lamps.ts';
import { me } from '../state.ts';
import { Geo, hsl } from '../world/nature/geo.ts';
import { hood, lens } from '../world/lens.ts';
import { lensMaterial } from '../world/lensMaterial.ts';
import { propMaterial } from '../world/nature/materials.ts';
import { rail } from '../world/rail/railData.ts';
import { getCatenary } from '../world/rail/catenary.ts';
import { currentPlans } from './carPose.ts';
import { lineGraph } from './lineGraph.ts';
import { cabinet } from '../crossings/cabinet.ts';
import { heightAt } from '../world/terrain.ts';
import { cabinetsOf, isGreen, signalsOf, type Cabinet, type Signal } from './signals.ts';
import { serverNow } from './timetable.ts';

/** Drawn so far off (m), and at most so many. */
const NEAR = 550, MOST = 48;
/** Their cabinets: so near, at most so many. */
const BOX_NEAR = 300, BOXES = 4;
/** How far under the top of the rail its foot is; how high over it the green and the red lamp are, how large, and how far out from the post they and the lit one's glow are (m). */
const FOOT = 0.4, GREEN = 4.05, RED = 3.65, LAMP = 0.1, OUT = 0.13, GLOW = 0.16;
const LIT = { green: new Color(0.1, 1.5, 0.55), red: new Color(1.6, 0.08, 0.05) }, OUT_GREEN = new Color('#0b231a'), OUT_RED = new Color('#2a0a0a');

/** One signal, its foot at y = 0 and its lamps facing +z. */
function model(): BufferGeometry {
    const g = new Geo(), steel = hsl(0.58, 0.04, 0.5), black = hsl(0, 0, 0.035), white = hsl(0.12, 0.05, 0.85), top = FOOT + GREEN + 0.5, mid = FOOT + (GREEN + RED) / 2;
    g.box([-0.28, -0.4, -0.28], [0.28, 0.12, 0.28], hsl(0.1, 0.03, 0.42));
    g.tube([0, 0, 0], [0, top - 0.1, 0], 0.06, 0.05, 8, steel);
    // the ladder behind it
    for (const x of [-0.16, 0.16]) g.tube([x, 0.1, -0.32], [x, top - 0.5, -0.2], 0.016, 0.016, 4, steel);
    for (let i = 1; i < 11; i++) { const y = 0.1 + i * 0.36, z = -0.32 + (0.12 * (y - 0.1)) / (top - 0.6); g.tube([-0.16, y, z], [0.16, y, z], 0.012, 0.012, 4, steel); }
    // ... held to the post, and to its foot
    for (const y of [1.2, 2.8, top - 0.6]) { const z = -0.32 + (0.12 * (y - 0.1)) / (top - 0.6); g.box([-0.17, y - 0.02, z - 0.01], [0.17, y + 0.02, z + 0.01], steel); g.box([-0.02, y - 0.02, z], [0.02, y + 0.02, 0], steel); }
    // the box its lamps sit in, and under it a small plate
    g.box([-0.2, mid - 0.42, -0.14], [0.2, mid + 0.42, 0.045], black);
    g.box([-0.11, mid - 0.78, 0.055], [0.11, mid - 0.64, 0.066], white);
    // the black screen with its white edge, and a hood over each lamp
    g.box([-0.28, mid - 0.56, 0.05], [0.28, mid + 0.56, 0.075], white);
    g.box([-0.24, mid - 0.52, 0.045], [0.24, mid + 0.52, 0.1], black);
    for (const y of [FOOT + GREEN, FOOT + RED]) hood(g, 0, y, 0.1, 0.32, LAMP + 0.02, black);
    return g.geometry();
}

export const Signals = component((ctx) => {
    const root = new Group(), geo = model(), lamp = new Geo();
    lens(lamp, 0, 0, 0, LAMP);
    const lampGeo = lamp.geometry(), lampMat = lensMaterial();
    const posts = new InstancedMesh(geo, propMaterial(0.45), MOST), lamps = new InstancedMesh(lampGeo, lampMat, MOST * 2);
    const glowGeo = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(new Float32Array(MOST * 3), 3)).setAttribute('color', new Float32BufferAttribute(new Float32Array(MOST * 3), 3));
    const glowMat = new PointsMaterial({ map: haloTexture(), size: 1.5, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }), glow = new Points(glowGeo, glowMat);
    const boxGeo = cabinet().geometry(), boxes = new InstancedMesh(boxGeo, posts.material, BOXES);
    boxes.visible = false;
    root.name = 'signals'; root.visible = false;
    glow.renderOrder = 6;   // over the sky, as the lamps' halos
    posts.castShadow = posts.receiveShadow = boxes.castShadow = boxes.receiveShadow = true;
    for (const m of [posts, lamps, glow, boxes]) m.frustumCulled = false;
    root.add(posts, lamps, glow, boxes);

    let all: Signal[] = signalsOf(rail, getCatenary(rail).masts), cabinets: Cabinet[] = cabinetsOf(all, rail, getCatenary(rail).masts), stood = '', version = 0, near: Signal[] = [], shown = '', every = 0;
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), p = new Vector3(), one = new Vector3(1, 1, 1);
    const place = () => {
        near.forEach((s, i) => {
            // facing those who come
            q.setFromAxisAngle(up, Math.atan2(-s.dx, -s.dz));
            posts.setMatrixAt(i, m.compose(p.set(s.x, s.y - FOOT, s.z), q, one));
            for (const [k, y] of [GREEN, RED].entries()) lamps.setMatrixAt(i * 2 + k, m.compose(p.set(s.x - s.dx * OUT, s.y + y, s.z - s.dz * OUT), q, one));
        });
        posts.count = near.length; lamps.count = near.length * 2; glowGeo.setDrawRange(0, near.length);
        posts.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true;
        root.visible = near.length > 0;
    };
    useTimedFrame('tåg', (_, dt) => {
        if ((every -= dt) > 0) return;
        every = 0.5;
        if (version !== lineGraph.version && lineGraph.data) {
            version = lineGraph.version;
            // the line's beyond Älmhult's own tracks
            const own = signalsOf(rail, getCatenary(rail).masts);
            const masts = getCatenary(lineGraph.data).masts, beyond = signalsOf(lineGraph.data, masts).filter((s) => own.every((o) => Math.hypot(o.x - s.x, o.z - s.z) > 300));
            all = [...own, ...beyond];
            cabinets = [...cabinetsOf(own, rail, getCatenary(rail).masts), ...cabinetsOf(beyond, lineGraph.data, masts)];
        }
        const { x, z } = me.position, next = all.filter((s) => Math.hypot(s.x - x, s.z - z) < NEAR).slice(0, MOST);
        if (next.length !== near.length || next.some((s, i) => s !== near[i])) { near = next; shown = ''; place(); }
        if (!near.length) return;
        // (each on its ground, once that is there)
        const by = cabinets.flatMap((c) => { const y = Math.hypot(c.x - x, c.z - z) < BOX_NEAR ? heightAt(c.x, c.z) : null; return y === null ? [] : [{ c, y }]; }).slice(0, BOXES), key = by.map(({ c, y }) => `${c.x},${y}`).join();
        if (key !== stood) {
            stood = key;
            by.forEach(({ c, y }, i) => boxes.setMatrixAt(i, m.compose(p.set(c.x, y, c.z), q.setFromAxisAngle(up, Math.atan2(c.nx, c.nz)), one)));
            boxes.count = by.length; boxes.visible = by.length > 0;
            boxes.instanceMatrix.needsUpdate = true;
        }
        const plans = currentPlans(), t = renderTime() ?? serverNow(), says = near.map((s) => (isGreen(s, plans, t) ? 'g' : 'r')).join('');
        if (says === shown) return;
        shown = says;
        const at = glowGeo.getAttribute('position'), c = glowGeo.getAttribute('color');
        near.forEach((s, i) => {
            const green = says[i] === 'g', lit = green ? LIT.green : LIT.red;
            lamps.setColorAt(i * 2, green ? LIT.green : OUT_GREEN); lamps.setColorAt(i * 2 + 1, green ? OUT_RED : LIT.red);
            // (right before its lens: farther out it stands beside it for whoever looks up at it)
            at.setXYZ(i, s.x - s.dx * GLOW, s.y + (green ? GREEN : RED), s.z - s.dz * GLOW);
            c.setXYZ(i, lit.r * 0.6, lit.g * 0.6, lit.b * 0.6);
        });
        lamps.instanceColor!.needsUpdate = at.needsUpdate = c.needsUpdate = true;
    });
    ctx.onUnmounted(() => { for (const d of [posts, lamps, boxes, boxGeo, geo, lampGeo, lampMat, glowGeo, glowMat]) d.dispose(); });
    return () => <primitive object={root} />;
});
