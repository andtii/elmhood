// One surface for the towns and the open lake. The ground is drawn first.
// Keep writing depth for spray and swimmers, and draw both sides in one pass.
import { Color, DoubleSide, MeshStandardMaterial, Vector4 } from 'three';
import { SKYLINE_GLSL } from '@elmhood/town-kit';
import { silhouettes, reflecting } from './reflections.ts';
import { environment } from '../../sky/environment.ts';
import { windVector } from '../../sky/weather.ts';
import { amplitude, SWELLS, waveScale, WAVE_PERIOD } from './waves.ts';

let made: MeshStandardMaterial | null = null;
export const WATER_ORDER = 1;
export const WATER_RGB = '#2f5a73';

const wind = { x: 0, z: 0 };
// Only the downwind half of the spectrum contributes.
const active = SWELLS.length / 2;
const fronts = { value: Array.from({ length: active }, () => new Vector4()) };
export const lakeWeather = { value: new Vector4() };

export function tickWater() {
    const t = (environment.now / 1000) % WAVE_PERIOD;
    windVector(1, environment.windDirection, wind);
    const strength = waveScale(environment.wind, Infinity);
    lakeWeather.value.set(t, strength, environment.rain, environment.daylight);
    let n = 0;
    for (let i = 0; i < SWELLS.length; i++) {
        const w = SWELLS[i]!;
        const h = amplitude(w, wind) * strength;
        if (h > 1e-10) fronts.value[n++]!.set(w.kx, w.kz, w.phase - t * w.omega, h);
    }
    while (n < active) fronts.value[n++]!.set(0, 0, 0, 0);
}

/** Shared phase at the line between moving water and wet sand. */
export const LAP = 'float lapAt(vec2 p) { return sin(dot(p,vec2(2.4,1.6))-uLakeWeather.x*2.159845); }';
const shared = `
varying vec3 vWaterPos;
varying vec3 vLake;
uniform vec4 uLakeWeather;
uniform vec4 uFronts[${active}];
`;

