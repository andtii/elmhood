// The game's one water material: lit by the scene (the sun, the moon, the sky's light, so it darkens at
// night), the sky reflected by the image-based light, no snow or puddles on it, no discard and no
// reflection pass (AGENTS.md section 29). Small ripples: six waves of three lengths summed into the normal in
// the fragment shader, stronger with the wind, gone with distance so they never shimmer; no texture.
// Drawn after the ground and before the far layer's blocks.
import { Color, MeshStandardMaterial, Vector2 } from 'three';

let made: MeshStandardMaterial | null = null;

/** Draw order of water: after the ground it lies in (0), before what is seen through haze far off. */
export const WATER_ORDER = 1;

/** What the ripples go by: x seconds (wrapped), y their strength (0 calm .. 1 windy). */
const waves = { value: new Vector2(0, 0.3) };

/** Once a frame: the time (s) and the wind (m/s). */
export function tickWater(seconds: number, wind: number) {
    waves.value.set(seconds % 3600, Math.min(1, 0.08 + wind / 12));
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
                // small waves of three lengths (0.6, 1.3, 2.8 m), two each in directions that never line up, at
                // the speed water waves of that length go; their slopes tilt the normal (world space, then view).
                // The short ones are gone by 25 m, the long ones by 120 (finer than a pixel they would shimmer)
                vec2 p = vWaterPos.xz; float t = uWaves.x, far = length(vWaterPos - cameraPosition);
                float fs = 1.0 - smoothstep(12.0, 25.0, far), fm = 1.0 - smoothstep(30.0, 60.0, far), fl = 1.0 - smoothstep(70.0, 120.0, far);
                vec2 g = vec2(0.0), d;
                d = vec2(0.932, 0.362);  g += d * cos(dot(p, d) * 10.47 + t * 10.1) * 0.55 * fs;
                d = vec2(-0.516, 0.857); g += d * cos(dot(p, d) * 9.31 + t * 9.6 + 1.7) * 0.45 * fs;
                d = vec2(0.276, 0.961);  g += d * cos(dot(p, d) * 4.83 + t * 6.9) * 0.6 * fm;
                d = vec2(-0.894, -0.448); g += d * cos(dot(p, d) * 5.37 + t * 7.3 + 4.1) * 0.5 * fm;
                d = vec2(0.719, -0.695); g += d * cos(dot(p, d) * 2.24 + t * 4.7) * 0.7 * fl;
                d = vec2(-0.208, -0.978); g += d * cos(dot(p, d) * 2.61 + t * 5.1 + 2.9) * 0.55 * fl;
                vec3 tilt = vec3(-g.x, 0.0, -g.y) * 0.028 * uWaves.y;
                normal = normalize(normal + (viewMatrix * vec4(tilt, 0.0)).xyz);
            }`);
    };
    made = m;
    return m;
}
