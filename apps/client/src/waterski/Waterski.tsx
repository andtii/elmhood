// The motorboats and the ropes of those on water skis near, ours and the others': each boat is worked out from its skier
// (track.ts `boatOf`), so nobody sends it. At most MOST at a time; nothing is made before somebody skis.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry } from 'three';
import { plainBox, MeshBuilder } from '@elmhood/town-kit';
import { LEVEL } from '../boat/riding.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { lookFromSeed } from '@elmhood/protocol';
import { useTimedFrame } from '../meter/timing.ts';
import { avatarGroups } from '../net/RemotePlayers.tsx';
import { remotes } from '../net/net.ts';
import { me } from '../state.ts';
import { serverNow } from '../net/clock.ts';
import { afloat } from '../vehicles/float.ts';
import { windSurfaceAt } from '../world/water/surface.ts';
import { hull } from '../vehicles/hull.ts';
import { Wake, wakeMaterial } from '../vehicles/wake.ts';
import type { Source } from '../world/water/wash.ts';
import { isWaterski, SKI_WAIT } from './anim.ts';
import { skiBoats } from './state.ts';
import { along, boatOf, newTow, ROPE, TIED, towAt, towBend } from './track.ts';

/** How many boats are drawn, the nearest (others are only their skier), and how far off (m). */
const MOST = 4, SEEN = 400;
/** A rig nobody has. */
const FREE = -2;
const HULL = { w: 0.95, l: 2.4, back: 0.2, deck: 0.42 };
/** Where the rope is tied over the water, and the hands: over the feet, and out in front (m). */
const PYLON = 1.15, HANDS = 1.0, REACH = 0.42;

function boatShape(): BufferGeometry {
    const m = new MeshBuilder(), RED = new Color('#c8452f'), WHITE = new Color('#f2f1ea'), GREY = new Color('#3c4248'), GLASS = new Color('#9cc3d4'), STEEL = new Color('#cfd4d6');
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color) => plainBox(m, x0, x1, y0, y1, z0, z1, c);
    hull(m, HULL, [{ lo: [-0.3, 0.6], hi: [0.12, 0.92], c: WHITE }, { lo: [0.12, 0.92], hi: [0.46, 1], c: RED }], WHITE, RED);
    box(-0.7, 0.7, 0.42, 0.62, -0.75, -0.55, WHITE);
    m.quad([-0.7, 0.6, -0.72], [0.7, 0.6, -0.72], [0.62, 0.98, -0.45], [-0.62, 0.98, -0.45], GLASS, [0, 0.5, -1]);
    m.quad([-0.7, 0.6, -0.71], [0.7, 0.6, -0.71], [0.62, 0.98, -0.44], [-0.62, 0.98, -0.44], GLASS, [0, -0.5, 1]);
    box(-0.65, 0.65, 0.42, 0.72, 0.35, 0.8, GREY);
    for (const s of [-1, 1]) box(s * 0.9 - 0.04, s * 0.9 + 0.04, 0.42, 0.58, -0.4, 2.35, WHITE);
    box(-0.03, 0.03, 0.42, PYLON, TIED - 0.03, TIED + 0.03, STEEL); box(-0.28, 0.28, 0.4, 0.5, 1.5, 1.7, STEEL);
    box(-0.2, 0.2, 0.3, 0.95, 2.36, 2.75, GREY); box(-0.08, 0.08, -0.5, 0.3, 2.45, 2.6, GREY);
    return m.geometry();
}

type Rig = { key: string; root: Group; boat: Group; rope: Mesh; bar: Mesh; wake: Wake; past: (age: number) => Source; yaw: number; driver: ReturnType<typeof makeKullerAvatar>; id: number; i: number; v: number; x: number; z: number };