export function waterMaterial(): MeshStandardMaterial {
    if (made) return made;
    const m = new MeshStandardMaterial({ color: new Color(WATER_RGB), roughness: 0.12, envMapIntensity: 1.1, transparent: true, side: DoubleSide });
    m.forceSinglePass = true;
    m.defines = { ...m.defines, NO_WEATHER: '' };
    m.name = 'water';
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uSilhouettes = silhouettes;
        sh.uniforms.uReflecting = reflecting;
        sh.uniforms.uLakeMirror = { value: 1 };
        sh.uniforms.uFronts = fronts;
        sh.uniforms.uLakeWeather = lakeWeather;
        sh.vertexShader = sh.vertexShader
            .replace('#include <common>', `#include <common>
                ${shared}
                attribute vec2 aLake;`)
            .replace('#include <beginnormal_vertex>', `
                vec3 objectNormal = vec3(0., 1., 0.);
                float lift = 0.;
                float dist = distance(cameraPosition.xz, position.xz);
                if (dist < 15.) {
                    for (int i=0; i<${active}; ++i) {
                        vec4 w = uFronts[i];
                        float phase = dot(position.xz, w.xy) + w.z;
                        lift += sin(phase) * w.w;
                    }
                    lift *= aLake.y * (1.-smoothstep(7.,15.,dist));
                }
                vLake = vec3(aLake, lift);
            `)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                transformed.y += lift;
                vWaterPos = transformed;`);
        sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\n' + shared + LAP + SKYLINE_GLSL + `
                uniform sampler2D uSilhouettes;
                uniform float uReflecting;
                uniform float uLakeMirror;
                float darkBand = 0.;
            `)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            {
                vec2 p = vWaterPos.xz;
                float t = uLakeWeather.x, strength = uLakeWeather.y;
                float d = length(vViewPosition);
                float closeWater = 1. - smoothstep(45., 125., d);
                float depth = vLake.x;
                if (closeWater > 0.) {
                    vec2 g = vec2(0.);
                    float gust = sin(dot(p,vec2(.17,.28)) - t*.294524) * sin(dot(p,vec2(.41,-.09))+t*.196350);
                    float streak = sin(dot(p, vec2(.52, .87)) + t * .392699 + gust * 1.7);
                    float chop = strength * (.42 + .58 * vLake.y);
                    g += vec2(.72,-.69) * cos(dot(p, vec2(1.62,-1.56)) + streak - t * 4.712389);
                    g += vec2(.21,.98) * cos(dot(p, vec2(.55,2.56)) - gust * 1.6 + t * 5.105088);
                    float fine = 1. - smoothstep(8., 35., d);
                    g += fine * vec2(cos(dot(p,vec2(8.7,3.8))-t*9.817477), cos(dot(p,vec2(-4.9,8.2))+t*9.621128));
                    g *= (.016 + .036 * chop) * (.84 + .21 * streak + .36 * gust) * chop;
                    if (uLakeWeather.z > 0. && d < 22.) {
                        vec2 cell = p * 3.;
                        float age = fract(t * 2. + fract(dot(floor(cell),vec2(.73,.39))));
                        vec2 r = fract(cell) - .5;
                        float ring = 1. - smoothstep(.01,.08,abs(length(r)-age*.46));
                        g += r * ring * (1.-age) * uLakeWeather.z * (1.-smoothstep(10.,22.,d));
                    }
                    // A long thin triangle in a town polygon can point its
                    // interpolated normal across a crest. Sample the slope
                    // at the actual point instead, from the same four fronts.
                    vec2 slope = vec2(0.);
                    for (int i=0; i<${active}; ++i) {
                        vec4 w = uFronts[i];
                        slope += w.xy * (cos(dot(p,w.xy)+w.z) * w.w);
                    }
                    g += slope * vLake.y * (1.-smoothstep(20.,85.,d));
                    normal = normalize(normal - faceDirection * closeWater * (viewMatrix * vec4(g.x,0.,g.y,0.)).xyz);
                    if (gl_FrontFacing && uLakeMirror > .5) {
                        vec3 ray = normalize(vWaterPos - cameraPosition);
                        vec3 reflected = reflect(ray, normalize(vec3(-g.x,1.,-g.y)));
                        if (reflected.y < .28) {
                            float tops = reflectedEdge(reflected.xz, cameraPosition.xz*.08);
                            darkBand = .68 * (1.-smoothstep(tops-.018,tops+.022,reflected.y));
                        }
                        if (uReflecting > .5) {
                            float az = atan(reflected.z,reflected.x)*.15915494;
                            vec3 strip = texture2D(uSilhouettes,vec2(az,.5)).rgb;
                            float shape = smoothstep(strip.x-.012,strip.x+.008,reflected.y)
                                * (1.-smoothstep(strip.y-.004,strip.y+.012,reflected.y));
                            darkBand = max(darkBand, shape * step(.05,strip.z) * (.98-.28*strip.z));
                        }
                        darkBand *= closeWater * (1.-.4*chop);
                    }
                    float grazing = 1. - abs(dot(normal,normalize(vViewPosition)));
                    float shallow = 1. - smoothstep(.05,1.9,depth);
                    float edge = 1. - smoothstep(.0,.13,depth + .035*lapAt(p));
                    vec3 peat = mix(vec3(.022,.068,.075), vec3(.20,.117,.043),shallow);
                    float crest = smoothstep(.62,.95,strength) * smoothstep(.10,.22,vLake.z + g.x*.12);
                    float lace = edge * smoothstep(-.1,.9,streak+gust*.45);
                    vec3 froth = mix(peat * (1.-.28*gust*chop),vec3(.7,.74,.66),min(.86,lace*.76+crest));
                    vec3 water = gl_FrontFacing ? froth : vec3(.09,.23,.22);
                    diffuseColor.rgb = mix(diffuseColor.rgb,water,closeWater);
                    diffuseColor.a = mix(1.,gl_FrontFacing ? mix(1.-.72*shallow,1.,max(grazing*grazing,darkBand)) : .48+.5*grazing, closeWater);
                    roughnessFactor = mix(roughnessFactor,.065+.12*chop,closeWater);
                }
            }`)
            .replace('#include <opaque_fragment>', `
                outgoingLight *= mix(vec3(1.),vec3(.12,.22,.17),darkBand);
                #include <opaque_fragment>`);
    };
    return made = m;
}
