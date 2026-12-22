// The picture's last steps: the brightest parts bleed, speed pulls at the edges, and the light is brought into what a screen shows.
import { AdditiveBlending, LinearFilter, RGBFormat, UnsignedInt101111Type, ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const V = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export function makePost(samples: number, bloom: boolean) {
    // (light without a see-through share: half the bytes of half floats)
    const o = { type: UnsignedInt101111Type, format: RGBFormat, internalFormat: 'R11F_G11F_B10F', minFilter: LinearFilter, magFilter: LinearFilter } as const, main = new WebGLRenderTarget(4, 4, { ...o, samples, resolveDepthBuffer: false }), chain = Array.from({ length: bloom ? 5 : 0 }, () => new WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }));
    const flat = (frag: string, u: Record<string, { value: unknown }>, add = false) => new ShaderMaterial({ depthTest: false, depthWrite: false, transparent: add, ...(add ? { blending: AdditiveBlending } : {}), uniforms: { t: { value: null }, px: { value: new Vector2() }, ...u }, vertexShader: V, fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 vUv; ${frag}` });
    const down = flat('uniform float first; vec3 g(vec2 o) { vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(20.0)); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= max(0.0, l - 1.9) / max(l, 1e-3); } return c; } void main() { gl_FragColor = vec4((g(vec2(0.0)) * 4.0 + g(vec2(1.0)) + g(vec2(-1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0))) / 8.0, 1.0); }', { first: { value: 0 } });
    const up = flat('vec3 g(float x, float y) { return texture2D(t, vUv + vec2(x, y) * px).rgb; } void main() { gl_FragColor = vec4((g(-2.0, 0.0) + g(2.0, 0.0) + g(0.0, 2.0) + g(0.0, -2.0) + (g(1.0, 1.0) + g(-1.0, 1.0) + g(1.0, -1.0) + g(-1.0, -1.0)) * 2.0) / 12.0, 1.0); }', {}, true);
    const last = flat(/* glsl */ `uniform sampler2D b; uniform float rush, bloom, fade, ratio, warp, clock, block;
        vec3 film(vec3 x) { x *= 0.50; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void main() {
            vec2 m = vUv - 0.5; float r = length(m * vec2(ratio, 1.0)); vec2 q = vUv; if (warp > 0.0) q -= m * warp * 0.35 * sin(r * 22.0 - clock * 14.0) * r; if (block > 1.0) { vec2 n = vec2(textureSize(t, 0)) / block; q = (floor(q * n) + 0.5) / n; } vec3 c = texture2D(t, q).rgb;
            float k = rush * smoothstep(0.30, 1.0, r); if (k > 0.002) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); for (int i = 0; i < 6; i++) c += texture2D(t, q - m * k * (float(i) + j) / 6.0 * 0.06).rgb; c /= 7.0; }
            if (bloom > 0.5) c += texture2D(b, q).rgb * 0.10;
            c = film(c); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.16); c = mix(c * vec3(0.90, 1.0, 1.10), c, smoothstep(0.0, 0.5, l)); c *= 1.0 - 0.22 * smoothstep(0.55, 1.25, r);
            c = pow(max(c, 0.0), vec3(1.0 / 2.2)); float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.3, vec2(0.06711056, 0.00583715)))) - 0.5; gl_FragColor = vec4(mix(c, vec3(0.90, 1.0, 1.0), fade) + n / 255.0, 1.0);
        }`, { b: { value: null }, rush: { value: 0 }, bloom: { value: bloom ? 1 : 0 }, fade: { value: 0 }, ratio: { value: 1.7 }, warp: { value: 0 }, clock: { value: 0 }, block: { value: 1 } });
    const quad = new FullScreenQuad(down);
    return {
        rush: 0, fade: 0, warp: 0, /** the picture in squares of so many pixels */ block: 1,
        resize(w: number, h: number) { main.setSize(w, h); chain.forEach((c, i) => c.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); last.uniforms.ratio!.value = w / h; },
        draw(r: WebGLRenderer, scene: Scene, cam: Camera, t: number) {
            r.setRenderTarget(main); r.clear(); r.render(scene, cam); let from = main;
            chain.forEach((to, i) => { down.uniforms.t!.value = from.texture; (down.uniforms.px!.value as Vector2).set(1 / from.width, 1 / from.height); down.uniforms.first!.value = i ? 0 : 1; quad.material = down; r.setRenderTarget(to); quad.render(r); from = to; });
            const auto = r.autoClear; r.autoClear = false; for (let i = chain.length - 1; i > 0; i--) { const a = chain[i]!; up.uniforms.t!.value = a.texture; (up.uniforms.px!.value as Vector2).set(1 / a.width, 1 / a.height); quad.material = up; r.setRenderTarget(chain[i - 1]!); quad.render(r); } r.autoClear = auto;
            const u = last.uniforms; u.t!.value = main.texture; u.b!.value = chain[0]?.texture ?? null; u.rush!.value = this.rush; u.fade!.value = this.fade; u.warp!.value = this.warp; u.clock!.value = t; u.block!.value = this.block; quad.material = last; r.setRenderTarget(null); quad.render(r);
        },
        dispose() { main.dispose(); for (const c of chain) c.dispose(); down.dispose(); up.dispose(); last.dispose(); quad.dispose(); },
    };
}
