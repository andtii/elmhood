// One opaque surface for town tiles and open water. The same four
// active wave fronts tilt the reflected sky and carry the boats.
import { BufferAttribute, Color, DoubleSide, MeshStandardMaterial, Vector4, type BufferGeometry } from 'three';
import { LITEST } from '../../device.ts';
import { farWater, plantLight } from '../../sky/materials.ts';
import { PEBBLES } from '../ground/stone.ts';
import type { Streams } from './streams.ts';
import { lakeRoom } from './surface.ts';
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
export function setLakeRoom(geometry: BufferGeometry, brook?: Streams) {
    // A one-component attribute supplies zero for y on lake-only meshes.
    const p = geometry.getAttribute('position'), step = brook ? 3 : 1, room = new Float32Array(p.count * step);
    const start = p.count - (brook?.phase.length ?? 0);
    for (let i = 0; i < start; i++) room[i * step] = lakeRoom(p.getY(i));
    if (brook) for (let i = start; i < p.count; i++) {
        room[i * step] = brook.across[i - start]!;
        room[i * step + 1] = brook.phase[i - start]!;
        room[i * step + 2] = brook.shade[i - start]!;
    }
    geometry.setAttribute('aRoom', new BufferAttribute(room, step));
}

const shared = `
varying vec3 vWaterPos;
varying float vRoom, vFlow, vAcross;
uniform vec4 uLakeWeather;
uniform vec4 uFronts[${active}];
`;

// Both pictures use the same flow phase and the same peat colours.
const current = /* glsl */`
float brookRun(float drift) {
    return cos(6.2831853 * (vFlow - .625 * uLakeWeather.x) + drift);
}
vec3 brookColour(float edge, float grit) {
    return mix(vec3(.032,.050,.036), mix(vec3(.096,.085,.064), vec3(.053,.051,.046), grit), edge);
}
`;

// On phones the narrow channel takes its light from the shared sky colours.
// Keep the lake path intact even where both share one draw.
const phoneBrook = /* glsl */`
if (vFlow > 0.) {
    float wave = sin(dot(vWaterPos.xz, vec2(4.9, 3.8)) + uLakeWeather.x * 2.159845);
    float chop = cos(dot(vWaterPos.xz, vec2(-3.3, 5.7)) - uLakeWeather.x * 2.945243 + wave);
    float run = brookRun(1.7 * wave + chop);
    float edge = smoothstep(.77,.97, abs(vAcross) + .032 * wave);
    vec3 bed = brookColour(edge, .17 + .13 * wave) * uBankLight;
    vec3 view = normalize(cameraPosition - vWaterPos);
    // farWater already includes the lake's low-angle reflection weight.
    float sky = clamp(1. - abs(view.y) + .043 * run + .038 * wave + .039 * chop, 0., 1.);
    vec3 reflection = uFarWater * sky * sky * (1.55 - .92 * vRoom) * (1. - edge);
    vec3 stream = bed * (1.22 + .10 * run) + reflection;
    #ifdef WORLD_SHADING
        // The outer few centimetres meet the snowy slope across a wet rim.
        float lip = smoothstep(.91, .995, abs(vAcross) + .022 * wave);
        stream = mix(stream, .82 * uBankLight, lip * uGround.x);
    #endif
    gl_FragColor = vec4(stream, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    return;
}
`;

