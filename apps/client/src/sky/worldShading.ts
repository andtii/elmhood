// What the sky does to every lit surface in the town, whatever material it has and whoever made
// it: the light of the street lamps, snow lying on what faces up, wet ground and puddles. Patches three's own shader chunks once, at start, so a tile's
// or another lane's material needs no changes (and no real light sources: they would cost every
// pixel of the town, on every phone). It applies only where there is fog, that is, in the town:
// not in the wardrobe's little scene, nor in anything drawn with `fog: false`.
//
// `wxLampLight` (vec3, the lamps' and the player's flashlight's light at this pixel) is there for materials that set their own
// light after lights_fragment_end (kuller/material.ts). A material can say how the weather takes to
// it, in its color_fragment: `wxSnow` (1: snow lies on it; 0: never), `wxPuddle` (1: puddles form), `wxFilm` (how much of a film of water stands
// between them: 1 on asphalt, less on what drinks it, which is darker and dull instead).
// `defines: { NO_WEATHER: '' }` keeps both off (animals).
import { ClampToEdgeWrapping, DataTexture, HalfFloatType, LinearFilter, RGBAFormat, ShaderChunk, ShaderLib, Vector3, Vector4 } from 'three';
import { LITE } from '../device.ts';
import { SNOW_FINE, SNOW_PERIOD, SNOW_TILT } from '../world/ground/pixels.ts';

/** How far off the snow's drifts are seen (m): nearer on a small screen. */
export const DRIFTS_END = LITE ? 60 : 112;

/** The lamp map (lamps.ts): texels on a side, and the metres it covers. */
export const LAMP_TEXELS = 256, LAMP_SPAN = 320;

/** r: light on the ground; g, b, a: lamp height, and metres east and south to it, times r. */
export const lampTexture = new DataTexture(new Uint16Array(LAMP_TEXELS * LAMP_TEXELS * 4), LAMP_TEXELS, LAMP_TEXELS, RGBAFormat, HalfFloatType);
lampTexture.minFilter = lampTexture.magFilter = LinearFilter;
lampTexture.wrapS = lampTexture.wrapT = ClampToEdgeWrapping;
lampTexture.needsUpdate = true;
/** x, z of the map's north-west corner; 1 / span; how bright the lamps are (0 by day). */
export const lampMap = new Vector4(0, 0, 1 / LAMP_SPAN, 0);
/** The player's own flashlight (flashlight/): where it is held and, w, whether it shines (0: it costs a comparison a
 *  pixel at night, nothing by day); and the way it points. One light of our own, without shadows. */
export const torch = new Vector4(), torchWay = new Vector3(0, 0, -1);
/** Lamp heights are kept relative to this (half floats). */
export const LAMP_Y0 = 100;

// every material gets a copy of its shader's uniforms: these copies are the one shared object
/** x: snow on the ground, y: how wet it is, z: frost and ice (0..1). */
export const ground = new Vector3();
/** What falls just now (sky/Sky.tsx): x: seconds (wrapped), y: how hard it rains (0..1); and z: how much colour the dark takes (light.ts' `fade`). */
export const rainfall = new Vector3();
/** A room, dry inside: its middle (x, z) and the direction of its first wall; its floor and ceiling, and
 *  half its sides along that wall and across it. */
export const shelter = new Vector4(), shelterY = new Vector4();
/** Mist lying low (mist.ts): how thick it is at the ground, the level it lies at (m), 1 / how deep it is, and how
 *  much haze (m) the thickest of it is worth. */
export const mist = new Vector4();
/** Thick fog (Sky.tsx): how much of it there is (0..1), where the scene's haze begins and ends (m), and 1 / how far one goes for
 *  it to take all but a third of the light. */
