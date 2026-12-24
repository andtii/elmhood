// Draws the level crossing the player is near: posts, signals, gantries and barriers (model.ts). Made when its
// ground is there, gone when far off; the lamps and barriers go by the shared clock, so everyone sees the same.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { AdditiveBlending, Color, Float32BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Points, PointsMaterial } from 'three';
import { barrierAt, type Crossing } from '@elmhood/protocol';
import { useTimedFrame } from '../meter/timing.ts';
import { renderTime } from '../physics/loop.ts';
import { environment } from '../sky/environment.ts';
import { haloTexture } from '../sky/lamps.ts';
import { lensMaterial } from '../world/lensMaterial.ts';
import { serverNow } from '../net/clock.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { surfaceMaterial } from '../world/ground/materials.ts';
import { standOn } from '../world/ground/standOn.ts';
import { propMaterial } from '../world/nature/materials.ts';
import { line, rail, type RailData } from '../world/rail/railData.ts';
import { townRails } from '../world/rail/towns.ts';
import { onRedraw } from '../world/redraw.ts';
import { layoutOf, lampsAt, seenFrom, type Layout } from './layout.ts';
import { armGeo, armMatrix, lampGeo, railsIn, standing } from './model.ts';
import { crossingPaint } from './paint.ts';
import { closings, crossingNear, CROSSINGS_OFF } from './store.ts';

/** The tracks over `c`: its town's, once they are here. */
const graphOf = (c: Crossing): RailData | null => (c.area ? townRails.get(c.area) : rail);

const SHOW = 380, HIDE = 460;

/** Where every post and barrier of `l` stands: null until all of the ground is there. */
function groundOf(l: Layout): ((x: number, z: number) => number) | null {
    const at = new Map<string, number>();
    for (const [x, z] of [...l.posts.map((p) => [p.x, p.z]), ...l.arms.flatMap((a) => [[a.x, a.z], a.road]), [l.cabinet.x, l.cabinet.z], ...l.gantries.flatMap((g) => [g.a, g.b])] as [number, number][]) {
        const y = heightAt(x, z);
        if (y === null) return null;
        at.set(`${x},${z}`, y);
    }
    return (x, z) => at.get(`${x},${z}`)!;
}

type Made = { crossing: Crossing; layout: Layout; roads: number[]; arms: InstancedMesh[]; of: [number, number][]; lamps: Record<'red1' | 'red2' | 'white', Mesh>; glow: Record<'red1' | 'red2' | 'white', Points>; /** where each one's glows are, and which posts' are drawn (bits) */ glows: Record<'red1' | 'red2' | 'white', number[][]>; seen: number; root: Group; rails?: Mesh; laying?: Generator<void, BufferGeometry>; dispose(): void };

const OFF_RED = new Color('#2c0808'), OFF_WHITE = new Color('#3a3a36'), ON_RED = new Color(1.6, 0.06, 0.04), ON_WHITE = new Color(1.3, 1.25, 1.1);

