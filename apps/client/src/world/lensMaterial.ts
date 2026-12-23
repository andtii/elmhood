// What a signal's lens (lens.ts) is drawn with.
import { MeshBasicMaterial } from 'three';
import { buildingUniforms } from '@elmhood/town-kit';

/** The lamp's colour as it is lit, or its glass's when it is out, is the material's own or its instance's. */
export function lensMaterial() {
    const m = new MeshBasicMaterial({ toneMapped: false });
    m.defines = { USE_UV: '' };
    m.onBeforeCompile = (s) => {
        s.uniforms.uDay = buildingUniforms.uGlassLight;
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDay;').replace('#include <color_fragment>', `#include <color_fragment>
            float far = length( vUv ), px = max( fwidth( far ), 1e-4 );
            if ( far > 1.0 ) discard;
            // lit is what is brighter than any glass
            float lit = step( 0.5, max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) ), near = smoothstep( 0.12, 0.04, px );
            float rings = 0.5 + 0.5 * cos( far * 44.0 ), glass = 1.0 - 0.35 * near * rings * smoothstep( 0.2, 0.4, far );
            vec3 on = diffuseColor.rgb * glass * mix( 1.0, 0.55, smoothstep( 0.35, 1.0, far ) ) + vec3( 0.5 ) * smoothstep( 0.5, 0.0, far ) * near;
            // (the sky in a lens that bulges, a little window up to the left)
            vec3 off = diffuseColor.rgb * ( 0.7 + 0.8 * glass ) + uDay * vec3( 0.22, 0.25, 0.28 ) * ( smoothstep( 0.3, 0.0, length( ( vUv - vec2( -0.3, 0.42 ) ) * vec2( 1.0, 1.9 ) ) ) + 0.3 * smoothstep( 0.8, 0.95, far ) * smoothstep( -0.2, 0.9, vUv.y ) );
            diffuseColor.rgb = mix( off, on, lit ) * mix( 1.0, 0.25, smoothstep( 0.93 - px, 0.93 + px, far ) );`);
    };
    m.customProgramCacheKey = () => 'lens';
    return m;
}
