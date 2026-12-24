// What a road sign gives back to whoever lights it: its plate sends the light the way it came, so in the beam of one's own flashlight, or of the
// lamps of the car one drives, it shines from far off. (Other cars' lamps it sends back to them: nobody else sees that.) Only the signs' own
// material, the level crossings' and the parked bicycles' ask for it, and only at night while a lamp of ours is lit.
import { type MeshLambertMaterial, type MeshStandardMaterial, type MeshToonMaterial, Vector3, Vector4 } from 'three';

/** Where the lamp is and, w, how strong (0: none), and the way it points. */
const from = new Vector4(), way = new Vector3(0, 0, -1);

export function reflexFrom(x: number, y: number, z: number, strong: number, wx = 0, wy = 0, wz = -1) { from.set(x, y, z, strong); way.set(wx, wy, wz); }
export const reflex = () => from.w;

/** Makes `m` send light back; `share`: GLSL, how much of it a pixel does (0..1), where not all of it is such a sheet. What `m` had of its own stays. */
export function reflective<T extends MeshStandardMaterial | MeshLambertMaterial | MeshToonMaterial>(m: T, share = '1.0'): T {
    const own = m.onBeforeCompile, key = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '';
    m.onBeforeCompile = (s, r) => {
        own.call(m, s, r);
        s.uniforms.uReflex = { value: from }; s.uniforms.uReflexWay = { value: way };
        const had = s.fragmentShader;
        s.fragmentShader = `uniform vec4 uReflex;\nuniform vec3 uReflexWay;\n${had.replace('#include <opaque_fragment>', /* glsl */`
            if ( uReflex.w > 0.0 ) {
                vec3 rxAway = cameraPosition - vViewPosition * mat3( viewMatrix ) - uReflex.xyz;
                float rxFar = length( rxAway ), rxMid = dot( rxAway, uReflexWay ) / max( rxFar, 0.001 );
                // (from the side it gives nothing back)
                float rxBeam = ( 0.3 * smoothstep( 0.8, 0.93, rxMid ) + 0.7 * smoothstep( 0.9, 0.985, rxMid ) ) * smoothstep( 90.0, 25.0, rxFar ) * smoothstep( 0.35, 0.75, dot( normal, normalize( vViewPosition ) ) );
                outgoingLight += diffuseColor.rgb * rxBeam * uReflex.w * ( ${share} );
            }
            #include <opaque_fragment>`)}`;
    };
    m.customProgramCacheKey = () => `${key}reflex${share}`;
    return m;
}
