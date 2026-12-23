// What a sleeper looks like: concrete with its grain, no two of quite the same tone, brown of rust and brake dust by the rails. The grain is the
// asphalt's in the ground's detail texture. The long timbers at a switch have rails in other places, and so no rust said.
import { MeshStandardMaterial, type MeshStandardMaterialParameters } from 'three';
import { DETAIL_PERIOD, detailTexture } from '../ground/textures.ts';
import { GAUGE } from './rails.ts';

export function sleeperMaterial(o: MeshStandardMaterialParameters): MeshStandardMaterial {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o });
    m.onBeforeCompile = (s) => {
        s.uniforms.uDetail = { value: detailTexture() };
        // vSleeper: metres across the track from its middle and along it, a number of its own, and whether the rails lie where they do on most
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vSleeper;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vSleeper = vec4(position.x, position.z, 0.5, 0.0);
        #ifdef USE_INSTANCING
        {
            float len = length(instanceMatrix[0].xyz);
            vSleeper = vec4(position.x * len, position.z, fract(sin(dot(mod(instanceMatrix[3].xz, 100.0), vec2(12.9898, 78.233))) * 43758.5453), step(len, 1.05));
        }
        #endif`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDetail;\nvarying vec4 vSleeper;').replace('#include <color_fragment>', `#include <color_fragment>
        {
            float grain = texture2D(uDetail, vSleeper.xy * ${(1 / DETAIL_PERIOD).toFixed(4)} + vSleeper.z * vec2(7.3, 3.1)).r;
            diffuseColor.rgb *= (0.84 + 0.26 * vSleeper.z) * (0.45 + 1.1 * grain);
            float rust = vSleeper.w * (1.0 - smoothstep(0.06, 0.3, abs(abs(vSleeper.x) - ${(GAUGE / 2 + 0.036).toFixed(4)})));
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.58, 0.46), rust * (0.5 + 0.35 * vSleeper.z));
        }`);
    };
    m.customProgramCacheKey = () => 'sleeper';
    return m;
}