export function waterMaterial(): MeshStandardMaterial {
    if (made) return made;
    const m = new MeshStandardMaterial({ color: new Color(WATER_RGB), roughness: 0.12, envMapIntensity: 1.1, side: DoubleSide });
    m.defines = { ...m.defines, NO_WEATHER: '' };
    m.name = 'water';
    m.onBeforeCompile = (sh) => {
        sh.uniforms.uFronts = fronts;
        sh.uniforms.uLakeWeather = lakeWeather;
        sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\n' + shared + 'attribute vec3 aRoom;')
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                // On a brook the spare swell weight carries tree cover.
                vRoom = aRoom.y > 0. ? aRoom.z : aRoom.x;
                vAcross = aRoom.x;
                vFlow = aRoom.y;
                vWaterPos = transformed;`);
        if (LITEST) {
            sh.uniforms.uFarWater = farWater;
            sh.uniforms.uBankLight = plantLight;
            sh.fragmentShader = sh.fragmentShader
                .replace('#include <common>', '#include <common>\nuniform vec3 uFarWater, uBankLight;')
                .replace('#include <normal_fragment_begin>', phoneBrook + '#include <normal_fragment_begin>');
        }
        sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\n' + shared + current + PEBBLES + 'float darkBand = 0., shelf = 0.;')
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
            {
                vec2 p = vWaterPos.xz;
                float t = uLakeWeather.x, strength = uLakeWeather.y;
                float d = length(vViewPosition);
                float closeWater = 1. - smoothstep(45., 125., d);
                vec2 g = vec2(0.);
                // Beyond the readable crests, broad wind patches break up the reflection.
                float gust = sin(p.x*.081 - t*.098175) * sin(p.y*.117 + p.x*.039 - t*.147262);
                // Short ripples turn across the travelling fronts in gusts.
                // Keep the shared swell phases unchanged for the hull.
                float crossWind = sin(dot(p,vec2(.73,-.41)) + t*.638136 + 2.*gust);
                vec2 fine = vec2(cos(dot(p,vec2(8.7,3.8))-t*9.817477+crossWind),
                                 cos(dot(p,vec2(-4.9,8.2))+t*9.621128-1.6*crossWind));
                if (vFlow > 0.) {
                    float run = brookRun(1.4*crossWind + .55*fine.x);
                    g = vec2(.024,-.032) * run + .024 * fine;
                } else {
                    for (int i=0; i<${active}; ++i) {
                        vec4 w = uFronts[i];
                        g += w.xy * (cos(dot(p,w.xy)+w.z) * w.w);
                    }
                    g *= vRoom * (1.-smoothstep(20.,85.,d));
                    g += vec2(.021,-.032) * (crossWind * strength * vRoom * (1.-smoothstep(20.,50.,d)));
                    g += fine * ((.043 + .022 * gust) * strength * vRoom * (1.-smoothstep(8.,35.,d)));
                }
                if (uLakeWeather.z > 0. && d < 22.) {
                    vec2 cell = p * 3.;
                    float age = fract(t * 2. + fract(dot(floor(cell),vec2(.73,.39))));
                    vec2 r = fract(cell) - .5;
                    float ring = 1. - smoothstep(.01,.08,abs(length(r)-age*.46));
                    g += r * ring * (1.-age) * uLakeWeather.z * (1.-smoothstep(10.,22.,d));
                }
                normal = normalize(normal - faceDirection * closeWater * (viewMatrix * vec4(g.x,0.,g.y,0.)).xyz);
                float sky = dot(normal, normalize(vViewPosition));
                darkBand = closeWater * (1.-smoothstep(.035,.13,sky)) * (.55-.2*strength);
                vec3 ink = gl_FrontFacing ? vec3(.022,.068,.075) * (1.-.26*gust*strength*vRoom) : vec3(.09,.23,.22);
                if (vFlow > 0.) {
                    // Opaque peat water: reuse the fine ripple variation for the pale stony shelf.
                    shelf = smoothstep(.49,.94,abs(vAcross) + .088*fine.y + .068*crossWind);
                    float grit = pebbles(p + fine * .012);
                    diffuseColor.rgb = brookColour(shelf, grit);
                } else diffuseColor.rgb = mix(diffuseColor.rgb, ink, closeWater);
                roughnessFactor = vFlow > 0. ? .155 : mix(roughnessFactor,.065+(.12+.045*gust)*strength,closeWater);
            }
            `)
            .replace('#include <opaque_fragment>', `
                if (vFlow <= 0.) outgoingLight *= mix(vec3(1.),vec3(.12,.22,.17),darkBand);
                else {
                    // Tree cover masks bright sky in the reflection. The
                    // shallow shelf shows through along the quieter edges.
                    outgoingLight = totalDiffuse + totalSpecular * mix(vec3(.78,.83,.80),vec3(.38,.51,.43),vRoom) * (1.-.86*shelf);
                }
                #include <opaque_fragment>`);
    };
    return made = m;
}