export const thickFog = new Vector4();
mist.clone = () => mist;
thickFog.clone = () => thickFog;
ground.clone = () => ground;
shelterY.clone = () => shelterY;
rainfall.clone = () => rainfall;
shelter.clone = () => shelter;
lampTexture.clone = () => lampTexture;
lampMap.clone = () => lampMap;
torch.clone = () => torch;
torchWay.clone = () => torchWay;

const uniforms = { tLamps: { value: lampTexture }, uLampMap: { value: lampMap }, uGround: { value: ground }, uShelter: { value: shelter }, uShelterY: { value: shelterY }, uRain: { value: rainfall }, uTorch: { value: torch }, uTorchWay: { value: torchWay } };
for (const lib of ['standard', 'physical', 'lambert', 'toon', 'phong'] as const) Object.assign(ShaderLib[lib].uniforms, uniforms);
for (const lib of ['standard', 'physical', 'lambert', 'toon', 'phong', 'basic', 'points'] as const) Object.assign(ShaderLib[lib].uniforms, { uMist: { value: mist }, uThickFog: { value: thickFog } });

// (a shader of its own that has the haze and not these uniforms has neither: they are 0 there)
ShaderChunk.fog_pars_vertex += /* glsl */`
#ifdef USE_FOG
    uniform vec4 uMist, uThickFog;
#endif
`;
ShaderChunk.fog_vertex += /* glsl */`
#ifdef USE_FOG
    if ( uThickFog.x > 0.0 ) {
        // fog takes as much of the light for every metre, from the first one: three's haze (a smoothstep) does nothing near by and then
        // closes at once. So here it is told the depth at which its own curve gives what the fog does (that curve backwards)
        float fogged = 1.0 - exp( - length( mvPosition.xyz ) * uThickFog.w );
        vFogDepth = mix( vFogDepth, mix( uThickFog.y, uThickFog.z, 0.5 - sin( asin( 1.0 - 2.0 * fogged ) / 3.0 ) ), uThickFog.x );
    }
    if ( uMist.x > 0.0 ) {
        // what lies between the eye and here of mist that thins out upwards: its mean between their two heights
        float mistEye = max( cameraPosition.y - uMist.y, 0.0 ) * uMist.z;
        float mistHere = max( cameraPosition.y + dot( mvPosition.xyz, viewMatrix[ 1 ].xyz ) - uMist.y, 0.0 ) * uMist.z;
        float mistRise = mistHere - mistEye;
        float mistMean = abs( mistRise ) < 0.02 ? exp( - 0.5 * ( mistEye + mistHere ) ) : ( exp( - mistEye ) - exp( - mistHere ) ) / mistRise;
        vFogDepth += uMist.w * ( 1.0 - exp( - uMist.x * length( mvPosition.xyz ) * mistMean ) );
    }
#endif
`;

ShaderChunk.fog_pars_fragment += /* glsl */`
#if defined( USE_FOG ) && ( defined( STANDARD ) || defined( LAMBERT ) || defined( TOON ) || defined( PHONG ) )
    #define WORLD_SHADING
    uniform sampler2D tLamps;
    uniform vec4 uLampMap, uShelter, uTorch;
    uniform vec3 uGround, uTorchWay;
    uniform vec4 uShelterY;
    uniform vec3 uRain;
    float wxSnow = 1.0, wxPuddle = 0.0, wxFilm = 1.0;
    vec3 wxLampLight = vec3( 0.0 );
    float wxBrine = 0.0;   // 1: a salted road, wet with what has melted
    #ifdef SNOW_DRIFTS
        uniform sampler2D tDrifts;
    #endif
    float wxGlitter = 0.0; // the snow's glitter, where the sun reaches it
    float wxLies = 0.0;    // how much of this pixel snow covers
    float wxPool = 0.0;    // how much of a puddle it is
    float wxShine = 0.0;   // how much of a mirror the wet makes of this pixel: 0 dry or steep .. 1 a puddle
#endif
`;