export const Crossings = component((ctx) => {
    const three = useThree(), root = new Group(), m = new Matrix4();
    root.name = 'crossings';
    // (the red and the yellow, of the booms and the crosses, are the signs' sheet: they shine back at one's lamps)
    const prop = crossingPaint(), inStreet = propMaterial(0.8);
    // (what lies in the street is drawn as much nearer as the street is, or that covers it from some metres off)
    ({ polygonOffset: inStreet.polygonOffset, polygonOffsetFactor: inStreet.polygonOffsetFactor, polygonOffsetUnits: inStreet.polygonOffsetUnits } = surfaceMaterial);
    inStreet.polygonOffsetFactor -= 1; inStreet.polygonOffsetUnits -= 1;
    const halo = (color: string, size: number) => new PointsMaterial({ map: haloTexture(), color, size, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
    // (the white one is weaker: it says that nothing comes)
    const glowMat = halo('#ff3020', 1), openMat = halo('#fff3d8', 1);
    let made: Made | null = null, acc = 1;

    const build = (crossing: Crossing): Made | null => {
        const layout = layoutOf(crossing), y = groundOf(layout);
        if (!y) return null;
        const g = new Group(), trash: { dispose(): void }[] = [];
        const still = new Mesh(standing(layout, crossing.tracks, y), prop);
        still.castShadow = still.receiveShadow = true;
        trash.push(still.geometry);
        g.add(still);
        // one model per length of barrier
        const lens = [...new Set(layout.arms.map((a) => a.len))], of: [number, number][] = [], arms: InstancedMesh[] = [];
        for (const len of lens) {
            const mesh = new InstancedMesh(armGeo(len), prop, layout.arms.filter((a) => a.len === len).length);
            mesh.frustumCulled = false; mesh.castShadow = true;
            arms.push(mesh); trash.push(mesh.geometry, mesh); g.add(mesh);
        }
        const n = lens.map(() => 0);
        for (const a of layout.arms) { const k = lens.indexOf(a.len); of.push([k, n[k]!++]); }
        const lamp = (kind: 'red1' | 'red2' | 'white') => {
            const { geo, at } = lampGeo(layout, kind, y), mat = lensMaterial(), mesh = new Mesh(geo, mat);
            trash.push(geo, mat); g.add(mesh);
            return { mesh, at };
        };
        const red1 = lamp('red1'), red2 = lamp('red2'), white = lamp('white');
        const glow = (at: number[][], mat = glowMat) => {
            const geo = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at.flat(), 3));
            geo.computeBoundingSphere();
            const p = new Points(geo, mat);
            p.renderOrder = 6; p.visible = false; // over the sky, as the lamps' halos
            trash.push(geo); g.add(p);
            return p;
        };
        const out: Made = {
            crossing, layout, arms, of, root: g, roads: layout.arms.map((a) => y(...a.road)),
            lamps: { red1: red1.mesh, red2: red2.mesh, white: white.mesh }, glow: { red1: glow(red1.at), red2: glow(red2.at), white: glow(white.at, openMat) },
            glows: { red1: red1.at, red2: red2.at, white: white.at }, seen: -1,
            dispose: () => { root.remove(g); out.rails?.geometry.dispose(); for (const t of trash) t.dispose(); },
        };
        root.add(g);
        return out;
    };
    const drop = () => { made?.dispose(); made = null; };

    useTimedFrame('bommar', (_, dt) => {
        acc += dt;
        if (acc > 0.4) {
            acc = 0;
            const near = crossingNear(me.position.x, me.position.z, HIDE);
            if (made && near?.crossing !== made.crossing) drop();
            if (!made && near && near.d < SHOW) made = build(near.crossing);
        }
        if (!made) return;
        // the rails in the street, once its surface is solid: they lie on it
        if (!made.rails && !made.laying && acc === 0 && standOn(made.crossing.x, made.crossing.z)?.sure && graphOf(made.crossing)) {
            made.laying = railsIn(made.crossing, graphOf(made.crossing)!.edges.map((e) => line(e.pts)), (x, z) => {
                const s = standOn(x, z)?.y ?? 0;
                return s - (heightAt(x, z) ?? s) > 0.02 ? s : null;
            }, (x, z) => heightAt(x, z) ?? 0, made.layout.stops);
        }
        // (a little a frame: thousands of rays, 50 ms at once)
        for (const t0 = performance.now(); made.laying && performance.now() - t0 < 3;) {
            const s = made.laying.next();
            if (!s.done) continue;
            made.laying = undefined;
            const rails = made.rails = new Mesh(s.value, inStreet);
            rails.receiveShadow = true;
            made.root.add(rails);
        }
        const t = renderTime() ?? serverNow(), list = closings(t), id = made.crossing.id, down = barrierAt(list, id, t), l = lampsAt(list, id, t);
        made.layout.arms.forEach((a, i) => { const [k, n] = made!.of[i]!; made!.arms[k]!.setMatrixAt(n, armMatrix(a, made!.roads[i]!, down, m)); });
        for (const a of made.arms) a.instanceMatrix.needsUpdate = true;
        for (const [kind, on] of [['red1', l.red === 1], ['red2', l.red === 2], ['white', l.white]] as const)
            (made.lamps[kind].material as MeshBasicMaterial).color.copy(kind === 'white' ? (on ? ON_WHITE : OFF_WHITE) : on ? ON_RED : OFF_RED);
        // (seen against the light of day a lamp hardly glows)
        glowMat.opacity = 0.9 - 0.65 * environment.daylight;
        const eye = three.camera!.position, seen = seenFrom(made.layout, eye.x, eye.z);
        // a lamp's glow is seen only from the side it shines to
        if (seen !== made.seen) {
            made.seen = seen;
            for (const kind of ['red1', 'red2', 'white'] as const) {
                const g = made.glow[kind].geometry, at = g.getAttribute('position');
                let n = 0;
                made.glows[kind].forEach((p, i) => { if (seen & (1 << i)) at.setXYZ(n++, p[0]!, p[1]!, p[2]!); });
                at.needsUpdate = true;
                g.setDrawRange(0, n);
            }
        }
        // (the glow is the eye's: it shrinks less than the lamp does, the farther off one stands)
        const far = Math.min(2.4, Math.max(1, Math.hypot(eye.x - made.crossing.x, eye.z - made.crossing.z) / 20));
        glowMat.size = 2.6 * far; openMat.size = 2 * far;
        openMat.opacity = 0.75 - 0.6 * environment.daylight;
        made.glow.red1.visible = l.red === 1; made.glow.red2.visible = l.red === 2; made.glow.white.visible = l.white;
    });

    const stopRedraw = onRedraw(() => { drop(); acc = 1; return Promise.resolve(); });
    ctx.onUnmounted(() => { stopRedraw(); drop(); prop.dispose(); inStreet.dispose(); glowMat.dispose(); openMat.dispose(); });
    return () => (CROSSINGS_OFF ? null : <primitive object={root} />);
});
