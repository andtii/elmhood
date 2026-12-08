// Physically based sky + matching image-based lighting, filmic tone mapping, soft sun shadows
// that follow the player.
import { component } from 'sigx';
import { useFrame, useThree, objectRef } from '@sigx/three';
import {
    ACESFilmicToneMapping, Fog, PMREMGenerator, Scene, Vector3,
    type DirectionalLight, type WebGLRenderer,
} from 'three';
import { Sky as SkyShader } from 'three/examples/jsm/objects/Sky.js';
import { me } from '../state.ts';
import { SHADOW_MAP } from '../config.ts';

// Late-spring afternoon: sun from the south-west, ~38 degrees up.
const ELEVATION = 38, AZIMUTH = 215; // degrees; azimuth from north, clockwise
const SUN_DIST = 220;

export const Sky = component((ctx) => {
    const three = useThree();
    const gl = three.gl as unknown as WebGLRenderer;
    gl.toneMapping = ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.5;

    // sun direction in world space (x east, z = -north)
    const phi = ((90 - ELEVATION) * Math.PI) / 180, az = (AZIMUTH * Math.PI) / 180;
    const sunDir = new Vector3(Math.sin(phi) * Math.sin(az), Math.cos(phi), -Math.sin(phi) * Math.cos(az));

    const sky = new SkyShader();
    sky.scale.setScalar(1000);
    const u = sky.material.uniforms;
    u.turbidity.value = 4;
    u.rayleigh.value = 1.4;
    u.mieCoefficient.value = 0.004;
    u.mieDirectionalG.value = 0.8;
    u.sunPosition.value.copy(sunDir);

    // image-based lighting from the same sky, so shading matches what you see
    const pmrem = new PMREMGenerator(gl);
    const envScene = new Scene();
    const envSky = new SkyShader();
    envSky.scale.setScalar(100);
    Object.assign(envSky.material.uniforms.sunPosition.value, sunDir);
    for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG'] as const)
        envSky.material.uniforms[k].value = u[k].value;
    envScene.add(envSky);
    const env = pmrem.fromScene(envScene, 0, 0.1, 200);
    three.scene.environment = env.texture;
    three.scene.environmentIntensity = 0.3;
    three.scene.background = null;
    three.scene.fog = new Fog('#c7d5df', 180, 900);

    const sun = objectRef<DirectionalLight>();
    useFrame(() => {
        sky.position.copy(three.camera.position);
        const s = sun.current;
        if (!s) return;
        // snap the shadow camera to texels so shadows don't shimmer while walking
        const snap = 140 / 2048;
        const px = Math.round(me.position.x / snap) * snap, pz = Math.round(me.position.z / snap) * snap;
        s.position.set(px + sunDir.x * SUN_DIST, me.position.y + sunDir.y * SUN_DIST, pz + sunDir.z * SUN_DIST);
        s.target.position.set(px, me.position.y, pz);
        s.target.updateMatrixWorld();
    });

    ctx.onUnmounted(() => { env.dispose(); pmrem.dispose(); sky.geometry.dispose(); sky.material.dispose(); envSky.geometry.dispose(); envSky.material.dispose(); });

    return () => (
        <>
            <primitive object={sky} />
            <hemisphereLight args={['#dfeaf3', '#5f6b4a', 0.15]} />
            <directionalLight
                ref={sun}
                intensity={3.4}
                color="#fff1dc"
                castShadow
                shadow-mapSize-width={SHADOW_MAP}
                shadow-mapSize-height={SHADOW_MAP}
                shadow-camera-left={-70}
                shadow-camera-right={70}
                shadow-camera-top={70}
                shadow-camera-bottom={-70}
                shadow-camera-near={10}
                shadow-camera-far={500}
                shadow-bias={-0.0003}
                shadow-normalBias={0.04}
                shadow-radius={3}
            />
        </>
    );
});
