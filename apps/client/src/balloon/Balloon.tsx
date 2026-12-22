// The balloon drawn: its envelope lit from inside while the burner burns, the basket, and on days it doesn't fly packed on
// the grass; its colliders, and the sign on its field. Nothing is made before somebody is near enough to see it.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { ConeGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, type BufferGeometry } from 'three';
import { longDate } from '../events/format.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { onTick } from '../physics/loop.ts';
import { light } from '../sky/materials.ts';
import { me } from '../state.ts';
import { frameMatrix } from '../vehicles/cabin.ts';
import { TimeSigns, type SignText } from '../world/timeSign.ts';
import { hour } from '../boat/riding.ts';
import { FIELD, flysToday, nextDay, nextFlight, pretend } from './flight.ts';
import { basket, envelope, FLAME } from './model.ts';
import { balloon, balloonDrawn, balloonTick, byBalloon, calledOff, dropBalloon, HOURS, isOff } from './riding.ts';

/** Where the sign stands, and the way its board faces. */
export const SIGN = { x: FIELD.x - 5.5, z: FIELD.z + 6.5, yaw: 2.5 };

const flame = { value: 0 }, dark = { value: 0 };
/** Thin cloth: by day a little light comes through it, in the dark the burner's, by its `glow`. */
function clothMaterial(): MeshStandardMaterial {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide });
    m.defines = { NO_WEATHER: '' };
    m.onBeforeCompile = (s) => {
        s.uniforms.uFlame = flame; s.uniforms.uDark = dark;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlame, uDark;\nvarying float vGlow;')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.72, 0.42 ) * vGlow * uFlame * ( 0.16 + 1.1 * uDark ) + diffuseColor.rgb * 0.2 * ( 1.0 - uDark );');
    };
    m.customProgramCacheKey = () => 'balloon-cloth';
    return m;
}

function signText(ms: number): SignText {
    const at = nextFlight(ms, isOff), f = balloon.f;
    if (pretend.min === null && !flysToday(ms)) return { title: 'Ballongen', name: HOURS, rows: [['Nästa flygdag', ''], [longDate(nextDay(ms)), '']] };
    const rows: [string, string][] = Number.isNaN(at) ? [] : at - ms < 43_200_000 ? [['Nästa lyfter', hour(at)]] : [['Nästa', longDate(at)]];
    if (f.off) rows.unshift([calledOff(f.at), `Ej ${hour(f.at)}`]);
    return { title: 'Ballongen', name: 'Alla får åka med', rows };
}

export const Balloon = component((ctx) => {
    const root = new Group(), it = new Group();
    root.name = 'balloon';
    it.matrixAutoUpdate = false;
    root.add(it);
    const wood = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const fireMat = new MeshBasicMaterial({ color: '#ffa23a', transparent: true, opacity: 0.72, depthWrite: false, fog: false });
    let made: { cloth: MeshStandardMaterial; geos: BufferGeometry[]; envelope: Mesh; ropes: Mesh; gate: Mesh; bag: Mesh; fire: Mesh } | null = null;
    const make = () => {
        const b = basket(), e = envelope(), cone = new ConeGeometry(0.17, 1.5, 9, 1, true).translate(0, 0.75, 0), cloth = clothMaterial();
        const env = new Mesh(e, cloth), hold = new Mesh(b.basket, wood), ropes = new Mesh(b.ropes, wood), gate = new Mesh(b.gate, wood), bag = new Mesh(b.bag, wood), fire = new Mesh(cone, fireMat);
        env.castShadow = hold.castShadow = true;
        fire.position.set(...FLAME);
        it.add(env, hold, ropes, gate, bag, fire);
        return { cloth, geos: [e, b.basket, b.ropes, b.gate, b.bag, cone], envelope: env, ropes, gate, bag, fire };
    };
    const signs = new TimeSigns(root, wood), rapier = useRapier();
    const off = onTick('pre', (dt, world) => balloonTick(rapier.rapier!, world, dt, me.position.x, me.position.y, me.position.z));
    let lookIn = 0;
    useTimedFrame('ballong', (_, dt) => {
        const near = byBalloon(me.position.x, me.position.z);
        if (root.visible !== near) root.visible = near;
        if (!near) return;
        if ((lookIn -= dt) <= 0) { lookIn = 1; signs.keep('field', SIGN.x, SIGN.z, SIGN.yaw, () => signText(serverNow())); }
        const f = balloonDrawn(), m = (made ??= make());
        frameMatrix(f, it.matrix);
        it.matrixWorldNeedsUpdate = true;
        // it fills from the ground up
        m.envelope.visible = f.fill > 0.02;
        const k = 0.25 + 0.75 * f.fill;
        if (m.envelope.visible) m.envelope.scale.set(k, f.fill, k);
        m.ropes.visible = f.fill > 0.9; m.bag.visible = f.fill < 0.5; m.gate.visible = !(f.standing && f.fill === 1);
        const flicker = f.fire * (0.86 + 0.14 * Math.sin(performance.now() * 0.031) * Math.sin(performance.now() * 0.047));
        flame.value = flicker; dark.value = light.night;
        m.fire.visible = f.fire > 0.02;
        if (m.fire.visible) m.fire.scale.set(0.8 + 0.2 * flicker, flicker, 0.8 + 0.2 * flicker);
    });
    ctx.onUnmounted(() => {
        off(); if (rapier.world) dropBalloon();
        signs.dispose();
        if (made) { for (const g of made.geos) g.dispose(); made.cloth.dispose(); }
        wood.dispose(); fireMat.dispose();
    });
    return () => <primitive object={root} />;
});
