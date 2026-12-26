// The picture's last steps: it is drawn with more light than a screen can show, then the brightest parts
// bleed a little, the edges are drawn out at speed, and it is brought into what the screen shows.
import { HalfFloatType, UnsignedByteType, Vector2, type Camera, type Scene, type WebGLRenderer } from 'three';
import { flat, makeGlow } from '../../portalgame/post.ts';
import { shared } from './glsl.ts';

export function makePost(samples: number, bloom: boolean, press = 0) {
    shared.uPress.value = press;
    const last = flat(/* glsl */ `uniform sampler2D b; uniform float rush, bloom, fade, ratio, uPress; uniform vec2 fear;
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
            // hunted (danger.ts): the world draws together round the middle, pale, dark and red at its edge, in time with the heart
            if (fear.x > 0.0) { float q = fear.x * (0.88 + 0.12 * fear.y), e = smoothstep(1.35 - 0.95 * q, 1.65 - 0.50 * q, length(m) * 2.0 * 1.1); c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), 0.55 * q); c = mix(c, c * vec3(0.16, 0.035, 0.03) + vec3(0.010, 0.0, 0.0), e * min(1.0, q * 1.25)); }
            c = pow(max(c, 0.0), vec3(1.0 / 2.2));
            float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.3, vec2(0.06711056, 0.00583715)))) - 0.5;
            gl_FragColor = vec4(mix(c, vec3(0.93, 0.96, 1.0), fade) + n / 255.0, 1.0);
        }`, { b: { value: null }, rush: { value: 0 }, bloom: { value: bloom ? 1 : 0 }, fade: { value: 0 }, fear: { value: new Vector2() }, ratio: { value: 1.7 }, uPress: shared.uPress });
    const glow = makeGlow({ samples, main: { type: press ? UnsignedByteType : HalfFloatType }, small: { type: HalfFloatType }, levels: bloom ? 4 : 0, from: 3.6, most: 24, last });
    return {
        rush: 0, fade: 0, /** how afraid, and the heart's beat */ fear: last.uniforms.fear!.value as Vector2, resize: glow.resize,
        draw(r: WebGLRenderer, scene: Scene, cam: Camera) { last.uniforms.rush!.value = this.rush; last.uniforms.fade!.value = this.fade; glow.draw(r, scene, cam); },
        dispose: glow.dispose,
    };
}