/** Writes a piece of three's shaders anew. A three that has it otherwise keeps its own (the test tells). */
export function rewrite(chunk: keyof typeof ShaderChunk, was: string | RegExp, now: string | ((m: string, ...g: string[]) => string)): boolean {
    const text = ShaderChunk[chunk], to = text.replace(was, now as string);
    ShaderChunk[chunk] = to;
    return to !== text;
}

/** The same picture for less, on every lit surface (each is true when three's text was found). */
export const cheaper = {
    /** The five looks at the shadow map lie on a circle, turned by a new angle at each pixel: turned all
     *  together, not each with a sine and a cosine of its own. None when there are no shadows to see. */
    shadowTurn: rewrite('shadowmap_pars_fragment', /float phi = interleavedGradientNoise\( gl_FragCoord\.xy \) \* PI2;(\s+shadow = \([\s\S]*?\) \* 0\.2;)/, (_, looks) => 'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;\n'
        + 'float turnC = cos( phi ), turnS = sin( phi );\nmat2 turn = mat2( turnC, turnS, - turnS, turnC );'
        + looks!.replace(/vogelDiskSample\( (\d), 5, phi \)/g, (_m, k) => {
            const r = Math.sqrt((+k + 0.5) / 5), a = +k * 2.399963229728653;
            return `( turn * vec2( ${(r * Math.cos(a)).toFixed(7)}, ${(r * Math.sin(a)).toFixed(7)} ) )`;
        })),
    noShadow: rewrite('shadowmap_pars_fragment', 'bool frustumTest = inFrustum && shadowCoord.z <= 1.0;', 'bool frustumTest = inFrustum && shadowCoord.z <= 1.0 && shadowIntensity > 0.0;'),
    /** What is quite matt reflects the very same blurred sky as it is lit by: read it once. */
    mattSky: rewrite('lights_fragment_maps', 'vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );',
        'vec3 iblRadiance;\nif ( material.roughness > 0.999 ) iblRadiance = iblIrradiance * RECIPROCAL_PI;\nelse iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );'),
};

ShaderChunk.tonemapping_fragment += /* glsl */`
#ifdef WORLD_SHADING
if ( uRain.z > 0.0 ) {
    // in the dusk the eye loses colour: what is dark goes towards a cool grey, what a lamp lights keeps its own
    float grey = dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, grey * vec3( 0.9, 0.98, 1.18 ), uRain.z * ( 1.0 - smoothstep( 0.02, 0.2, grey ) ) );
}
#endif
`;

