// The houses as they are drawn for the few seconds a first visit may have to wait for the shader of building-material.ts: that
// one is long, and on Windows (Direct3D) takes seconds to compile. The same walls in their paint, with a dark pane where each
// window and a leaf where each door will be, the same windows lit at night; no cladding, casings or curtains. What waits for a shader draws
// with it (apps/client/src/world/shadersAhead.ts). Keep it short: it is only of use while it is quick to compile.
import { BackSide, MeshStandardMaterial, type Material } from 'three';
import { LIFE_GLSL } from './window-life.ts';
import { WINDOWS_GLSL } from './window-light.ts';

/** What a wall's vertices carry (MeshBuilder), handed on to the pixels: the same for both. */
export const FACADE_VERT_HEAD = /* glsl */ `
attribute vec4 facadeA;
attribute vec4 facadeB;
varying vec2 vFUV;
varying vec3 vFW;
flat varying vec2 vFC;
flat varying vec4 vFB;
`;
export const FACADE_VERT = 'vFUV = facadeA.xy;\nvFW = (modelMatrix * vec4(position, 1.0)).xyz;\nvFC = facadeA.zw;\nvFB = facadeB;';

const HEAD = /* glsl */ `
varying vec2 vFUV;
flat varying vec2 vFC;
flat varying vec4 vFB;
uniform float uNight;
uniform float uLitShare;
float fH1(float n) { return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
float fH2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
${WINDOWS_GLSL}
float fBox(float x, float lo, float hi, float w) { return clamp(min(x - lo, hi - x) / w + 0.5, 0.0, 1.0); }
${LIFE_GLSL.slice(LIFE_GLSL.indexOf('// The window of column n'), LIFE_GLSL.indexOf('// What one sees in it'))}`;

