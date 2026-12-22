// The picture's last steps: it is drawn with more light than a screen can show, then the brightest parts
// bleed a little, the edges are drawn out at speed, and it is brought into what the screen shows.
import { HalfFloatType, LinearFilter, UnsignedByteType, ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { shared } from './glsl.ts';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export function makePost(samples: number, bloom: boolean, press = 0) {
    shared.uPress.value = press;
    const main = new WebGLRenderTarget(4, 4, { type: press ? UnsignedByteType : HalfFloatType, samples, resolveDepthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
    const levels = bloom ? 4 : 0, chain = Array.from({ length: levels }, () => new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }));
    const down = new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, px: { value: new Vector2() }, first: { value: 0 } }, vertexShader: V, fragmentShader: /* glsl */ `
        uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vUv;
        vec3 g(vec2 o) { vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(24.0)); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= max(0.0, l - 3.6) / max(l, 1e-3); } return c; }
        void main() { gl_FragColor = vec4((g(vec2(0.0)) * 4.0 + g(vec2(1.0)) + g(vec2(-1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0))) / 8.0, 1.0); }` });
    const up = new ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: 2, uniforms: { t: { value: null }, px: { value: new Vector2() } }, vertexShader: V, fragmentShader: /* glsl */ `
        uniform sampler2D t; uniform vec2 px; varying vec2 vUv; vec3 g(float x, float y) { return texture2D(t, vUv + vec2(x, y) * px).rgb; }
        void main() { gl_FragColor = vec4((g(-2.0, 0.0) + g(2.0, 0.0) + g(0.0, 2.0) + g(0.0, -2.0) + (g(1.0, 1.0) + g(-1.0, 1.0) + g(1.0, -1.0) + g(-1.0, -1.0)) * 2.0) / 12.0, 1.0); }` });
    const last = new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: main.texture }, b: { value: null }, rush: { value: 0 }, bloom: { value: bloom ? 1 : 0 }, fade: { value: 0 }, ratio: { value: 1.7 }, uPress: shared.uPress, px: { value: new Vector2() } }, vertexShader: V, fragmentShader: /* glsl */ `
        uniform sampler2D t, b; uniform float rush, bloom, fade, ratio, uPress; uniform vec2 px; varying vec2 vUv;
        // light into what a screen shows: straight for the middle, a long soft shoulder for the snow
        vec3 film(vec3 x) { x *= 0.20; vec3 a = x * (x * 2.02 + 0.055), c = x * (x * 1.72 + 0.74) + 0.105; return clamp(a / c, 0.0, 1.0); }
        // the edges evened out along the way they run (FXAA, Timothy Lottes' way), and what is no edge made crisp
        float lum(vec3 c) { return dot(c, vec3(0.30, 0.59, 0.11)); }
        vec3 even(vec3 c) {
            vec3 a = texture2D(t, vUv - px * 0.5).rgb, b = texture2D(t, vUv + px * vec2(0.5, -0.5)).rgb, d = texture2D(t, vUv + px * vec2(-0.5, 0.5)).rgb, e = texture2D(t, vUv + px * 0.5).rgb;
            float la = lum(a), lb = lum(b), ld = lum(d), le = lum(e), lc = lum(c), lo = min(lc, min(min(la, lb), min(ld, le))), hi = max(lc, max(max(la, lb), max(ld, le)));
            if (hi - lo < max(0.035, hi * 0.09)) return clamp(c + (c * 4.0 - a - b - d - e) * 0.30, 0.0, 0.995);
            vec2 w = vec2((ld + le) - (la + lb), (la + ld) - (lb + le));
            w = clamp(w / (min(abs(w.x), abs(w.y)) + max((la + lb + ld + le) * 0.03, 0.008)), -6.0, 6.0) * px;
            vec3 f = 0.5 * (texture2D(t, vUv - w / 6.0).rgb + texture2D(t, vUv + w / 6.0).rgb), g = f * 0.5 + 0.25 * (texture2D(t, vUv - w * 0.5).rgb + texture2D(t, vUv + w * 0.5).rgb);
            float lg = lum(g); return lg < lo || lg > hi ? f : g;
        }
        void main() {
            vec2 m = vUv - vec2(0.5, 0.46); float r = length(m * vec2(ratio, 1.0));
            vec3 c = texture2D(t, vUv).rgb;
            if (uPress > 0.0) { c = even(c); c *= c; c *= uPress / max(0.01, 1.0 - max(c.r, max(c.g, c.b))); }
            float k = rush * smoothstep(0.38, 1.05, r);
            if (k > 0.002) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); for (int i = 0; i < 6; i++) c += texture2D(t, vUv - m * k * (float(i) + j) / 6.0 * 0.038).rgb; c /= 7.0; }
            if (bloom > 0.5) c += texture2D(b, vUv).rgb * 0.055;
            c = film(c);
            // a touch more colour, blue in the dark, warm in the light
            float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.24);
            c = mix(c, c * vec3(0.93, 0.985, 1.07), 1.0 - smoothstep(0.0, 0.55, l)); c *= mix(vec3(1.0), vec3(1.02, 1.0, 0.965), smoothstep(0.5, 1.0, l));
            c *= 1.0 - 0.20 * smoothstep(0.55, 1.25, r);
            c = pow(max(c, 0.0), vec3(1.0 / 2.2));
            float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.3, vec2(0.06711056, 0.00583715)))) - 0.5;
            gl_FragColor = vec4(mix(c, vec3(0.93, 0.96, 1.0), fade) + n / 255.0, 1.0);
        }` });
    const quad = new FullScreenQuad(down);
    return {
        rush: 0, fade: 0,
        resize(w: number, h: number) { main.setSize(w, h); chain.forEach((c, i) => c.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); last.uniforms.ratio!.value = w / h; last.uniforms.px!.value.set(1 / w, 1 / h); },
        draw(r: WebGLRenderer, scene: Scene, cam: Camera) {
            r.setRenderTarget(main); r.clear(); r.render(scene, cam);
            let from = main;
            for (let i = 0; i < levels; i++) { const to = chain[i]!; down.uniforms.t!.value = from.texture; down.uniforms.px!.value.set(1 / from.width, 1 / from.height); down.uniforms.first!.value = i ? 0 : 1; quad.material = down; r.setRenderTarget(to); quad.render(r); from = to; }
            const auto = r.autoClear; r.autoClear = false;
            for (let i = levels - 1; i > 0; i--) { const a = chain[i]!; up.uniforms.t!.value = a.texture; up.uniforms.px!.value.set(1 / a.width, 1 / a.height); quad.material = up; r.setRenderTarget(chain[i - 1]!); quad.render(r); }
            r.autoClear = auto;
            last.uniforms.b!.value = chain[0]?.texture ?? null; last.uniforms.rush!.value = this.rush; last.uniforms.fade!.value = this.fade;
            quad.material = last; r.setRenderTarget(null); quad.render(r);
        },
        dispose() { main.dispose(); for (const c of chain) c.dispose(); down.dispose(); up.dispose(); last.dispose(); quad.dispose(); },
    };
}
