// The one material every Kuller figure shares: soft two-tone cartoon shading without outlines.
// It is lit by the scene's own sun (direction, colour and shadows), so figures stand in the same
// light as the town: the sunlit side is the palette colour, the side away from the sun and
// everything in shadow is the same colour a step darker. Colours live in the vertices.
import { DataTexture, LinearFilter, MathUtils, MeshDepthMaterial, MeshToonMaterial, NearestFilter, RedFormat, UnsignedByteType } from 'three';
import { figureLight } from '../sky/materials.ts';

/** Brightness of the shade tone (side away from the sun, and cast shadows), 0..1 of the colour. */
export const SHADE = 0.68;
/** What the sun adds on the lit side. Tuned for the scene's sun (sky/light.ts: 3.4 at noon, #fff1dc). */
const SUN_STEP = 0.27;

/** What the sun adds from the side turned away from it (0) to the one towards it (1). `soft`: not in one step at the middle but evenly over the turn. */
function gradient(soft: boolean) {
    const n = soft ? 32 : 2, step = Math.round(SUN_STEP * 255), filter = soft ? LinearFilter : NearestFilter;
    const t = new DataTexture(Uint8Array.from({ length: n }, (_, i) => step * (soft ? MathUtils.smoothstep(i / (n - 1), 0.3, 0.85) : i)), n, 1, RedFormat, UnsignedByteType);
    t.minFilter = filter; t.magFilter = filter; t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
}

/** A figure's vertices hang on one bone each (figure.ts), so one matrix is read for them: three.js
 *  reads four, sixteen looks in a texture for every vertex. */
export const oneBone = (vertexShader: string) => vertexShader
    .replace('#include <skinbase_vertex>', '#ifdef USE_SKINNING\nmat4 boneMatX = getBoneMatrix( skinIndex.x );\n#endif')
    .replace('#include <skinnormal_vertex>', '#ifdef USE_SKINNING\nobjectNormal = ( bindMatrixInverse * ( boneMatX * ( bindMatrix * vec4( objectNormal, 0.0 ) ) ) ).xyz;\n#endif')
    .replace('#include <skinning_vertex>', '#ifdef USE_SKINNING\ntransformed = ( bindMatrixInverse * ( boneMatX * ( bindMatrix * vec4( transformed, 1.0 ) ) ) ).xyz;\n#endif');

/** Every figure's shadow. Never dispose it. */
export const figureDepthMaterial = new MeshDepthMaterial();
figureDepthMaterial.onBeforeCompile = (s) => { s.vertexShader = oneBone(s.vertexShader); };
figureDepthMaterial.customProgramCacheKey = () => 'kuller-depth';

/** How much of the lamps' light a figure takes (`lamp`). */
function makeMaterial(soft = false, lamp = 0.25) {
    // Palette colours should read as themselves, so the figures skip the scene's filmic tone
    // mapping (which is tuned for the photo-real town); fog still applies.
    const m = new MeshToonMaterial({ vertexColors: true, gradientMap: gradient(soft), toneMapped: false });
    m.onBeforeCompile = (s) => {
        s.uniforms.kullerShade = { value: SHADE };
        s.uniforms.uFigureLight = figureLight;
        s.vertexShader = oneBone(s.vertexShader);
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float kullerShade;\nuniform vec3 uFigureLight;')
            // a flat fill instead of the (dim) ambient light: the shade tone
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse = diffuseColor.rgb * kullerShade;\n'
                // in the town (it has fog; the wardrobe has none) it is as light as the hour is
                + '#ifdef USE_FOG\nreflectedLight.indirectDiffuse *= uFigureLight;\nreflectedLight.indirectDiffuse += diffuseColor.rgb * wxLampLight * ' + lamp.toFixed(2) + ';\n#endif');
    };
    m.customProgramCacheKey = () => (lamp === 0.25 ? 'kuller-toon-4' : `kuller-toon-4-${lamp}`);
    return m;
}

/** Shared by every figure (players, villagers, passengers). Never dispose it. */
export const figureMaterial = makeMaterial();
let lit: MeshToonMaterial | undefined;
/** The same under floodlights (court/football.ts): as bright in the evening as the grass they run on. Made the first time it is wanted. */
export const floodlitMaterial = () => (lit ??= makeMaterial(false, 0.6));
/** The same for animals of few triangles (pets/drawn.ts), on which the edge between the two tones is a zigzag: light goes over into shade, the colours are the same. */
export const softMaterial = makeMaterial(true);