// (how many windows, how wide and how high, and which are left out: as building-material.ts reckons for each style)
const PLAIN = /* glsl */ `
#include <color_fragment>
float fGlass = 0.0, fRnd = vFB.w, fShare = uLitShare;
{
  float s = floor(vFB.x + 0.5), u = vFUV.x, v = vFUV.y, Lw = vFC.x, doorU = vFC.y, lvH = max(abs(vFB.y), 2.2), top = vFB.z, seed = vFB.w;
  if (s == 13.0) s = 1.0;
  if (s == 10.0) { diffuseColor.rgb = vec3(0.022, 0.026, 0.03); fGlass = 1.0; }
  else if (s > 0.5 && s < 8.5 && Lw >= 1.5 && doorU > -1.5) {
    vec2 fw = max(fwidth(vFUV), vec2(1e-4));
    float sp = s == 2.0 ? 2.7 : s == 3.0 ? 2.8 : s == 4.0 ? 6.0 : s == 5.0 ? 4.0 : s == 6.0 ? 3.2 : s > 6.5 ? 3.5 : 3.0;
    float ww = s == 1.0 ? 0.95 + 0.35 * fract(seed * 5.3) : s == 2.0 ? 1.15 + 0.35 * fract(seed * 5.3) : s == 3.0 ? 1.3 : s == 4.0 ? 3.2 : s == 5.0 ? 1.2 : s == 6.0 ? 2.5 : 0.65;
    float sill = s == 1.0 ? 0.95 : s == 4.0 ? top - 1.9 : s == 5.0 ? 1.9 : s > 6.5 ? 1.2 : 0.9;
    float high = s == 1.0 ? min(lvH - 0.55, 2.25) : s == 4.0 ? top - 1.0 : s == 5.0 ? max(3.5, top - 1.3) : s == 6.0 ? min(lvH - 0.6, 2.7) : s > 6.5 ? 1.75 : min(lvH - 0.45, 2.35);
    float prob = s == 1.0 ? 0.82 : s == 4.0 ? (top > 4.5 ? 0.55 : 0.0) : s == 5.0 || s == 6.0 ? 1.0 : s == 7.0 ? 0.3 : s == 8.0 ? 0.35 : 0.95;
    float n = max(1.0, floor(Lw / sp + 0.5)), bay = Lw / n, bi = floor(u / bay), bx = u - (bi + 0.5) * bay, lvl = floor(v / lvH), vy = v - lvl * lvH;
    float edgeSeed = fract(Lw * 0.731 + seed * 13.13), hw = min(ww * 0.5, bay * 0.5 - 0.35), mull = 0.0;
    fRnd = fNumber(bi, lvl, edgeSeed, seed);
    fShare = s < 2.5 ? uLitShare : s == 3.0 ? (v < lvH ? 0.35 : uLitShare) : s == 4.0 ? uLitShare * 0.2 : s == 5.0 ? 0.0 : s == 6.0 ? uLitShare * 0.3 : 0.04;
    if (s == 3.0 && lvl < 0.5) { fRnd = fH2(vec2(bi, 3.0) + seed); hw = bay * 0.5 - 0.3; sill = 0.4; high = min(lvH - 0.45, 3.0); }
    if (doorU >= 0.0 && floor(doorU / bay) == bi && lvl < 0.5) {
      float dw = s == 4.0 ? 1.9 : s == 7.0 ? 1.25 : s == 1.0 || s == 8.0 ? 0.5 : 0.9;
      vec3 leaf = s == 7.0 ? vec3(0.7) : s == 4.0 ? diffuseColor.rgb * 0.9 + 0.08 : vec3(0.05, 0.04, 0.035);
      diffuseColor.rgb = mix(diffuseColor.rgb, leaf, fBox(bx, -dw, dw, fw.x) * fBox(v, s == 1.0 ? 0.3 : 0.0, min(s == 4.0 ? 4.2 : 2.3, top - 0.25), fw.y));
    } else if (hw > 0.22 && v < top - 0.3 && lvl >= 0.0 && (s == 4.0 || s == 5.0 ? lvl < 0.5 : true)) {
      float r = fThere(bi, s == 1.0 ? 0.0 : lvl, edgeSeed);
      if (s == 1.0 && n < 2.5) r *= 0.6;
      if (s == 1.0) fSize(bi * 1.7 + edgeSeed * 9.1 + seed * 5.7, bay, hw, sill, high, mull);
      if (r < prob) fGlass = fBox(bx, -hw, hw, fw.x) * fBox(vy, sill, high, fw.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.035, 0.04), fGlass);
    }
  }
}
`;

// (on behind the same windows as building-material.ts has it: window-light.ts)
const LIT = /* glsl */ `
#include <emissivemap_fragment>
if (fGlass > 0.0 && uNight > 0.01 && fLitFrom(fRnd, vFB.w) < fShare)
  totalEmissiveRadiance += fGlass * uNight * (0.5 + 0.6 * fH1(fRnd * 91.9)) * vec3(1.0, 0.57, 0.24);
`;

let plain: MeshStandardMaterial | null = null;
/** The one for all of them. `lit`: how much of the night it is and how many windows are lit, as the long one has them. */
export function plainFacade(lit: { uNight: { value: number }; uLitShare: { value: number } }): Material {
    if (plain) return plain;
    plain = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, shadowSide: BackSide });
    plain.onBeforeCompile = (shader) => {
        shader.uniforms.uNight = lit.uNight; shader.uniforms.uLitShare = lit.uLitShare;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${FACADE_VERT_HEAD}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${FACADE_VERT}`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <color_fragment>', PLAIN)
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.2, fGlass);')
            .replace('#include <emissivemap_fragment>', LIT);
    };
    plain.customProgramCacheKey = () => 'elmhood-building-plain-2';
    return plain;
}

const plains = new WeakMap<Material, Material>();
/** Says what `m` is drawn with while its own shader isn't ready. (Not in its userData: a copy of a material writes that out as text.) */
export function drawnMeanwhile(m: Material, by: Material) { plains.set(m, by); }
/** That one, for a material that has any. */
export const meanwhile = (m: Material): Material | undefined => plains.get(m);
