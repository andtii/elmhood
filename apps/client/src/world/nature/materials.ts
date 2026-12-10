// Shared materials for vegetation and street furniture.
//
// Lambert is cheap, but under this scene's lighting (ACES, exposure 0.5, weak hemisphere light,
// image-based light only reaches PBR materials) its shaded side goes nearly black. Vegetation
// therefore gets a patched Lambert: a sky-coloured ambient term (stronger on upward normals),
// fake translucency when the sun is behind the leaves, and on double-sided leaf cards the
// normal is NOT flipped for back faces, so the crown keeps its smooth spherical shading.
import { Color, DoubleSide, MeshLambertMaterial, ShaderChunk, type Texture, type WebGLProgramParametersWithUniforms } from 'three';
import { plantLight, windSway } from '../../sky/materials.ts';

type Opts = { map?: Texture; alphaTest?: number; doubleSided?: boolean; ambient?: number; translucency?: number; color?: string; /** bends in the wind (a crown) */ sway?: boolean };

const AMBIENT_SKY = new Color('#b9cfe6');

export function vegetationMaterial(o: Opts = {}) {
    const m = new MeshLambertMaterial({
        color: o.color ?? '#ffffff',
        map: o.map ?? null,
        alphaTest: o.alphaTest ?? 0,
        side: o.doubleSided ? DoubleSide : undefined,
        vertexColors: true,
    });
    const ambient = o.ambient ?? 0.55, trans = o.translucency ?? 0;
    m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
        s.uniforms.uAmbient = { value: AMBIENT_SKY.clone().multiplyScalar(ambient) };
        s.uniforms.uPlantLight = plantLight;
        s.uniforms.uTrans = { value: trans };
        if (o.sway) {
            s.uniforms.uSway = windSway;
            s.vertexShader = s.vertexShader
                .replace('#include <common>', '#include <common>\nuniform vec2 uSway;')
                .replace('#include <begin_vertex>', `#include <begin_vertex>
                #ifdef USE_INSTANCING
                {
                    // each tree in its own time; the top bends most, and the leaves flutter
                    float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;
                    float bend = uSway.y * smoothstep(1.5, 14.0, position.y) * (0.6 + 0.4 * sin(uSway.x * 0.37 + ph));
                    transformed.x += bend * sin(uSway.x + ph);
                    transformed.z += bend * 0.7 * cos(uSway.x * 0.83 + ph * 1.7);
                    transformed += uSway.y * 0.12 * sin(uSway.x * 3.1 + position.yzx * 2.3 + ph);
                }
                #endif`);
        }
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 uAmbient;\nuniform vec3 uPlantLight;\nuniform float uTrans;')
            .replace('#include <normal_fragment_begin>', o.doubleSided
                ? ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;')
                : '#include <normal_fragment_begin>')
            .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
            {
                vec3 wn = inverseTransformDirection( normal, viewMatrix );
                reflectedLight.indirectDiffuse += diffuseColor.rgb * uAmbient * uPlantLight * ( 0.55 + 0.45 * wn.y );
                #if NUM_DIR_LIGHTS > 0
                    float back = max( dot( -normalize( vViewPosition ), directionalLights[ 0 ].direction ), 0.0 );
                    reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[ 0 ].color * uTrans * back * back * back * 0.3;
                #endif
            }`);
    };
    // distinct programs per option set
    m.customProgramCacheKey = () => `veg3:${ambient}:${trans}:${!!o.doubleSided}:${!!o.sway}`;
    return m;
}

/** Plain vertex-coloured material for man-made things (lamps, signs, benches, fences). */
export function propMaterial(ambient = 0.4) {
    return vegetationMaterial({ ambient });
}
