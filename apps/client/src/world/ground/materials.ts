// Shared ground materials. Both extend MeshStandardMaterial via onBeforeCompile so they keep
// three's lighting/shadows/fog, and add tiled detail at metre-scale UVs (sharp up close).
//
// Surface meshes (roads, kerbs, pavements, paths, rails, platforms) carry per-vertex:
//   color (tint), tuv (vec2, metres: world xz or along/across the road), surf (vec3):
//   x = surface type (0 asphalt, 1 slabs, 2 gravel, 3 plain, 4 paint, 5 granite, 6 grass, 7 setts, 8 sedum, 9 ballast; 5.3: a kerb's), y = roughness,
//   z = distance to the carriageway edge in metres (asphalt edge darkening; large = none).
import { lakeWeather, LAP } from '../water/material.ts';
import { PLOUGH_GLSL } from './plough.ts';
import { MeshStandardMaterial, Vector3, Vector4, type Texture } from 'three';
import { seasonLook } from '../../sky/materials.ts';
import { ballastTexture, detailTexture, macroTexture, snowTexture, BALLAST_PERIOD, DETAIL_PERIOD } from './textures.ts';

import { SALTED, type Cut } from './surf.ts';
export { SURF, type Cut } from './surf.ts';

const VERT_PARS = /* glsl */`
attribute vec2 tuv;
attribute vec3 surf;
varying vec2 vTuv;
varying vec3 vSurf;
varying vec2 vWxz;
`;
const VERT_MAIN = /* glsl */`
vTuv = tuv;
vSurf = surf;
vWxz = (modelMatrix * vec4(transformed, 1.0)).xz;
`;
const FRAG_PARS = /* glsl */`${PLOUGH_GLSL}
uniform sampler2D uBallast;
uniform sampler2D uDetail;
uniform sampler2D uMacro;
varying vec2 vTuv;
varying vec3 vSurf;
varying vec2 vWxz;
// small granite setts (smågatsten) in rows, each a little lighter or darker, earth and moss in the
// joints; far off, where a stone is smaller than a pixel, their mean
float setts(vec2 m, vec2 wide) {
    vec2 p = m / vec2(0.13, 0.11);
    p.y += 0.18 * sin(p.x * 0.37);
    float row = floor(p.y);
    p.x += fract(sin(row * 12.9898) * 43758.5453);
    vec2 id = floor(p), f = abs(fract(p) - 0.5);
    float px = max(wide.x, wide.y) / 0.11;
    float stone = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
    float edge = max(f.x * 1.04, f.y);
    float joint = smoothstep(0.36 - px * 0.5, 0.47 + px * 0.5, edge);
    float near = mix(0.42 + 0.2 * stone, 0.24, joint);
    return mix(near, 0.46, smoothstep(0.35, 1.1, px));
}
// a carpet of stonecrop: rust red and olive, with cushions of bright and yellowish green
float hash1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise1(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash1(i), hash1(i + vec2(1.0, 0.0)), f.x), mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 sedum(vec2 m, vec4 dt) {
    float big = noise1(m * 0.45) * 0.6 + noise1(m * 1.3) * 0.4, small = noise1(m * 3.1 + 7.0) * 0.6 + noise1(m * 7.3) * 0.4;
    vec3 c = mix(vec3(0.33, 0.115, 0.075), vec3(0.29, 0.15, 0.075), smoothstep(0.35, 0.65, big));
    c = mix(c, vec3(0.33, 0.27, 0.075), smoothstep(0.56, 0.78, small) * (0.35 + 0.55 * big));
    c = mix(c, vec3(0.1, 0.065, 0.045), smoothstep(0.42, 0.26, small) * 0.6);
    vec2 cell = floor(m / 0.9);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
        vec2 q = cell + vec2(float(i), float(j));
        float pick = hash1(q + 0.3);
        if (pick > 0.5) continue;
        float r = 0.1 + 0.36 * pow(hash1(q + 5.1), 2.5);
        vec2 o = (m - (q + 0.15 + 0.7 * vec2(hash1(q + 1.7), hash1(q + 3.9))) * 0.9) * vec2(1.0, 1.2);
        float d = length(o) + (noise1(m * 9.0) - 0.5) * 0.16;
        c = mix(c, pick < 0.27 ? vec3(0.33, 0.43, 0.08) : vec3(0.42, 0.36, 0.08), smoothstep(r, r - 0.06, d) * 0.92);
    }
    return c * (0.5 + dt.b);
}
`;
const FRAG_COLOUR = /* glsl */`
{
    vec4 dt = texture2D(uDetail, vTuv * ${(1 / DETAIL_PERIOD).toFixed(4)});
    vec4 mc = texture2D(uMacro, vWxz * 0.019);
    float t = vSurf.x;
    vec2 wide = fwidth(vTuv); // (how much ground a pixel covers: read here, for in a branch a derivative is undefined)
    if (t > 8.5) diffuseColor.rgb *= texture2D(uBallast, vTuv * ${(1 / BALLAST_PERIOD).toFixed(5)}).rgb * (1.55 + 0.9 * dt.b) * (0.86 + 0.28 * mc.r); // (the gravel's grain, for where its stones are too small to see)
    else if (t > 7.5) diffuseColor.rgb = sedum(vTuv, dt);
    else {
    float lum = t < 0.5 ? dt.r : t < 1.5 ? dt.g : t < 2.5 ? dt.b : t < 3.5 ? 0.5 : t < 4.5 ? 0.44 + 0.12 * dt.r : t < 5.5 ? 0.36 + 0.28 * dt.r : t < 6.5 ? dt.a : setts(vTuv, wide) + 0.1 * (dt.r - 0.5);
    float tone = 0.88 + 0.24 * mc.r;
    if (t < 0.5) {
        // a darker band of grime along the kerb (what has been mended is laid on it: mends.ts)
        tone *= 0.84 + 0.32 * texture2D(uMacro, vWxz * 0.0045 + vec2(0.13, 0.57)).b; // one stretch older than the next
        tone *= mix(1.04, 0.97, smoothstep(0.3, 0.7, texture2D(uMacro, vWxz * 0.11).b));
        tone *= mix(0.8, 1.0, clamp(vSurf.z / 0.7, 0.0, 1.0));
        // where the wheels go it is worn smooth and pale, between them a little darker of what drips
        float lane = abs(mod(vSurf.z, 3.25) - 1.65);
        tone *= 1.0 + (0.1 * (1.0 - smoothstep(0.15, 0.55, abs(lane - 0.76))) - 0.07 * (1.0 - smoothstep(0.1, 0.5, lane))) * step(vSurf.z, 7.0);
    } else if (t > 3.5 && t < 4.5) {
        tone = mix(0.8, 1.02, smoothstep(0.25, 0.6, texture2D(uMacro, vWxz * 0.09).b)); // worn paint
    } else if (t > 5.1 && t < 5.5) {
        // a kerb of stones a metre long: each a little lighter or darker, a joint between them that is gone before it is too thin to be drawn steadily
        float w = max(wide.x, 1e-4), at = abs(fract(vTuv.x + 0.5) - 0.5);
        tone *= 1.0 + 0.17 * (fract(sin(floor(vTuv.x) * 12.9898) * 43758.5453) - 0.5) * (1.0 - smoothstep(0.15, 0.45, w));
        tone *= 1.0 - 0.55 * clamp((0.009 - at) / w + 0.5, 0.0, 1.0) * (1.0 - smoothstep(0.02, 0.07, w));
    } else if (t > 6.5) {
        diffuseColor.rgb *= mix(vec3(0.95, 0.91, 0.84), vec3(1.03), smoothstep(0.3, 0.65, texture2D(uMacro, vWxz * 0.14).b)); // earth between the stones
    }
    diffuseColor.rgb *= lum * 2.0 * tone;
    }
    #ifdef WORLD_SHADING
    // the streets are ploughed and driven: snow along the kerb, the wheels' tracks clear, slush between them and a
    // thin ridge where two lanes meet, by the distance from the carriageway's edge (vSurf.z) lane by lane (3.25 m);
    // open asphalt (a square, a car park, a surface with no edge) driven over everywhere: snow in patches
    // (plough.ts says the same in numbers, tested); paths are trodden, those of the homes and their drives cleared (said)
    // (the large roads are salted: bare, and wet with it while snow lies round them)
    float lies = said(vSurf.z), salt = t < 0.5 ? clamp(t * ${(1 / SALTED).toFixed(4)}, 0.0, 1.0) : 0.0;
    wxBrine = salt * min(1.0, 2.0 * uGround.x);
    wxSnow = lies >= 0.0 ? lies : t < 0.5 ? mix(ploughed(vSurf.z), salted(vSurf.z), salt) : t < 1.5 ? 0.78 : t > 3.5 && t < 4.5 ? 0.4 : t > 4.5 && t < 5.5 ? 0.7 : 1.0;
    wxPuddle = t < 2.5 ? 1.0 : 0.0;
    wxFilm = t > 1.5 && t < 2.5 ? 0.1 : 1.0; // (gravel drinks the water: dark and dull between its puddles)
    #endif
}
`;

