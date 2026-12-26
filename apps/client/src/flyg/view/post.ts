// The picture's last steps: the brightest parts bleed, speed pulls at the edges, and the light is brought into what a screen shows.
import { RGBFormat, Vector4, UnsignedInt101111Type, type Camera, type Scene, type WebGLRenderer } from 'three';
import { flat, makeGlow } from '../../portalgame/post.ts';

export function makePost(samples: number, bloom: boolean) {
    // (light without a see-through share: half the bytes of half floats)
    const light = { type: UnsignedInt101111Type, format: RGBFormat, internalFormat: 'R11F_G11F_B10F' } as const;
    const last = flat(/* glsl */ `uniform sampler2D b; uniform float rush, bloom, fade, ratio, warp, clock, block, hot; uniform vec4 heat[2], where;
        vec3 film(vec3 x) { x *= 0.50; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void main() {
            vec2 m = vUv - 0.5; float r = length(m * vec2(ratio, 1.0)); vec2 q = vUv; if (warp > 0.0) q -= m * warp * 0.35 * sin(r * 22.0 - clock * 14.0) * r; if (block > 1.0) { vec2 n = vec2(textureSize(t, 0)) / block; q = (floor(q * n) + 0.5) / n; } 
            // the air shakes behind the engines: from each one's mouth to where its fire ends
            if (hot > 0.01 && all(greaterThan(vUv, where.xy)) && all(lessThan(vUv, where.zw))) for (int i = 0; i < 2; i++) { vec2 s = vec2(ratio, 1.0), a = heat[i].xy * s, d = heat[i].zw * s - a, e = vUv * s - a; float l = max(length(d), 1e-4), u = clamp(dot(e, d) / (l * l), 0.0, 1.0), w = l * 0.30 + 0.012, k = smoothstep(w, 0.0, length(e - d * u)) * hot; if (k > 0.0) q += vec2(sin(vUv.y * 190.0 - clock * 23.0 + sin(vUv.x * 130.0 + clock * 11.0) * 2.0), cos(vUv.x * 210.0 + clock * 19.0 + sin(vUv.y * 90.0) * 2.0)) * 0.0012 * k; }
            vec3 c = texture2D(t, q).rgb;
            float k = rush * smoothstep(0.30, 1.0, r); if (k > 0.002) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); for (int i = 0; i < 6; i++) c += texture2D(t, q - m * k * (float(i) + j) / 6.0 * 0.06).rgb; c /= 7.0; }
            if (bloom > 0.5) c += texture2D(b, q).rgb * 0.10;
            c = film(c); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.16); c = mix(c * vec3(0.90, 1.0, 1.10), c, smoothstep(0.0, 0.5, l)); c *= 1.0 - 0.22 * smoothstep(0.55, 1.25, r);
            c = pow(max(c, 0.0), vec3(1.0 / 2.2)); float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.3, vec2(0.06711056, 0.00583715)))) - 0.5; gl_FragColor = vec4(mix(c, vec3(0.90, 1.0, 1.0), fade) + n / 255.0, 1.0);
        }`, { b: { value: null }, rush: { value: 0 }, bloom: { value: bloom ? 1 : 0 }, fade: { value: 0 }, ratio: { value: 1.7 }, warp: { value: 0 }, clock: { value: 0 }, block: { value: 1 }, hot: { value: 0 }, where: { value: new Vector4() }, heat: { value: [new Vector4(), new Vector4()] } });
    const glow = makeGlow({ samples, main: light, small: light, levels: bloom ? 5 : 0, from: 1.9, most: 20, last });
    return {
        rush: 0, fade: 0, warp: 0, /** the picture in squares of so many pixels */ block: 1, /** how hot the air is behind the engines, and where they are in the picture: from (x, y) to (z, w) */ hot: 0, heat: last.uniforms.heat!.value as [Vector4, Vector4],
        resize: glow.resize,
        draw(r: WebGLRenderer, scene: Scene, cam: Camera, t: number) { const u = last.uniforms; u.rush!.value = this.rush; u.fade!.value = this.fade; u.warp!.value = this.warp; u.clock!.value = t; u.block!.value = this.block; u.hot!.value = this.hot; if (this.hot) { const [a, b] = this.heat, l = Math.max(Math.hypot(a.x - a.z, a.y - a.w), Math.hypot(b.x - b.z, b.y - b.w)) * 1.2 + 0.04; (u.where!.value as Vector4).set(Math.min(a.x, a.z, b.x, b.z) - l, Math.min(a.y, a.w, b.y, b.w) - l, Math.max(a.x, a.z, b.x, b.z) + l, Math.max(a.y, a.w, b.y, b.w) + l); } glow.draw(r, scene, cam); },
        dispose: glow.dispose,
    };
}