ShaderChunk.lights_fragment_end += /* glsl */`
#ifdef WORLD_SHADING
if ( wxGlitter > 0.0 ) reflectedLight.directDiffuse *= 1.0 + 2.5 * wxGlitter;
if ( uLampMap.w > 0.001 ) {
    vec3 wp = cameraPosition - vViewPosition * mat3( viewMatrix );
    vec2 luv = ( wp.xz - uLampMap.xy ) * uLampMap.z;
    vec4 lm = texture2D( tLamps, luv );
    if ( lm.r > 0.003 ) {
        // towards the lamp that lights this spot most
        vec3 to = vec3( lm.b / lm.r, lm.g / lm.r + ${LAMP_Y0}.0 - wp.y, lm.a / lm.r );
        vec3 wn = inverseTransformDirection( normal, viewMatrix );
        float facing = 0.25 + 0.75 * max( dot( wn, normalize( to ) ), 0.0 );
        vec2 e = abs( luv - 0.5 );
        float k = lm.r * facing * smoothstep( -1.8, 1.0, to.y ) * smoothstep( 0.5, 0.42, max( e.x, e.y ) );
        wxLampLight = vec3( 2.6, 1.8, 0.95 ) * k * uLampMap.w;
        #ifdef STANDARD
        if ( wxShine > 0.01 ) {
            wxLampLight *= ( 1.0 - 0.5 * min( wxShine, 0.6 ) ) * ( 1.0 - 0.38 * wxPool );   // (what is a mirror is less lit; where no lamp reaches one sees as before)
            // the lamp in a wet street: a streak from its foot towards whoever looks, as the film of water is uneven;
            // it ends where a mirror would show the lamp itself, and it does not fade as the light on the ground does
            vec3 look = normalize( wp - cameraPosition );
            vec2 ahead = normalize( look.xz + 1e-5 );   // (straight down there is no way ahead)
            float across = to.x * ahead.y - to.z * ahead.x, rise = - look.y - normalize( to ).y, flat4 = 1.0 - clamp( - look.y, 0.0, 1.0 );
            float wide = across * across;
            float streak = ( exp( - wide * 2.5 ) + 0.4 * exp( - wide * 0.12 ) ) * exp( - rise * rise * ( rise > 0.0 ? 40.0 : 1.6 ) ) * smoothstep( -0.5, 3.5, dot( to.xz, ahead ) );
            // (water is a mirror when one looks along it, and hardly one looking down)
            flat4 *= flat4;
            reflectedLight.indirectSpecular += vec3( 3.4, 2.4, 1.25 ) * streak * wxShine * flat4 * flat4 * smoothstep( 0.003, 0.12, lm.r ) * smoothstep( 0.5, 0.42, max( e.x, e.y ) ) * uLampMap.w;
        }
        #endif
    }
    if ( uTorch.w > 0.0 ) {
        // the flashlight: a bright middle, a soft edge, weaker the farther off; or the headlamps of the car one drives, which reach farther and spread to the
        // sides, more than twice as wide as high. Every lit surface in view asks: so all is reckoned in squares, and most of them are done after two products
        vec3 away = wp - uTorch.xyz;
        float ahead = dot( away, uTorchWay ), far2 = dot( away, away ), drive = uTorch.w - 1.0;
        if ( ahead > 0.0 && far2 < 900.0 + 1400.0 * drive ) {
            float mid2 = ahead * ahead, rise = away.y - ahead * uTorchWay.y;
            mid2 += drive * 0.8 * max( far2 - mid2 - rise * rise, 0.0 );
            if ( mid2 > 0.74 * far2 ) {
                mid2 /= far2;
                float beam = ( 0.35 * smoothstep( 0.74, 0.9, mid2 ) + 0.65 * smoothstep( 0.884, 0.98, mid2 ) ) * smoothstep( 900.0 + 1400.0 * drive, 60.0 + 200.0 * drive, far2 ) / ( 1.0 + ( 0.012 - 0.0095 * drive ) * far2 );
                // (how a surface stands to the light; for headlamps, low over the road, by how upright it is)
                float up = dot( normal, viewMatrix[ 1 ].xyz );
                beam *= drive > 0.0 ? 0.75 - 0.5 * up * up : 0.2 + 0.8 * max( - dot( inverseTransformDirection( normal, viewMatrix ), away ) * inversesqrt( far2 ), 0.0 );
                wxLampLight += vec3( 3.6, 3.35, 2.7 ) * beam * uLampMap.w;
            }
        }
    }
    reflectedLight.indirectDiffuse += diffuseColor.rgb * wxLampLight;
}
#endif
`;

