// A thing in the streets with a part that shines when the street lamps do: the lamp under a shelter's roof, a clock's dials. No light source and no draw
// call of its own: the material of that one thing's InstancedMesh knows the part by where on the model it is.
import { propMaterial } from '../nature/materials.ts';
import { bulb } from '../../sky/lamps.ts';

/** `lit`: GLSL, how much a pixel shines (0..1) at `at`, its place on the model (m); `paint`: GLSL that may change its colour, or say that no snow lies on it (`wxSnow`). */
export function litProp(name: string, lit: string, paint = '') {
    const m = propMaterial(0.45), plain = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => {
        plain.call(m, s, r);
        s.uniforms.uBulb = bulb;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nuniform vec3 uBulb;')
            .replace('#include <color_fragment>', `#include <color_fragment>
            #ifdef WORLD_SHADING
            { vec3 at = vAt; ${paint} }
            #endif`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            #ifdef WORLD_SHADING
            if ( uLampMap.w > 0.0 ) { vec3 at = vAt; totalEmissiveRadiance += diffuseColor.rgb * uBulb * uLampMap.w * ( ${lit} ); }
            #endif`);
    };
    m.customProgramCacheKey = () => `${key}:${name}`;
    return m;
}