export const Waterski = component((ctx) => {
    const motion = { y: 0, slope: 0, roll: 0 };
    const three = useThree();
    const root = new Group();
    root.name = 'waterski';
    let shapes: { boat: BufferGeometry; rope: BufferGeometry; bar: BufferGeometry; paint: MeshStandardMaterial; line: MeshStandardMaterial; foam: MeshStandardMaterial } | null = null;
    const rigs: Rig[] = [], tow = newTow(), a = new Vector3(), b = new Vector3();
    const make = (): Rig => {
        shapes ??= {
            boat: boatShape(), rope: new CylinderGeometry(0.012, 0.012, 1, 5, 1, true).rotateX(Math.PI / 2), bar: new BoxGeometry(0.34, 0.03, 0.03),
            paint: new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), line: new MeshStandardMaterial({ color: '#e9dfa8', roughness: 0.8 }), foam: wakeMaterial(),
        };
        const s = shapes, g = new Group(), boat = new Group(), rope = new Mesh(s.rope, s.line), bar = new Mesh(s.bar, s.line), wake = new Wake(s.foam, HULL, LEVEL, ROPE + TIED), shell = new Mesh(s.boat, s.paint);
        const driver = makeKullerAvatar(lookFromSeed('vattenskidor'));
        for (let k = 0; k < 12; k++) driver.update(0.1, 0, 'sit');
        driver.group.position.set(-0.3, 0.3, 0.42);
        shell.castShadow = true;
        boat.add(shell, driver.group);
        g.add(boat, rope, bar, wake.mesh);
        root.add(g);
        const sample = { ...newTow(), v: 0 };
        const rig: Rig = { key: '', root: g, boat, rope, bar, wake, driver, id: FREE, i: -1, v: 0, x: 0, z: 0, yaw: 0,
            past(age) {
                // A remote skier gives us position and animation only.
                // Trace back along the known tow lane at inferred speed.
                const index = rig.i - along(rig.i, age * rig.v);
                towAt(index, sample);
                sample.v = index < 0 ? 0 : rig.v;
                return sample;
            },
        };
        return rig;
    };
    type One = { id: number; x: number; y: number; z: number; yaw: number; wait: boolean; d: number };
    const near: One[] = Array.from({ length: MOST }, () => ({ id: FREE, x: 0, y: 0, z: 0, yaw: 0, wait: false, d: 0 }));
    let count = 0;
    const skis = { x: 0, z: 0, yaw: 0, v: 0 };
    const see = (id: number, anim: string, p: { x: number; y: number; z: number }, yaw: number) => {
        const d = Math.hypot(p.x - me.position.x, p.z - me.position.z);
        if (d >= SEEN || (count === MOST && d >= near[MOST - 1]!.d)) return;
        let i = Math.min(count, MOST - 1);
        const o = near[i]!;
        while (i > 0 && near[i - 1]!.d > d) { near[i] = near[i - 1]!; i--; }
        near[i] = o;
        o.id = id; o.x = p.x; o.y = p.y; o.z = p.z; o.yaw = yaw; o.wait = anim === SKI_WAIT; o.d = d;
        if (count < MOST) count++;
    };
    const rigFor = (id: number) => {
        for (let i = 0; i < rigs.length; i++) if (rigs[i]!.id === id) return rigs[i];
        return undefined;
    };
    useTimedFrame('vattenskidor', (_, dt) => {
        count = 0;
        if (isWaterski(me.anim)) see(-1, me.anim, me.position, me.yaw);
        for (const [id, r] of remotes) {
            const anim = r.samples[r.samples.length - 1]?.e.anim ?? '';
            if (!isWaterski(anim)) continue;
            const g = avatarGroups.get(id);
            if (g?.visible) see(id, anim, g.position, g.rotation.y);
        }
        skiBoats.length = 0;
        root.visible = count > 0;
        // Everybody keeps their rig. Return the others, including the wash.
        for (const r of rigs) {
            let i = 0;
            while (i < count && near[i]!.id !== r.id) i++;
            if (i === count) { r.id = FREE; r.i = -1; r.root.visible = false; r.wake.hide(); }
        }
        for (let k = 0; k < count; k++) {
            const o = near[k]!;
            let r = rigFor(o.id) ?? rigFor(FREE);
            if (!r) rigs.push(r = make());
            if (r.id !== o.id) { r.id = o.id; r.key = `skid${o.id}`; r.i = -1; r.v = 0; }
            const i = boatOf(o.x, o.z, r.i);
            r.root.visible = i >= 0;
            if (i < 0) { r.i = -1; r.wake.hide(); continue; }
            towAt(i, tow);
            const went = r.i < 0 || dt <= 0 ? 0 : Math.hypot(tow.x - r.x, tow.z - r.z) / dt;
            r.v += (Math.min(20, went) - r.v) * Math.min(1, dt * 4);
            r.i = i; r.x = tow.x; r.z = tow.z; r.yaw = tow.yaw;
            const go = Math.min(1, r.v / 12);
            afloat(motion, windSurfaceAt, serverNow() / 1000, LEVEL, tow.x, tow.z, tow.yaw, HULL.l, HULL.w, r.v, towBend(i));
            r.boat.position.set(tow.x, motion.y, tow.z);
            r.boat.rotation.set(motion.slope, tow.yaw, motion.roll, 'YXZ');
            skis.x = o.x; skis.z = o.z; skis.yaw = o.yaw; skis.v = r.v;
            r.wake.update(serverNow() / 1000, r, r.past, three.camera?.position ?? me.position, go > 0.3 && !o.wait && o.y < LEVEL + 0.4 ? skis : undefined);
            // the rope, from the pole to the bar in their hands
            a.set(tow.tx, motion.y + PYLON * Math.cos(motion.slope) - TIED * Math.sin(motion.slope), tow.tz);
            b.set(o.x - Math.sin(o.yaw) * REACH, o.y + (o.wait ? 1.05 : HANDS), o.z - Math.cos(o.yaw) * REACH);
            r.rope.position.copy(a).add(b).multiplyScalar(0.5); r.rope.lookAt(b); r.rope.scale.z = a.distanceTo(b);
            r.bar.position.copy(b); r.bar.rotation.y = o.yaw;
            skiBoats.push(r);
        }
    });
    ctx.onUnmounted(() => {
        skiBoats.length = 0;
        for (const r of rigs) { r.driver.dispose(); r.wake.dispose(); }
        if (shapes) { for (const g of [shapes.boat, shapes.rope, shapes.bar]) g.dispose(); for (const m of [shapes.paint, shapes.line, shapes.foam]) m.dispose(); }
    });
    return () => <primitive object={root} />;
});
