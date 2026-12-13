// The game's one water material: lit by the scene (the sun, the moon, the sky's light, so it darkens at
// night), the sky reflected by the image-based light, no snow or puddles on it, no discard and no
// reflection pass (AGENTS.md section 29). Small slow ripples: a few waves summed into the normal in the
// fragment shader, stronger with the wind, gone with distance so they never shimmer; no texture.
// Drawn after the ground and before the far layer's blocks.
import { Color, MeshStandardMaterial, Vector2 } from 'three';

let made: MeshStandardMaterial | null = null;

/** Draw order of water: after the ground it lies in (0), before what is seen through haze far off. */
export const WATER_ORDER = 1;

/** What the ripples go by: x seconds (wrapped), y their strength (0 calm .. 1 windy). */
const waves = { value: new Vector2(0, 0.3) };

/** Once a frame: the time (s) and the wind (m/s). */
export function tickWater(seconds: number, wind: number) {
    waves.value.set(seconds % 3600, Math.min(1, 0.15 + wind / 10));
}

/** The water's colour, for the far layers' water too (mid/far blocks), so they meet the near water. */
export const WATER_RGB = '#2f5a73';

export function waterMaterial(): MeshStandardMaterial {
    if (made) return made;
    const m = new MeshStandardMaterial({ color: new Color(WATER_RGB), roughness: 0.12, metalness: 0.0, envMapIntensity: 1.1 });
    m.defines = { ...(m.defines ?? {}), NO_WEATHER: '' };
    m.name = 'water';
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uWaves = waves;
        sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;')
            .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;\nuniform vec2 uWaves;')
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            {
                // three slow waves in different directions; their slopes tilt the normal (world space, then view)
                vec2 p = vWaterPos.xz; float t = uWaves.x;
                vec2 g = vec2(0.0);
                g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.9 + t * 1.1) * 0.9;
                g += vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 1.7 + t * 1.6) * 0.5;
                g += vec2(0.2, -0.98) * cos(dot(p, vec2(0.2, -0.98)) * 3.1 + t * 2.3) * 0.25;
                // none far off (sub-pixel waves would shimmer)
                float fade = 1.0 - smoothstep(40.0, 160.0, length(vWaterPos - cameraPosition));
                vec3 tilt = vec3(-g.x, 0.0, -g.y) * 0.06 * uWaves.y * fade;
                normal = normalize(normal + (viewMatrix * vec4(tilt, 0.0)).xyz);
            }`);
    };
    made = m;
    return m;
}