ShaderChunk.normal_fragment_maps += /* glsl */`
#if defined( WORLD_SHADING ) && ! defined( TOON ) && ! defined( NO_WEATHER )
if ( uGround.x > 0.01 || uGround.y > 0.01 || uGround.z > 0.01 ) {
    vec3 gp = cameraPosition - vViewPosition * mat3( viewMatrix );
    vec2 sh = gp.xz - uShelter.xy;
    bool dry = gp.y > uShelterY.x && gp.y < uShelterY.y && abs( dot( sh, uShelter.zw ) ) < uShelterY.z && abs( dot( sh, vec2( - uShelter.w, uShelter.z ) ) ) < uShelterY.w;
    if ( ! dry ) {
        float up = inverseTransformDirection( normal, viewMatrix ).y;
        // big soft patches, and smaller ones in them (only where something can lie in patches: the
        // sines are dear, and walls have none of it, nor has wet grass)
        vec2 q = gp.xz;
        float n = 0.5, f = 0.5, grain = 0.5;
        bool patches = up > 0.24 && ( uGround.x * wxSnow > 0.0 || uGround.z > 0.0 || wxPuddle > 0.0 );
        #ifdef FEWER_PATCHES
        // (on trial, meter/pairs.ts: a street's only where a puddle can stand, level and wet enough for pool)
        patches = up > 0.24 && ( uGround.x * wxSnow > 0.0 || uGround.z > 0.0 ) || wxPuddle > 0.0 && up > 0.985 && uGround.y > 0.35;
        #endif
        // (all is white: no patch can show, whatever the sines say)
        if ( uGround.x * wxSnow > 0.97 && up > 0.9 && uGround.z <= 0.0 && wxPuddle <= 0.0 ) patches = false;
        if ( patches ) {
            n = 0.5 + 0.25 * sin( q.x * 0.43 + 1.7 * sin( q.y * 0.31 ) ) + 0.25 * sin( q.y * 0.53 + 1.9 * sin( q.x * 0.37 ) );
            f = 0.5 + 0.5 * sin( q.x * 2.3 + 2.0 * sin( q.y * 1.9 ) ) * sin( q.y * 2.1 + 2.0 * sin( q.x * 1.7 ) );
            if ( uGround.z > 0.0 ) grain = 0.5 + 0.5 * sin( q.x * 9.1 + 2.0 * sin( q.y * 7.3 ) ) * sin( q.y * 8.7 + 2.0 * sin( q.x * 6.9 ) );
        }
        float lies = uGround.x * wxSnow;
        float snow = smoothstep( 0.0, 0.3, lies * 1.35 - ( 0.75 * n + 0.25 * f ) ) * smoothstep( 0.3, 0.75, up + 0.12 * ( f - 0.5 ) );
        wxLies = snow;
        float wet = max( uGround.y, 0.34 * wxBrine ) * ( 1.0 - snow );
        // frost: white on what faces up, thinner on the streets, where it is trodden and driven to ice
        // (yellower than snow: a clear winter sky's light is so blue that thin white would look like water)
        float frost = uGround.z * wxSnow * ( 1.0 - snow ) * smoothstep( 0.3, 0.8, up ) * ( 0.08 + 0.2 * n + 0.12 * f + 0.1 * grain ) * ( 1.0 - 0.7 * wxPuddle );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.97, 0.9, 0.68 ), frost );
        #ifdef STANDARD
            float lie = smoothstep( 0.6, 0.95, up );
            float pool = wxPuddle * smoothstep( 0.985, 0.998, up ) * smoothstep( 0.7, 0.745, 0.7 * n + 0.3 * f ) * smoothstep( 0.35, 0.8, wet );
            // (grass drinks it: shining as a street does, a lawn went grey)
            roughnessFactor = mix( roughnessFactor, min( roughnessFactor, 0.42 ), wet * lie * ( 0.2 + 0.8 * wxPuddle * wxFilm ) );
            roughnessFactor = mix( roughnessFactor, 0.06, pool );
            float close = smoothstep( 16.0, 6.0, length( vViewPosition ) ) * pool * uRain.y;
            if ( close > 0.01 ) {
                // drops in it: in each square of 0.4 m one ring at a time, widening until it is gone
                vec2 c = q * 2.5, cell = floor( c );
                float beat = uRain.x * 1.3 + fract( sin( dot( cell, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), age = fract( beat );
                vec2 at = fract( sin( ( cell + floor( beat ) * 0.37 ) * vec2( 41.3, 289.1 ) ) * 4375.85 ) * 0.4 - 0.2, out2 = fract( c ) - 0.5 - at;
                float far = length( out2 ), ring = sin( ( far - age * 0.3 ) * 60.0 ) * smoothstep( 0.07, 0.0, abs( far - age * 0.3 ) ) * ( 1.0 - age );
                vec2 tilt = out2 / max( far, 0.01 ) * ring * 0.7 * close;
                normal = normalize( normal + ( viewMatrix * vec4( tilt.x, 0.0, tilt.y, 0.0 ) ).xyz );
            }
            float icy = wxPuddle * uGround.z * lie * smoothstep( 0.45, 0.65, 0.6 * n + 0.4 * f );
            roughnessFactor = mix( roughnessFactor, 0.18, icy );
            roughnessFactor = mix( roughnessFactor, 0.85, snow );
            // a puddle shows the sky: water throws back a twenty-fifth of what comes straight down, and to the eye, used to a brighter
            // sky than a screen can show, a puddle at one's feet was a black stain. Here it is some five times that, and all of it far off; nearly nothing of its own colour
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.36 ), pool );
            // (less of a mirror at night: the road has its light from all round then, which a mirror has none of, and the sky is dark: a black hole)
            metalnessFactor = max( metalnessFactor, ( 0.86 - 0.42 * uLampMap.w ) * pool );
            // the film of water between the puddles is a mirror too when one looks along it: a wet road is pale far off, and dark at one's feet
            float along = 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );
            along *= along;
            float film = wxPuddle * wxFilm * lie * wet * min( 1.0, 1.7 * along * along ) * ( 0.75 + 0.25 * f ) * ( 1.0 - pool ) * ( 1.0 - 0.6 * uLampMap.w );
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.36 ), film );
            metalnessFactor = max( metalnessFactor, 0.86 * film );
            roughnessFactor -= 0.17 * film;
            wxPool = pool;
            wxShine = wxPuddle * lie * max( wet * wxFilm * ( 0.35 + 0.35 * f ), pool );
        #endif
        diffuseColor.rgb *= 1.0 - wet * ( 0.12 + ( 0.2 + 0.16 * ( 1.0 - wxFilm ) ) * clamp( up, 0.0, 1.0 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.94, 0.92, 0.89 ) * ( 0.94 + 0.06 * f ), snow );
        #ifdef SNOW_DRIFTS
        float off = length( vViewPosition ), drift = snow * smoothstep( 0.8, 0.97, up ) * smoothstep( ${DRIFTS_END}.0, ${DRIFTS_END / 4}.0, off );
        if ( drift > 0.02 ) {
            // what lies on the ground is no sheet: the wind has laid it in low drifts (ground/pixels.ts), bluer in their hollows
            vec4 laid = texture2D( tDrifts, q * ${(1 / SNOW_PERIOD).toFixed(6)} );
            vec2 tilt = laid.rg - 0.5;
            diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.84, 0.9, 0.97 ), drift * laid.b );
            if ( off < 22.0 ) {
                // near by small ripples across them, and a crystal here and there that throws the sun at whoever stands just there
                float near = smoothstep( 22.0, 5.0, off );
                vec4 fine = texture2D( tDrifts, q.yx * ${(SNOW_FINE / SNOW_PERIOD).toFixed(6)} );
                tilt += ( fine.gr - 0.5 ) * 0.22 * near;
                wxGlitter = drift * near * smoothstep( 0.45, 0.75, fine.a ) * step( 0.6, fract( fine.r * 41.0 + ( vViewPosition.x + vViewPosition.y ) * 3.0 / off ) );
            }
            tilt *= drift * ${(1 / SNOW_TILT).toFixed(4)};
            // (on level ground east and south are the view's own first and third column; as long as it was, near enough)
            normal = ( normal + tilt.x * viewMatrix[ 0 ].xyz + tilt.y * viewMatrix[ 2 ].xyz ) * ( 1.0 - 0.5 * dot( tilt, tilt ) );
        }
        #endif
    }
}
#endif
`;
