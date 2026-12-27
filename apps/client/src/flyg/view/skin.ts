// What the models are made of, seen close: the ship's plates with their seams, rivets and wear, the cloth of the suit
// and the parachute, and what is painted on them. The pictures are painted here when the game opens (no files), and laid
// on from the three sides by where a point is on the part, so the models need no map of their own.
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, type IUniform, type MeshStandardMaterial, type Texture } from 'three';

const page = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true })!; };
/** Steady chance: the same picture every time. */
const chance = (seed: number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/** Two paintings, how high (h) and how light (t), made into one picture: red and green how it slopes, blue its tone,
 *  see-through how shiny. */
function picture(h: CanvasRenderingContext2D, t: CanvasRenderingContext2D, deep: number): Texture {
    const n = h.canvas.width, H = h.getImageData(0, 0, n, n).data, T = t.getImageData(0, 0, n, n).data, o = new Uint8Array(n * n * 4), at = (x: number, y: number) => H[(((y + n) % n) * n + ((x + n) % n)) * 4]!;
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
        o[i] = Math.max(0, Math.min(255, 127.5 + (at(x - 1, y) - at(x + 1, y)) * deep)); o[i + 1] = Math.max(0, Math.min(255, 127.5 + (at(x, y - 1) - at(x, y + 1)) * deep)); o[i + 2] = T[i]!; o[i + 3] = T[i + 1]!;
    }
    const q = new DataTexture(o, n, n, RGBAFormat); q.wrapS = q.wrapT = RepeatWrapping; q.magFilter = LinearFilter; q.minFilter = LinearMipmapLinearFilter; q.generateMipmaps = true; q.anisotropy = 4; q.needsUpdate = true; return q;
}
/** Plates cut smaller and smaller, each with its seam, its rivets, now and then a grille or a hatch, and rain's streaks. */
function plates(n: number): Texture {
    const h = page(n, n), t = page(n, n), r = chance(11), u = n / 1024; h.fillStyle = '#c8c8c8'; h.fillRect(0, 0, n, n); t.fillStyle = 'rgb(225,200,0)'; t.fillRect(0, 0, n, n);
    const plate = (x: number, y: number, w: number, d: number) => {
        const tone = 205 + r() * 46 | 0, shine = 165 + r() * 75 | 0, up = 192 + r() * 26 | 0; h.fillStyle = `rgb(${up},${up},${up})`; h.fillRect(x, y, w, d); t.fillStyle = `rgb(${tone},${shine},0)`; t.fillRect(x, y, w, d);
        for (let i = 0; i < w / (14 * u); i++) { const a = x + r() * w, l = d * (0.2 + 0.7 * r()), g = t.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(120,95,0,${0.16 * r()})`); g.addColorStop(1, 'rgba(120,95,0,0)'); t.fillStyle = g; t.fillRect(a, y, (2 + r() * 7) * u, l); }
        for (let i = 0; i < 5; i++) { t.strokeStyle = `rgba(250,250,0,${0.25 * r()})`; t.lineWidth = u; t.beginPath(); const a = x + r() * w, b = y + r() * d; t.moveTo(a, b); t.lineTo(a + (r() - 0.5) * 40 * u, b + (r() - 0.5) * 16 * u); t.stroke(); }
        h.strokeStyle = '#3c3c3c'; h.lineWidth = 4 * u; h.strokeRect(x, y, w, d); t.strokeStyle = 'rgba(70,60,0,0.85)'; t.lineWidth = 2.6 * u; t.strokeRect(x, y, w, d);
        for (let i = 13 * u; i < w - 8 * u; i += 21 * u) for (const b of [y + 9 * u, y + d - 9 * u]) { h.fillStyle = '#f4f4f4'; h.beginPath(); h.arc(x + i, b, 2.3 * u, 0, 7); h.fill(); t.fillStyle = 'rgba(120,110,0,0.5)'; t.beginPath(); t.arc(x + i, b, 2.6 * u, 0, 7); t.fill(); }
        const what = r(); if (w < 70 * u || d < 60 * u) return; const a = x + w * (0.2 + 0.3 * r()), b = y + d * 0.35, l = Math.min(64 * u, w * 0.35);
        if (what > 0.80) for (let i = 0; i < 5; i++) { h.fillStyle = '#202020'; h.fillRect(a, b + i * 7 * u, l, 3.6 * u); t.fillStyle = 'rgb(48,60,0)'; t.fillRect(a, b + i * 7 * u, l, 3.6 * u); }
        else if (what > 0.62) { h.strokeStyle = '#555'; h.lineWidth = 3 * u; h.beginPath(); h.roundRect(a, b, l, l * 0.6, 7 * u); h.stroke(); t.strokeStyle = 'rgba(80,80,0,0.8)'; t.lineWidth = 2 * u; t.beginPath(); t.roundRect(a, b, l, l * 0.6, 7 * u); t.stroke(); }
    };
    const cut = (x: number, y: number, w: number, d: number, k: number) => {
        if (k > 0 && (w > 150 * u || d > 95 * u) && (k > 4 || r() > 0.16)) { const s = 0.3 + 0.4 * r(); if (w > d * 1.3 || (w > d * 0.9 && r() > 0.5)) { cut(x, y, w * s, d, k - 1); cut(x + w * s, y, w * (1 - s), d, k - 1); } else { cut(x, y, w, d * s, k - 1); cut(x, y + d * s, w, d * (1 - s), k - 1); } } else plate(x, y, w, d);
    }; cut(0, 0, n, n, 9); return picture(h, t, 0.55);
}
/** Woven cloth: threads over and under each other, and a seam now and then. */
function cloth(n: number): Texture {
    const h = page(n, n), t = page(n, n), r = chance(5), s = 8; t.fillStyle = 'rgb(235,60,0)'; t.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += s) for (let x = 0; x < n; x += s) { const over = ((x + y) / s) % 2, g = over ? h.createLinearGradient(x, 0, x + s, 0) : h.createLinearGradient(0, y, 0, y + s); g.addColorStop(0, '#666'); g.addColorStop(0.5, over ? '#eee' : '#ccc'); g.addColorStop(1, '#666'); h.fillStyle = g; h.fillRect(x, y, s, s); const a = 215 + r() * 40 | 0; t.fillStyle = `rgb(${a},${40 + r() * 40 | 0},0)`; t.fillRect(x, y, s, s); }
    return picture(h, t, 0.5);
}
/** What is painted on the ship: its name on the nose, and a chanterelle on the tails. White where there is paint. */
function marks(): Texture {
    const c = page(1024, 512); c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#fff'; c.font = '700 150px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('KANTARELLEN', 512, 132, 980);
    c.beginPath(); c.moveTo(238, 500); c.bezierCurveTo(222, 440, 214, 400, 150, 345); c.bezierCurveTo(110, 315, 70, 305, 62, 285); c.bezierCurveTo(90, 262, 130, 290, 165, 272); c.bezierCurveTo(200, 255, 220, 285, 256, 280); c.bezierCurveTo(300, 285, 315, 258, 350, 272); c.bezierCurveTo(385, 288, 420, 262, 450, 285); c.bezierCurveTo(440, 308, 400, 315, 362, 345); c.bezierCurveTo(300, 400, 292, 440, 276, 500); c.closePath(); c.fill();
    c.strokeStyle = '#000'; c.lineWidth = 9; c.lineCap = 'round'; for (const k of [-2, -1, 0, 1, 2]) { c.beginPath(); c.moveTo(256 + k * 9, 455); c.quadraticCurveTo(256 + k * 16, 385, 256 + k * 48, 322); c.stroke(); }
    const t = new CanvasTexture(c.canvas); t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

export type Skins = { plates: Texture; cloth: Texture; marks: Texture; /** how hard the ship's engines push, 0..1 */ push: IUniform<number>; dispose(): void };
export function makeSkins(fine: boolean): Skins { const a = plates(fine ? 1024 : 512), b = cloth(128), c = marks(); return { plates: a, cloth: b, marks: c, push: { value: 0 }, dispose() { a.dispose(); b.dispose(); c.dispose(); } }; }

export type Look = { of: 'plates' | 'cloth'; /** metres one picture covers */ wide: number; /** how much of its tone, how deep its seams */ tone: number; deep: number; /** painted marks, and warm by the engines (the ship) */ ship?: boolean; /** light comes through it, and it ripples (the parachute) */ thin?: boolean; /** sewn of gores: seams down from its middle, a hem */ sewn?: boolean };
/** `m` with one of the pictures on it. Before `hazed`, which adds the air in front of it. */
export function skinned(m: MeshStandardMaterial, s: Skins, l: Look) {
    m.onBeforeCompile = (o) => {
        Object.assign(o.uniforms, { tSkin: { value: s[l.of] }, tMarks: { value: s.marks }, uPush: s.push });
        o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOn, vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = position; vOut = normal;');
        const f = (at: string, more: string) => { o.fragmentShader = o.fragmentShader.replace(at, `${at}\n${more}`); };
        f('#include <common>', /* glsl */ `varying vec3 vOn, vOut; uniform sampler2D tSkin, tMarks; uniform float uPush; uniform mat3 normalMatrix;${l.thin ? ' uniform float uTime;' : ''}
            vec4 skX, skY, skZ, sk; vec3 skW;`);
        // (seen from the side along the nose, from above, from ahead)
        f('#include <color_fragment>', /* glsl */ `
            skW = pow(abs(vOut) + 1e-3, vec3(5.0)); skW /= skW.x + skW.y + skW.z; { vec3 p = vOn / ${l.wide.toFixed(2)}; skX = texture2D(tSkin, p.zy); skY = texture2D(tSkin, p.zx + 0.37); skZ = texture2D(tSkin, p.xy + 0.71); sk = skX * skW.x + skY * skW.y + skZ * skW.z; }
            diffuseColor.rgb *= mix(1.0, sk.b * sk.b * 1.22, ${l.tone.toFixed(2)});
            ${l.ship ? /* glsl */ `if (abs(vOut.x) > 0.35) {
                vec2 q = vec2((vOn.z + 11.0) * (vOn.x > 0.0 ? -1.0 : 1.0) / 2.5 + 0.5, (vOn.y + 0.02) / 0.62 + 0.5); if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.03, 0.05), texture2D(tMarks, vec2(q.x, 0.5 + q.y * 0.5)).r * 0.92);
                vec2 e = vec2((vOn.z - 6.05) / 1.7 + 0.5, (vOn.y - 2.75) / 1.7 + 0.5); if (all(greaterThan(e, vec2(0.0))) && all(lessThan(e, vec2(1.0)))) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.90, 0.84), texture2D(tMarks, vec2(e.x * 0.5, e.y * 0.5)).r * 0.92); }
            float soot = smoothstep(3.4, 7.4, vOn.z) * step(1.95, abs(vOn.x)) * (0.55 + 0.45 * sk.b) * smoothstep(1.75, 1.0, length(vec2(abs(vOn.x) - 3.45, vOn.y - 0.15))); diffuseColor.rgb *= 1.0 - 0.72 * soot;` : ''}`);
        if (l.sewn) f('#include <color_fragment>', '{ float a = atan(vOn.z / 3.03, vOn.x / 3.62) * 14.0 / 6.2832, e = abs(fract(a) - 0.5) * 2.0, w = 0.05 + 0.10 / (0.4 + length(vOn.xz)), hem = smoothstep(5.72, 5.62, vOn.y); diffuseColor.rgb *= 1.0 - 0.42 * smoothstep(1.0 - w, 1.0 - w * 0.4, e); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.90, 0.78), max(hem, step(1.0, mod(floor(a), 2.0)) * smoothstep(1.0, 1.06, length(vOn.xz)) * smoothstep(2.2, 2.14, length(vOn.xz))) * 0.9); }');
        f('#include <roughnessmap_fragment>', `roughnessFactor = clamp(roughnessFactor + (0.80 - sk.a) * ${l.of === 'cloth' ? '0.25' : '0.9'}${l.ship ? ' + soot * 0.3' : ''}, 0.06, 1.0);`);
        f('#include <normal_fragment_maps>', /* glsl */ `
            { vec2 a = (skX.rg - 0.498) * skW.x, b = (skY.rg - 0.498) * skW.y, c = (skZ.rg - 0.498) * skW.z; vec3 d = vec3(b.y + c.x, a.y + c.y, a.x + b.x);
            ${l.thin ? 'd += 0.10 * vec3(sin(vOn.y * 5.0 + vOn.z * 3.0 + uTime * 7.0), sin(vOn.x * 4.0 - uTime * 5.0), cos(vOn.x * 5.0 + uTime * 6.0));' : ''} normal = normalize(normal + normalMatrix * d * ${l.deep.toFixed(2)}); }`);
        if (l.ship) f('#include <emissivemap_fragment>', '{ float n = length(vec3(abs(vOn.x) - 3.45, vOn.y - 0.15, max(0.0, 7.6 - vOn.z) * 0.8)); totalEmissiveRadiance += vec3(0.55, 0.22, 1.0) * diffuseColor.rgb * uPush * exp(-n * 0.85) * 9.0 * smoothstep(1.2, 2.4, vOn.z); }');
        if (l.thin) f('#include <lights_fragment_begin>', '#if NUM_DIR_LIGHTS > 0\ntotalEmissiveRadiance += diffuseColor.rgb * directionalLights[0].color * max(0.0, dot(-normal, directionalLights[0].direction)) * 0.22;\n#endif');
    };
    m.customProgramCacheKey = () => `skin|${JSON.stringify(l)}`; return m;
}
