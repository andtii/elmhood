// One surface for the towns and the open lake. The ground is drawn first.
// Keep writing depth for spray and swimmers, and draw both sides in one pass.
import { Color, DoubleSide, MeshStandardMaterial, Vector4 } from 'three';
import { environment } from '../../sky/environment.ts';
import { windVector } from '../../sky/weather.ts';
import { amplitude, SWELLS, waveScale, WAVE_PERIOD } from './waves.ts';

let made: MeshStandardMaterial | null = null;
export const WATER_ORDER = 1;
export const WATER_RGB = '#2f5a73';

const wind = { x: 0, z: 0 };
const fronts = { value: SWELLS.map(() => new Vector4()) };
export const lakeWeather = { value: new Vector4() };

export function tickWater() {
    const t = (environment.now / 1000) % WAVE_PERIOD;
    windVector(1, environment.windDirection, wind);
    const strength = waveScale(environment.wind, Infinity);
    lakeWeather.value.set(t, strength, environment.rain, environment.daylight);
    for (let i = 0; i < SWELLS.length; i++) {
        const w = SWELLS[i]!;
        fronts.value[i]!.set(w.kx, w.kz, w.phase - t * w.omega, amplitude(w, wind) * strength);
    }
}

/** Shared phase at the line between moving water and wet sand. */
export const LAP = 'float lapAt(vec2 p) { return sin(dot(p,vec2(2.4,1.6))-uLakeWeather.x*2.159845); }';
const shared = `
varying vec3 vWaterPos;
varying vec2 vLake;
uniform vec4 uLakeWeather;
`;

export function waterMaterial(): MeshStandardMaterial {
    if (made) return made;
    const m = new MeshStandardMaterial({ color: new Color(WATER_RGB), roughness: 0.12, envMapIntensity: 1.1, transparent: true, side: DoubleSide });
    m.forceSinglePass = true;
    m.defines = { ...m.defines, NO_WEATHER: '' };
    m.name = 'water';
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uFronts = fronts;
        sh.uniforms.uLakeWeather = lakeWeather;
        sh.vertexShader = sh.vertexShader
            .replace('#include <common>', `#include <common>
                ${shared}
                attribute vec2 aLake;
                uniform vec4 uFronts[${SWELLS.length}];`)
            .replace('#include <beginnormal_vertex>', `
                vec3 objectNormal = vec3(0., 1., 0.);
                float lift = 0.;
                float dist = distance(cameraPosition.xz, position.xz);
                if (dist < 85.) {
                    for (int i=0; i<${SWELLS.length}; ++i) {
                        vec4 w = uFronts[i];
                        float phase = dot(position.xz, w.xy) + w.z;
                        lift += sin(phase) * w.w;
                        objectNormal.xz -= w.xy * (cos(phase) * w.w);
                    }
                    objectNormal.xz *= aLake.y * (1.-smoothstep(20.,85.,dist));
                    lift *= aLake.y * (1.-smoothstep(14.,25.,dist));
                }
                vLake = aLake;
            `)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                transformed.y += lift;
                vWaterPos = transformed;`);
        sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\n' + shared + LAP)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            {
                vec2 p = vWaterPos.xz;
                float t = uLakeWeather.x, strength = uLakeWeather.y;
                float d = length(vViewPosition);
                float closeWater = 1. - smoothstep(45., 125., d);
                float depth = vLake.x;
                if (closeWater > 0.) {
                    vec2 g = vec2(0.);
                    float streak = sin(dot(p, vec2(.52, .87)) + t * .392699);
                    float chop = strength * (.42 + .58 * vLake.y);
                    g += vec2(.72,-.69) * cos(dot(p, vec2(1.62,-1.56)) - t * 4.712389);
                    g += vec2(.21,.98) * cos(dot(p, vec2(.55,2.56)) + t * 5.105088);
                    float fine = 1. - smoothstep(8., 35., d);
                    g += fine * vec2(cos(dot(p,vec2(8.7,3.8))-t*9.817477), cos(dot(p,vec2(-4.9,8.2))+t*9.621128));
                    g *= (.016 + .036 * chop) * (.8 + .2 * streak) * chop;
                    if (uLakeWeather.z > 0. && d < 22.) {
                        vec2 cell = p * 3.;
                        float age = fract(t * 2. + fract(dot(floor(cell),vec2(.73,.39))));
                        vec2 r = fract(cell) - .5;
                        float ring = 1. - smoothstep(.01,.08,abs(length(r)-age*.46));
                        g += r * ring * (1.-age) * uLakeWeather.z * (1.-smoothstep(10.,22.,d));
                    }
                    normal = normalize(normal - faceDirection * closeWater * (viewMatrix * vec4(g.x,0.,g.y,0.)).xyz);
                    float grazing = 1. - abs(dot(normal,normalize(vViewPosition)));
                    float shallow = 1. - smoothstep(.05,1.9,depth);
                    float edge = 1. - smoothstep(.0,.13,depth + .035*lapAt(p));
                    vec3 peat = mix(vec3(.022,.068,.075), vec3(.20,.117,.043),shallow);
                    vec3 water = gl_FrontFacing ? mix(peat,vec3(.39,.36,.25),edge*.56) : vec3(.09,.23,.22);
                    diffuseColor.rgb = mix(diffuseColor.rgb,water,closeWater);
                    diffuseColor.a = mix(1.,gl_FrontFacing ? mix(1.-.72*shallow,1.,grazing*grazing) : .48+.5*grazing, closeWater);
                    roughnessFactor = mix(roughnessFactor,.065+.12*chop,closeWater);
                }
            }`);
    };
    return made = m;
}
