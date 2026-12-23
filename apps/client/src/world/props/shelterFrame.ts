// What a bus shelter's frame, roof, bench and timetable are drawn with: as other things in the streets, but without snow under its roof, and with
// a lamp there in the dark. Its panes: shelterGlass.ts.
import { SHELTER_LAMP, UNDER_ROOF } from '@elmhood/town-kit';
import { bulb } from '../../sky/lamps.ts';
import { propMaterial } from '../nature/materials.ts';

/** Each shelter's floor at y = 0 in its own frame (an InstancedMesh). */
export const shelterMaterial = propMaterial(0.45);
const plain = shelterMaterial.onBeforeCompile, key = shelterMaterial.customProgramCacheKey();
shelterMaterial.onBeforeCompile = (s, r) => {
    plain.call(shelterMaterial, s, r);
    s.uniforms.uBulb = bulb;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vOver;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOver = vec2( position.y, abs( position.z ) );');
    s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vOver;\nuniform vec3 uBulb;')
        .replace('#include <color_fragment>', `#include <color_fragment>
            #ifdef WORLD_SHADING
            if ( vOver.x < ${UNDER_ROOF.toFixed(2)} ) wxSnow = 0.0;
            #endif`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            if ( vOver.x > ${(SHELTER_LAMP[0] - 0.002).toFixed(3)} && vOver.x < ${(SHELTER_LAMP[1] + 0.002).toFixed(3)} && vOver.y < 0.051 ) {
                #ifdef WORLD_SHADING
                totalEmissiveRadiance += uBulb * uLampMap.w;
                #endif
            }`);
};
shelterMaterial.customProgramCacheKey = () => `${key}:shelter`;
