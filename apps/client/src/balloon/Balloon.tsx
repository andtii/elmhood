// The balloon drawn: its envelope lit from inside while the burner burns, the flame, the basket, and on days it doesn't fly packed
// on the grass; its colliders, and the sign on its field; and on a flying day those that go with it (others.ts). Nothing is made
// before somebody is near enough to see it.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useRapier } from '@sigx/three-rapier';
import { AdditiveBlending, CircleGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, type BufferGeometry, type Fog, type Material, type PerspectiveCamera } from 'three';
import { longDate } from '../events/format.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { onTick, renderTime } from '../physics/loop.ts';
import { light } from '../sky/materials.ts';
import { me } from '../state.ts';
import { frameMatrix, toLocal } from '../vehicles/cabin.ts';
import { TimeSigns, type SignText } from '../world/timeSign.ts';
import { hour } from '../boat/riding.ts';
import { burner, clothMaterial, litMaterial } from './cloth.ts';
import { companyNow, companyOut } from './company.ts';
import { flameHull, flameMaterial } from '../world/flame.ts';
import { FIELD, flights } from './flight.ts';
import { basket, envelope, FLAME } from './model.ts';
import { Others } from './others.ts';
import { balloon, balloonDrawn, balloonTick, byBalloon, calledOff, dropBalloon, HOURS, isOff } from './riding.ts';

/** Where the sign stands, and the way its board faces. */
export const SIGN = { x: FIELD.x - 5.5, z: FIELD.z + 6.5, yaw: 2.5 };
/** The burner's light on the grass reaches so far (m), and is seen until it is this high. */
const POOL = 11, HIGH = 26;

function signText(ms: number): SignText {
    const at = flights.next(ms, isOff), f = balloon.f;
    if (flights.pretend === null && !flights.today(ms)) return { title: 'Ballongen', name: HOURS, rows: [['Nästa flygdag', ''], [longDate(flights.nextDay(ms)), '']] };
    const rows: [string, string][] = Number.isNaN(at) ? [] : at - ms < 43_200_000 ? [['Nästa lyfter', hour(at)]] : [['Nästa', longDate(at)]];
    if (f.off) rows.unshift([calledOff(f.at), `Ej ${hour(f.at)}`]);
    return { title: 'Ballongen', name: 'Alla får åka med', rows };
}

/** A round patch of light, none at its edge. */
function pool(): BufferGeometry {
    const g = new CircleGeometry(POOL, 24).rotateX(-Math.PI / 2), n = g.attributes.position!.count, c = new Float32Array(n * 3);
    c[0] = c[1] = c[2] = 1;
    g.setAttribute('color', new Float32BufferAttribute(c, 3));
    return g;
}

export const Balloon = component((ctx) => {
    const three = useThree();
    const root = new Group(), it = new Group();
    root.name = 'balloon';
    it.matrixAutoUpdate = false;
    root.add(it);
    const wood = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    let made: { geos: BufferGeometry[]; mats: Material[]; envelope: Mesh; up: Mesh[]; gate: Mesh; bag: Mesh; fire: Mesh; pool: Mesh<BufferGeometry, MeshBasicMaterial> } | null = null;
    const make = () => {
        const b = basket(), cane = litMaterial(true), rest = litMaterial(false), cloth = clothMaterial(false), flame = flameMaterial('balloon-flame', FLAME, burner);
        const glow = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
        const env = new Mesh(envelope(), cloth), hold = new Mesh(b.wicker, cane), fittings = new Mesh(b.fittings, rest), gate = new Mesh(b.gate, cane), bag = new Mesh(b.bag, rest), fire = new Mesh(flameHull(FLAME), flame), lit = new Mesh(pool(), glow);
        env.castShadow = hold.castShadow = true;
        hold.receiveShadow = fittings.receiveShadow = gate.receiveShadow = true;
        fire.renderOrder = 12; lit.renderOrder = 6;
        lit.position.set(FIELD.x, FIELD.y + 0.05, FIELD.z);
        it.add(env, hold, fittings, gate, bag, fire); root.add(lit);
        return { geos: [env, hold, fittings, gate, bag, fire, lit].map((m) => m.geometry as BufferGeometry), mats: [cane, rest, cloth, flame, glow], envelope: env, up: [fire], gate, bag, fire, pool: lit };
    };
    let others: Others | null = null;
    const signs = new TimeSigns(root, wood), rapier = useRapier(), warm = new Color(1, 0.5, 0.18), eye = new Vector3();
    const off = onTick('pre', (dt, world) => balloonTick(rapier.rapier!, world, dt, me.position.x, me.position.y, me.position.z));
    let lookIn = 0;
    useTimedFrame('ballong', (_, dt) => {
        const near = byBalloon(me.position.x, me.position.z);
        if (root.visible !== near) root.visible = near;
        if (!near) { companyNow.now = null; return; }
        if ((lookIn -= dt) <= 0) { lookIn = 1; signs.keep('field', SIGN.x, SIGN.z, SIGN.yaw, () => signText(serverNow())); }
        const f = balloonDrawn(), m = (made ??= make()), camera = three.camera as unknown as PerspectiveCamera, t = renderTime() ?? serverNow(), s = (t / 1000) % 1000;
        // its company: made on a flying day only
        const out = companyOut(t);
        if (out && !others) { others = new Others(); root.add(others.root); }
        companyNow.now = out ? others!.now : null;
        if (others) { others.root.visible = out; if (out) others.set(t, isOff, camera, three.scene.fog as unknown as Fog | null); }
        frameMatrix(f, it.matrix);
        it.matrixWorldNeedsUpdate = true;
        // it fills from the ground up
        m.envelope.visible = f.fill > 0.02;
        const k = 0.25 + 0.75 * f.fill;
        if (m.envelope.visible) m.envelope.scale.set(k, f.fill, k);
        m.bag.visible = f.fill < 0.5; m.gate.visible = !(f.standing && f.fill === 1);
        const flicker = f.fire * (0.88 + 0.07 * Math.sin(s * 31) * Math.sin(s * 47) + 0.05 * Math.sin(s * 83));
        burner.fire.value = flicker; burner.dark.value = light.night; burner.time.value = s;
        camera.getWorldPosition(eye);
        toLocal(f, eye.x, eye.y, eye.z, burner.eye.value);
        m.fire.visible = f.fire > 0.02;
        const up = f.y - FIELD.y, shine = flicker * (0.04 + 0.5 * light.night) * Math.max(0, 1 - up / HIGH) ** 2;
        m.pool.visible = shine > 0.004;
        if (m.pool.visible) { m.pool.position.x = f.x; m.pool.position.z = f.z; m.pool.material.color.copy(warm).multiplyScalar(shine); }
    });
    ctx.onUnmounted(() => {
        off(); if (rapier.world) dropBalloon();
        signs.dispose();
        if (made) { for (const g of made.geos) g.dispose(); for (const a of made.mats) a.dispose(); }
        if (others) { companyNow.now = null; others.dispose(); }
        wood.dispose();
    });
    return () => <primitive object={root} />;
});
