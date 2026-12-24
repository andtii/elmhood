// A bus shelter's panes (town-kit's parts/bus-shelter.ts; at the stops, and on the platforms): clear, with the sky in them, drops on them in rain, a green
// edge and the dots one sees them by. The rest of it: shelterFrame.ts.
import { DoubleSide, MeshStandardMaterial } from 'three';
import { SHELTER_PANE } from '@elmhood/town-kit';
import { SKY_IN_IT, SKY_TO, SKY_UNIFORMS, skyUniforms } from '../../vehicles/coat.ts';
import { DROPS } from '../../vehicles/wear.ts';

/** Two bands of dots across a pane, their middles so high (m), of so many rows, a dot every so far, of this radius (m). */
const BANDS = [0.95, 1.5], ROWS = 3, EVERY = 0.05, DOT = 0.013;

/** A pane's corners have where they are on it for a colour: how far along it and how far up (m), and how long it is. */
export const shelterGlass = new MeshStandardMaterial({ color: '#8fa9a6', transparent: true, opacity: 0.09, roughness: 0.1, side: DoubleSide, forceSinglePass: true, depthWrite: false, vertexColors: true });
shelterGlass.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, skyUniforms());
    s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${SKY_UNIFORMS}\n${SKY_TO}`)
        .replace('#include <color_fragment>', `vec3 onPane = vec3( vColor.xy, 0.0 );
            float rim = min( min( onPane.x, vColor.z - onPane.x ), min( onPane.y - ${SHELTER_PANE[0].toFixed(2)}, ${SHELTER_PANE[1].toFixed(2)} - onPane.y ) ), px = max( length( fwidth( onPane.xy ) ), 1e-4 );
            // (dots smaller than a pixel are a thin veil)
            float inBand = 0.0;
            ${BANDS.map((y) => `inBand = max( inBand, step( abs( onPane.y - ${y.toFixed(3)} ), ${((ROWS * EVERY) / 2).toFixed(4)} ) );`).join('\n            ')}
            vec2 dotAt = ( fract( vec2( onPane.x, onPane.y - ${(BANDS[0]! - (ROWS * EVERY) / 2).toFixed(4)} ) / ${EVERY.toFixed(3)} ) - 0.5 ) * ${EVERY.toFixed(3)};
            float dots = inBand * mix( smoothstep( ${DOT.toFixed(4)} + 0.5 * px, ${DOT.toFixed(4)} - 0.5 * px, length( dotAt ) ), ${((Math.PI * DOT * DOT) / EVERY ** 2).toFixed(3)}, smoothstep( 0.015, 0.04, px ) );
            float cut = smoothstep( 0.008 + px, 0.008, rim );
            diffuseColor.rgb = mix( mix( diffuseColor.rgb, vec3( 0.16, 0.34, 0.28 ), cut ), vec3( 0.82 ), dots );
            diffuseColor.a = max( mix( diffuseColor.a, 0.6, cut ), 0.75 * dots );`)
        .replace('#include <emissivemap_fragment>', `${DROPS('onPane')}
            ${SKY_IN_IT}
            vec3 gv = normalize( vViewPosition );
            float gf = 0.04 + 0.96 * pow( 1.0 - saturate( abs( dot( normal, gv ) ) ), 4.0 ), sheen = max( gf, 0.35 * bead ) * ( 1.0 - dots );
            totalEmissiveRadiance += skyIn( gv ) * uGlassLight * sheen;
            diffuseColor.a = mix( diffuseColor.a, 0.8, sheen );`);
};
shelterGlass.customProgramCacheKey = () => 'shelter-glass';