function patchSurface(m: MeshStandardMaterial) {
    m.defines = { ...m.defines, SNOW_DRIFTS: '' };   // (as the lawns beside it have, or one sees the edge)
    m.onBeforeCompile = (s) => {
        s.uniforms.uDetail = { value: detailTexture() };
        s.uniforms.uMacro = { value: macroTexture() };
        s.uniforms.tDrifts = { value: snowTexture() };
        s.uniforms.uBallast = { value: ballastTexture() };
        s.vertexShader = s.vertexShader
            .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
            .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_COLOUR}`)
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vSurf.y;');
    };
    m.customProgramCacheKey = () => 'elmhood-ground-surface-15';
    return m;
}

/** Roads, kerbs, pavements, paths, rails, platforms: one shared material, one draw call per tile. */
export const surfaceMaterial = patchSurface(new MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
/** Road markings: same shading, pulled further towards the camera. */
export const markingMaterial = patchSurface(new MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }));

const BANK_VARYING = /* glsl */`
#ifdef BROOK_BANKS
varying vec2 vBank;
#endif
`;
/** How much redder than green (linear) the paint of a floor of fallen leaves is: none below the first, wholly from the second on. A wood's
 *  needles reach some 1.8, `GROUND.beech` is at 2.4, and no other paint on the terrain may come over the first (openGround.test.ts). */
export const LEAVES = [1.95, 2.25] as const;
/** The grain of the ground on what it is painted (diffuseColor), by its place (vWxz). The trails' banks are grown over with the same (mtb/dirt.ts). */
export const TERRAIN_FRAG = /* glsl */`
{
    vec3 c = diffuseColor.rgb;
    float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
    float green = smoothstep(0.3, 0.55, (mx - mn) / max(mx, 1e-4));
    float leaves = smoothstep(${LEAVES[0].toFixed(2)}, ${LEAVES[1].toFixed(2)}, c.r / max(c.g, 1e-4)); // (a beech wood's floor: fallen leaves, no grass)
    green *= 1.0 - leaves;
    vec4 d1 = texture2D(uDetail, vWxz * ${(1 / DETAIL_PERIOD).toFixed(4)});
    vec4 d2 = texture2D(uDetail, vWxz * 0.0613 + vec2(0.37, 0.71), 4.0); // (clumps and mottling: no blades four times as long)
    vec4 mc = texture2D(uMacro, vWxz * 0.013);
    float grass = d1.a * 0.65 + d2.a * 1.05 - 0.35; // (the clumps' mottling more than doubled: a lawn far off is not one even green)
    float hard = d1.r * 0.6 + d2.r * 0.4;
    diffuseColor.rgb *= mix(hard, grass, green) * 2.0 * (0.84 + 0.32 * mc.r);
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.5, 0.42, 0.42), vec3(1.6, 1.62, 1.5), smoothstep(0.3, 0.7, d1.b * 0.6 + d2.b * 0.4)), leaves);
    // the tips are yellower than what is down between the blades
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.86, 1.0, 0.94), vec3(1.14, 1.0, 0.86), smoothstep(0.3, 0.7, grass)), green);
    // patches of drier / lusher grass
    // in winter the grass is dull and straw-coloured, but where moss grows in it, down between the clumps, in soft patches: that stays green
    float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
    float moss = smoothstep(0.02, 0.15, 0.5 - d2.a + (mc.b - 0.5) * 0.45);
    diffuseColor.rgb = mix(diffuseColor.rgb, lum * mix(mix(vec3(1.05, 1.0, 0.62), vec3(1.2, 1.02, 0.6), mc.g), vec3(0.86, 1.05, 0.38), moss), green * uSeason.w * 0.75);
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.85, 0.95, 0.85), vec3(1.15, 1.05, 0.78), smoothstep(0.35, 0.7, mc.g)), green);
    #ifdef BROOK_BANKS
        // Reuse the ground grain. Only true lake shores need waves and silt.
        diffuseColor.rgb = diffuseColor.rgb * (1. - vBank.y) + vec3(1.,.82,.54) * vBank.x * (.85 + .3*d1.r);
    #endif
}
`;

// A lake's shore: sand and stones from the waterline to about 0.5 m above it (1..3 m of a bank), by the height over
// the lake's level, which the vertices carry with how near a lake they are (water/lake.ts setShore)
const SHORE_FRAG = /* glsl */`
if (vShore.y > 0.02) {
    float lakeLevel = vShore.x / vShore.y;
    float above = vWy - lakeLevel;
    float band = (1.0 - smoothstep(0.2, 0.45, above)) * smoothstep(0.2, 0.7, vShore.y);
    // pebbles: in each 0.3 m cell one round stone or none, of its own size and grey
    vec2 q = vWxz / 0.3, cell = floor(q), f = fract(q);
    float r1 = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    float r2 = fract(sin(dot(cell, vec2(39.3468, 11.135))) * 24634.6345);
    vec2 mid = vec2(0.3 + 0.4 * r1, 0.3 + 0.4 * r2);
    float size = 0.12 + 0.22 * r2;
    vec4 d = texture2D(uDetail, vWxz * 0.37);
    // (none quite round, light on the side the sky lights and dark in under the other)
    vec2 off = (f - mid) * vec2(0.8 + 0.7 * r2, 1.5 - 0.7 * r2) / size;
    off.x += (3.0 * r1 - 2.1) * off.y;
    float stone = step(0.55, r1) * (1.0 - smoothstep(0.75, 1.0, length(off) + 0.7 * (d.g - 0.5)));
    vec3 sand = vec3(0.25, 0.20, 0.12) * (0.85 + 0.3 * d.r);
    vec3 grey = vec3(0.15, 0.145, 0.135) * (0.7 + 0.8 * r2) * (1.0 + 0.4 * clamp(-off.x - off.y, -1.0, 1.0));
    // A dark wet margin on the sand, advancing between the stones. The
    // bank is about 15 cm above the lake where the bed gives way to it.
    float lap = lapAt(vWxz);
    float wet = 1. - smoothstep(.02, .22, above + lap * .055 * uLakeWeather.y + .05 * (d.r - .5));
    if (cameraPosition.y < lakeLevel && above < -0.15) {
        // Silt collects in patches between low ridges of sand.
        float silt = texture2D(uDetail, vWxz * 0.048).r;
        float ripple = sin(vWxz.x * 17.0 + vWxz.y * 6.0 + 8.0 * silt + d.r);
        float patchMask = smoothstep(0.38, 0.68, silt + 0.18 * (d.g - 0.5));
        float submerged = smoothstep(0.15, 0.9, -above);
        wet *= 1.0 - submerged;
        stone *= mix(1.0, patchMask * patchMask * 0.46, submerged);
        float nearBed = 1.0 - smoothstep(2.0, 7.0, distance(cameraPosition.xz, vWxz));
        float ridges = nearBed * smoothstep(0.43, 0.58, silt);
        sand *= 1.0 + submerged * (0.32 * nearBed + 0.065 * ridges * ripple - 0.16 * patchMask);
        sand *= 1.0 - 0.48 * smoothstep(1.0, 6.0, -above);
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(sand, grey, stone) * (1.-.38*wet), band);
}
`;

/** Max corridor segments per tile that cut holes into the terrain (trenches, underpasses). */
export const MAX_CUTS = 64;

const CUT_FRAG = /* glsl */`
for (int i = 0; i < ${MAX_CUTS}; i++) {
    if (i >= uCutN) break;
    vec4 s = uCut[i];
    vec2 ab = s.zw - s.xy, ap = vWxz - s.xy;
    vec3 w = uCutW[i];
    float t = dot(ap, ab) / max(dot(ab, ab), 1e-6);
    if (t > w.y && t < w.z && length(ap - ab * clamp(t, 0.0, 1.0)) < w.x) discard;
}
`;

/** Terrain: per-tile land-use canvas (`map`) times shared tiled grass / hard-ground detail.
 *  `cuts`: corridors (segment + half width) where the terrain is not drawn (trenches). Give them only
 *  to the triangles they reach (cutLast in shape.ts): a shader that may leave a pixel out costs an
 *  iPad's graphics card what is hidden behind it too. */
export function terrainMaterial(map: Texture, cuts: Cut[] = [], shore = false): MeshStandardMaterial {
    // Pushed back by its slope as it is seen: a hill's far side exactly edge-on has no depth to speak of, and won over walls standing before it
    // (single pixels of grass in the walls of a room, 25 m off). What lies on it is pulled the other way (surfaceMaterial).
    // Not where there is a lake: its water isn't, and the shore moved metres far off.
    const m = new MeshStandardMaterial({ map, roughness: 1, polygonOffset: !shore, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), cut = cuts.length > 0;
    m.defines = { ...m.defines, SNOW_DRIFTS: '' };
    const segs = Array.from({ length: MAX_CUTS }, (_, i) => {
        const c = cuts[i];
        return c ? new Vector4(c.a[0], c.a[1], c.b[0], c.b[1]) : new Vector4();
    });
    // its half width, and how far along it goes, beyond 0 and 1 where its end is round (surf.ts, cutDist)
    const widths = Array.from({ length: MAX_CUTS }, (_, i) => new Vector3(cuts[i]?.hw ?? 0, cuts[i]?.square?.a ? 0 : -1e6, cuts[i]?.square?.b ? 1 : 1e6));
    m.onBeforeCompile = (s) => {
        s.uniforms.uDetail = { value: detailTexture() };
        s.uniforms.uMacro = { value: macroTexture() };
        s.uniforms.tDrifts = { value: snowTexture() };
        s.uniforms.uSeason = seasonLook;
        if (cut) {
            s.uniforms.uCut = { value: segs };
            s.uniforms.uCutW = { value: widths };
            s.uniforms.uCutN = { value: Math.min(cuts.length, MAX_CUTS) };
        }
        s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec2 vWxz;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWxz = (modelMatrix * vec4(transformed, 1.0)).xz;');
        if (shore) s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec2 aShore;\nvarying vec2 vShore;\nvarying float vWy;' + BANK_VARYING)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                vShore = aShore;
                vWy = (modelMatrix * vec4(transformed, 1.0)).y;
                #ifdef BROOK_BANKS
                    vBank = vec2(0.);
                    if (aShore.y < 0.) {
                        vBank = vec2(aShore.x, -aShore.y);
                        vShore = vec2(0.);
                    }
                #endif
            `);
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', `#include <common>\nuniform sampler2D uDetail;\nuniform sampler2D uMacro;\nuniform vec4 uSeason;\n${cut ? `uniform vec4 uCut[${MAX_CUTS}];\nuniform vec3 uCutW[${MAX_CUTS}];\nuniform int uCutN;\n` : ''}varying vec2 vWxz;`)
            .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${cut ? CUT_FRAG : ''}`)
            .replace('#include <map_fragment>', `#include <map_fragment>\n${TERRAIN_FRAG}${shore ? SHORE_FRAG : ''}`);
        if (shore) s.uniforms.uLakeWeather = lakeWeather;
        if (shore) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uLakeWeather;\nvarying vec2 vShore;\nvarying float vWy;\n' + BANK_VARYING + LAP);
    };
    m.customProgramCacheKey = () => `elmhood-ground-terrain-9${cut ? '-cut' : ''}${shore ? '-shore' : ''}`;
    return m;
}
