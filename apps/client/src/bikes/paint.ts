// A ridden bicycle's lacquer: the figures' small-model colours, lit as a real thing, with the sky in it as the cars' paint has
// (vehicles/coat.ts). Rubber and the saddle, which are nearly black, stay dull.
import { MeshStandardMaterial } from 'three';
import { COAT, COAT_ON, HOW_COATED, SKY_IN_IT, SKY_TO, SKY_UNIFORMS, skyUniforms } from '../vehicles/coat.ts';
import { buildingUniforms } from '@elmhood/town-kit';

export const bikePaint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.25 });
bikePaint.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, skyUniforms(), { uSkyZenith: buildingUniforms.uSkyZenith, uSkyHorizon: buildingUniforms.uSkyHorizon });
    s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `${COAT}#include <common>\n${SKY_UNIFORMS}\n${SKY_TO}\n${SKY_IN_IT}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat shiny = smoothstep( 0.03, 0.12, max( vColor.r, max( vColor.g, vColor.b ) ) );\nroughnessFactor = mix( 0.9, roughnessFactor, shiny );')
        .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        #ifdef COAT
        if ( shiny > 0.0 ) {
            vec3 gv = normalize( vViewPosition );
            float gf = 1.0 - saturate( dot( normal, gv ) ), coat;
            ${HOW_COATED}
            coated *= shiny;
            ${COAT_ON}
        }
        #endif`);
};
bikePaint.customProgramCacheKey = () => 'bike-paint';
