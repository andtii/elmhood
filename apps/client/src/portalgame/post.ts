// The last steps of a picture that is drawn with more light than a screen can show: the brightest parts bleed a little
// (made small level by level and laid back over each other), and the game's own last step brings it into what the screen
// shows. For the games behind a portal, which draw a picture of their own (berget/view/post.ts, flyg/view/post.ts).
import { AdditiveBlending, LinearFilter, ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type RenderTargetOptions, type Scene, type WebGLRenderer } from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const V = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** A step over the whole picture: `t` what it is made from, `px` one of its points, `vUv` where one is. */
export const flat = (frag: string, uniforms: Record<string, { value: unknown }> = {}, add = false) => new ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: add, ...(add ? { blending: AdditiveBlending } : {}),
    uniforms: { t: { value: null }, px: { value: new Vector2() }, ...uniforms }, vertexShader: V, fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 vUv; ${frag}`,
});

export type GlowOptions = {
    samples: number;
    /** how the light is kept, in the picture and in its small copies */
    main: RenderTargetOptions; small: RenderTargetOptions;
    /** how many times it is halved (0: nothing bleeds), from how bright, and the most a point counts for */
    levels: number; from: number; most: number;
    /** the game's own last step (`flat`): `t` the picture, `b` what bleeds, `ratio` its width by its height */
    last: ShaderMaterial;
};
export function makeGlow({ samples, main: kept, small, levels, from: knee, most, last }: GlowOptions) {
    const soft = { minFilter: LinearFilter, magFilter: LinearFilter } as const, main = new WebGLRenderTarget(4, 4, { ...soft, ...kept, samples, resolveDepthBuffer: false });
    const chain = Array.from({ length: levels }, () => new WebGLRenderTarget(4, 4, { ...soft, ...small, depthBuffer: false }));
    const down = flat(/* glsl */ `uniform float first;
        vec3 g(vec2 o) { vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(${most.toFixed(1)})); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= max(0.0, l - ${knee.toFixed(1)}) / max(l, 1e-3); } return c; }
        void main() { gl_FragColor = vec4((g(vec2(0.0)) * 4.0 + g(vec2(1.0)) + g(vec2(-1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0))) / 8.0, 1.0); }`, { first: { value: 0 } });
    const up = flat(/* glsl */ `vec3 g(float x, float y) { return texture2D(t, vUv + vec2(x, y) * px).rgb; }
        void main() { gl_FragColor = vec4((g(-2.0, 0.0) + g(2.0, 0.0) + g(0.0, 2.0) + g(0.0, -2.0) + (g(1.0, 1.0) + g(-1.0, 1.0) + g(1.0, -1.0) + g(-1.0, -1.0)) * 2.0) / 12.0, 1.0); }`, {}, true);
    const quad = new FullScreenQuad(down);
    const step = (r: WebGLRenderer, m: ShaderMaterial, of: WebGLRenderTarget, to: WebGLRenderTarget | null) => { m.uniforms.t!.value = of.texture; (m.uniforms.px!.value as Vector2).set(1 / of.width, 1 / of.height); quad.material = m; r.setRenderTarget(to); quad.render(r); };
    return {
        resize(w: number, h: number) { main.setSize(w, h); chain.forEach((c, i) => c.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); last.uniforms.ratio!.value = w / h; },
        draw(r: WebGLRenderer, scene: Scene, cam: Camera) {
            // (cleared by the drawing itself, after the shadows' own pictures: cleared before, it would be put away and fetched back round them)
            const auto = r.autoClear; r.setRenderTarget(main); r.autoClear = true; r.render(scene, cam); r.autoClear = false;
            chain.forEach((to, i) => { down.uniforms.first!.value = i ? 0 : 1; step(r, down, i ? chain[i - 1]! : main, to); });
            for (let i = chain.length - 1; i > 0; i--) step(r, up, chain[i]!, chain[i - 1]!); r.autoClear = auto;
            last.uniforms.b!.value = chain[0]?.texture ?? null; step(r, last, main, null);
        },
        dispose() { main.dispose(); for (const c of chain) c.dispose(); down.dispose(); up.dispose(); last.dispose(); quad.dispose(); },
    };
}
