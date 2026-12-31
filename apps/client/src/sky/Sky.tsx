import { immersion } from '../swim/dive.ts';
// The sky over Älmhult at the hour it is (environment.ts): the dome (dome.ts), the sun's light by
// day and the moon's by night with soft shadows that follow the player, the image-based light
// baked from the dome, the fog. What each looks like for a sun height and a weather is in light.ts.
import { component } from 'sigx';
import { useThree, objectRef } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import {
    ACESFilmicToneMapping, Color, Fog, Group, PMREMGenerator, Scene, Vector3,
    type DirectionalLight, type HemisphereLight, type WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import { buildingUniforms } from '@elmhood/town-kit';
import { me } from '../state.ts';
import { LITE } from '../device.ts';
import { SHADOW_MAP, VIEW } from '../config.ts';
import { shadowsFrom } from '../world/asSeen.ts';
import { MAP_REACH } from '../world/nearShadows.ts';
import { environment, overrides, shownNow } from './environment.ts';
import { makeDome } from './dome.ts';
import { makeStars } from './stars.ts';
import { curtainOf, makeCurtain, shownHere, ShownShower } from './curtain.ts';
import { bowOf, makeRainbow } from './rainbow.ts';
import { BakedLook, cloudBottom, fogReach, inCellar, lightAt, litShare, smooth, veilOf, type LightIn } from './light.ts';
import { setBeams } from './headlights.ts';
import { ground, rainfall, shelter, shelterY, thickFog } from './worldShading.ts';
import { knownHalls } from '../hall/Halls.tsx';
import { dryRoom } from '../hall/geom.ts';
import { dryRide, inBox } from './dryRide.ts';
import { aloft, EyesInDark, doorHalos, updateLamps } from './lamps.ts';
import { tellHandWindows } from '../world/handWindows.ts';
import { farLight, farWater, figureLight, light, plantLight, seasonLook, WATER_SHOWS, windSway } from './materials.ts';
import { seasonOf } from './season.ts';
import { updateMist } from './mist.ts';
import { heightAt } from '../world/terrain.ts';
import { Passing } from './passing.ts';
import { moonAt, sunAt, type MoonPos, type SkyPos } from './sun.ts';

const SUN_DIST = 220;
const RAD = Math.PI / 180;
/** The light that casts shadows never comes in flatter than this (degrees). */
const LOWEST = 4;
/** The image-based light is baked at most this often (s). */
const BAKE_EVERY = 3;
/** Is the image-based light behind the sky, to be baked again? For checks (probe.ts). */
export const skyLight = { due: () => true };

/** A place in the sky as a direction (x east, y up, z south). */
function direction(p: SkyPos, out: Vector3, lowest = -90): Vector3 {
    const h = Math.max(p.elevation, lowest) * RAD, az = p.azimuth * RAD;
    return out.set(Math.cos(h) * Math.sin(az), Math.sin(h), -Math.cos(h) * Math.cos(az));
}

/** No snow or rain on the floor of the hall nearest the player. */
/** Sets where it is dry (the hall near by). Is the player in it, or in a bus or a train? */
function shelterHere(): boolean {
    const r = dryRoom(knownHalls, me.position.x, me.position.y, me.position.z);
    if (!r) { shelterY.set(0, 0, 0, 0); return !!dryRide(); }
    shelter.set(r.x, r.z, r.dx, r.dz);
    shelterY.set(r.y0, r.y1, r.hu, r.hv);
    return inBox(r, me.position.x, me.position.y, me.position.z) || !!dryRide();
}

export const Sky = component((ctx) => {
    const three = useThree();
    const gl = three.gl as unknown as WebGLRenderer;
    gl.toneMapping = ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.5;

    const dome = makeDome(), u = dome.uniforms, stars = makeStars(u);
    // (a rainbow, and a shower far off, are made the first time there is one)
    const bowAt = new Group();
    let bow: ReturnType<typeof makeRainbow> | null = null, curtain: ReturnType<typeof makeCurtain> | null = null;
    const shown = new ShownShower();
    // the image-based light comes from a dome of its own, sharing the uniforms
    const bakeDome = makeDome();
    bakeDome.mat.uniforms = { ...u, uZenith: { value: light.above }, uMoonK: { value: 0 }, uSunK: { value: 0 } };
    const envScene = new Scene();
    envScene.add(bakeDome.mesh);
    const pmrem = new PMREMGenerator(gl);
    let env: WebGLRenderTarget | null = null;
    const look = new BakedLook();
    let sway = 0, seasonDay = '', outside = 1, down = 0;
    /** `sky`: the version of the clouds' picture the image-based light was baked with (it comes from a worker) */
    let bakeIn = 0, frames = 0, sky = -1;

    const fog = new Fog('#c7d5df', 180, 900);
    three.scene.background = null;
    three.scene.fog = fog;

    const sunPos: SkyPos = { elevation: 0, azimuth: 0 }, moonPos: MoonPos = { elevation: 0, azimuth: 0, lit: 0 };
    const sunDir = new Vector3(), moonDir = new Vector3(), keyDir = new Vector3(), up = new Vector3(0, 1, 0);
    const eyes = new EyesInDark();
    const q: LightIn = { sun: 0, moon: 0, moonLit: 0, cloud: 0, fog: 0, rain: 0, snowfall: 0, snowCover: 0, dark: 0, before: 0 };
    const passing = new Passing();
    const WHITE = new Color(1, 1, 1);

    const key = objectRef<DirectionalLight>(), fill = objectRef<HemisphereLight>();

    const bake = () => {
        const was = env;
        sky = u.uNoise.value.version;
        env = pmrem.fromScene(envScene, 0, 0.1, 10);
        three.scene.environment = env.texture;
        was?.dispose();
    };

    const update = (dt: number) => {
        const e = environment, t = shownNow();
        sunAt(t, sunPos); moonAt(t, moonPos);
        direction(sunPos, sunDir); direction(moonPos, moonDir);
        q.sun = sunPos.elevation; q.moon = moonPos.elevation; q.moonLit = moonPos.lit;
        q.cloud = e.cloudCover; q.fog = e.fog; q.rain = e.rain; q.snowfall = e.snowfall; q.snowCover = e.snowCover;
        q.dark = eyes.step(dt, me.position.x, me.position.z);
        // they drift in from the south-west on the shared clock, the same clouds for everyone
        const s = (e.now / 1000) % 200_000;
        u.uDrift.value.set((s * 0.00045) % 5, (-s * 0.0003) % 5);   // (whole turns of every picture the dome takes: 0.4 of it is two)
        q.before = overrides.noClouds ? 0 : passing.step(dt, u.uNoise.value.image as unknown as { data: Uint8Array; width: number }, sunDir, u.uDrift.value, e.cloudCover, light.grey);
        const indoors = shelterHere();
        // (a floor well under the ground outside: no window reaches it)
        const cellar = indoors && immersion.depth <= 0 && (heightAt(me.position.x, me.position.z) ?? -Infinity) > me.position.y + 1.2;
        down = Math.max(0, Math.min(1, down + (cellar ? dt : -dt) * 2.5));
        const l = inCellar(lightAt(q, light), down);

        u.uZenith.value.copy(l.zenith); u.uHorizon.value.copy(l.horizon); u.uGlow.value.copy(l.glow); u.uFog.value.copy(l.fog);
        u.uGlowK.value = l.glowK; u.uGrey.value = l.grey;
        u.uFogK.value = smooth(e.fog, 0.05, 0.75);
        u.uCloud.value = overrides.noClouds ? 0 : e.cloudCover;
        const coming = shownHere(e.seen);
        if (coming || shown.s) {
            shown.step(dt, coming);
            const c = curtainOf(shown.s, e.windDirection, { fog: e.fog, night: l.night }), k = c.k * shown.k;
            if (k > 0.01 && !curtain) { curtain = makeCurtain(u); bowAt.add(curtain.mesh); }
            curtain?.set(c, k, shown.s?.snow ?? 0, l);
        }
        const seen = bowOf({ sun: q.sun, shower: e.shower, fog: e.fog, before: q.before }, l);
        if (seen > 0.01 && !bow) { bow = makeRainbow(u); bowAt.add(bow.mesh); }
        bow?.set(seen, sunDir);
        u.uSunDir.value.copy(sunDir); u.uSunK.value = smooth(q.sun, -1.5, 1) * (1 - l.grey);
        u.uMoonDir.value.copy(moonDir); u.uMoonK.value = smooth(q.moon, -1, 3) * (1 - l.grey) * (0.25 + 0.75 * l.night);
        u.uMoonRight.value.crossVectors(moonDir, up).normalize();
        u.uMoonUp.value.crossVectors(u.uMoonRight.value, moonDir);
        stars.set(t, l.stars, gl.domElement.height);
        // clouds take the sky's own light: white by day, red at sunset, barely there at night
        u.uCloudLit.value.copy(l.horizon).lerp(WHITE, 0.62 * smooth(q.sun, -2, 12));
        cloudBottom(l, u.uCloudDark.value);

        fog.color.copy(l.fog);
        // as far as the view on a clear day, as near as ever in fog, rain and snow (fogReach)
        const k = fogReach(q, VIEW);
        fog.near = l.fogNear * k; fog.far = l.fogFar * k;
        updateMist(dt, e, me.position.x, me.position.z, fog.far, heightAt);
        three.scene.environmentIntensity = l.envIntensity;
        farLight.value.lerpColors(l.horizon, l.above, 0.6).multiplyScalar(l.envIntensity);
        farWater.value.copy(l.horizon).multiplyScalar(WATER_SHOWS);
        plantLight.value.copy(l.plants); figureLight.value.copy(l.figures);
        buildingUniforms.uNight.value = l.night;
        buildingUniforms.uLitShare.value = litShare(e.hour);
        buildingUniforms.uGlassLight.value = (l.zenith.g + l.horizon.g) * 0.5 / 0.42;
        // the windows show the sky as it is now, with the glow round a low sun
        buildingUniforms.uSkyZenith.value.copy(l.zenith); buildingUniforms.uSkyHorizon.value.copy(l.horizon);
        buildingUniforms.uSunGlow.value.copy(l.glow).multiplyScalar(l.glowK); buildingUniforms.uSunAt.value.copy(sunDir); buildingUniforms.uSunClear.value = l.moonlight ? 0 : l.shadow;
        if (e.date !== seasonDay) {
            seasonDay = e.date;
            const n = seasonOf(e.date);
            seasonLook.value.set(n.leaves, n.autumn, n.fresh, n.dull);
        }
        sway = (sway + dt * (0.8 + e.wind * 0.07)) % 1000;
        windSway.value.set(sway, Math.min(0.5, 0.02 + e.wind * 0.028));
        ground.set(e.snowCover, Math.max(e.wetness, e.rain * 0.9), e.ice);
        rainfall.set((e.now / 1000) % 1000, e.rain, l.fade);
        // (none of it in a room, a bus or a train: the haze there is what one sees through the windows)
        outside = Math.max(0, Math.min(1, outside + (indoors ? -dt : dt) * 2));
        const veil = veilOf(e.fog, e.rain, e.snowfall, fog.far);
        thickFog.set(outside * veil.share, fog.near, fog.far, veil.per);
        setBeams(l.night);
        tellHandWindows();
        updateLamps(me.position.x, me.position.z, l.night, aloft(e), litShare(e.hour));
        if (fill.current) { fill.current.intensity = l.fillIntensity; fill.current.color.copy(l.fillUp); fill.current.groundColor.copy(l.fillDown); }

        // after the first frames, only when the clouds' picture has come or the sky has changed: it costs a few milliseconds
        bakeIn -= dt;
        const anew = !env || sky !== u.uNoise.value.version;
        if (anew || (bakeIn <= 0 && look.changed(q.sun, l))) { if (anew) look.changed(q.sun, l); bakeIn = BAKE_EVERY; bake(); }
    };
    update(0);
    skyLight.due = () => look.differs(q.sun, light);

    useTimedFrame('himmel', (_, dt) => {
        update(dt);
        const s = key.current;
        if (!s) return;
        s.color.copy(light.key); s.intensity = light.keyIntensity;
        s.shadow.intensity = immersion.depth > 0 ? 0.12 * light.shadow : light.shadow;
        // Reuse the scene's lights and distance fog. The next update restores both.
        if (immersion.depth > 0) {
            const pool = immersion.pool, depth = immersion.depth;
            const transmission = Math.exp(-depth * (pool ? 0.06 : 0.24));
            fog.color.set(pool ? '#56bedb' : '#697c49').multiplyScalar(transmission * (pool ? 1 : 0.26 + 0.74 * smooth(q.sun, -5, 10)));
            fog.near = pool ? 1.5 : 0.35;
            fog.far = pool ? 24 : 5 + 9 * transmission;
            // Recolour the existing dome only after the sky light was baked.
            u.uFog.value.copy(fog.color);
            u.uFogK.value = 1; thickFog.x = 0;
            s.intensity *= transmission;
            if (!pool) {
                s.color.r *= transmission;
                s.color.b *= 0.65;
                three.scene.environmentIntensity *= transmission;
                if (fill.current) fill.current.intensity *= 0.4 + 0.6 * transmission;
            }
        }
        // no shadows to see: no need to draw them (but draw once, so there is a map)
        // (on phones every other frame: drawing the town once more for them is a third of a frame)
        frames++;
        gl.shadowMap.autoUpdate = frames < 4 || light.shadow > 0.02 && (!LITE || frames % 2 === 0);
        direction(light.moonlight ? moonPos : sunPos, keyDir, LOWEST);
        // snap the shadow camera to texels so shadows don't shimmer while walking
        const snap = (2 * MAP_REACH) / 2048;
        const px = Math.round(me.position.x / snap) * snap, pz = Math.round(me.position.z / snap) * snap;
        s.position.set(px + keyDir.x * SUN_DIST, me.position.y + keyDir.y * SUN_DIST, pz + keyDir.z * SUN_DIST);
        s.target.position.set(px, me.position.y, pz);
        s.target.updateMatrixWorld();
        shadowsFrom(s.target.position, keyDir, light.shadow > 0.02);
    });

    // the graphics card was taken and given back: what was baked is gone
    gl.domElement.addEventListener('webglcontextrestored', bake);

    ctx.onUnmounted(() => { gl.domElement.removeEventListener('webglcontextrestored', bake); env?.dispose(); pmrem.dispose(); dome.dispose(); stars.dispose(); bakeDome.dispose(); bow?.dispose(); curtain?.dispose(); gl.shadowMap.autoUpdate = true; });

    return () => (
        <>
            <primitive object={dome.mesh} />
            <primitive object={stars.group} />
            <primitive object={doorHalos} />
            <primitive object={bowAt} />
            <hemisphereLight ref={fill} args={['#dfeaf3', '#5f6b4a', 0.15]} />
            <directionalLight
                ref={key}
                intensity={3.4}
                color="#fff1dc"
                castShadow
                shadow-mapSize-width={SHADOW_MAP}
                shadow-mapSize-height={SHADOW_MAP}
                shadow-camera-left={-MAP_REACH}
                shadow-camera-right={MAP_REACH}
                shadow-camera-top={MAP_REACH}
                shadow-camera-bottom={-MAP_REACH}
                shadow-camera-near={10}
                shadow-camera-far={500}
                shadow-bias={-0.0003}
                shadow-normalBias={0.04}
                shadow-radius={3}
            />
        </>
    );
});
