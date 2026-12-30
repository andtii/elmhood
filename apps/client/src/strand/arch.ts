// The portal's looks, in the wood and on the beach: an arch of pale limestone, mossy in the wood, with the other place
// seen through a skin of water. In the wood it stands in a light of its own (halo.ts).
import { BoxGeometry, Color, DoubleSide, Group, IcosahedronGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, type BufferGeometry } from 'three';
import { placeChance } from '@elmhood/town-kit';
import { joined, painted, placed } from '../world/painted.ts';
import { makeHalo } from './halo.ts';

/** Half the opening's width, how high its sides go before they bend together, and the stones' thickness (m). */
const HALF = 1.1, SIDE = 1.35, THICK = 0.42, DEEP = 0.5;
const STONES = ['#e9dfc8', '#dccfb2', '#d3c4a3', '#efe7d4'], MOSS = ['#5f7a3a', '#6f8a45', '#4f6a34'];

/** Its stones, standing on the ground, its face along −z. `moss`: it has stood in a wood. */
function stones(moss: boolean): BufferGeometry {
    const parts: BufferGeometry[] = [], chance = (k: number) => placeChance(k * 3.7, moss ? 11 : 29, 7);
    let k = 0;
    const stone = (x: number, y: number, w: number, h: number, turn: number) => {
        k++;
        const c = new Color(STONES[Math.floor(chance(k) * STONES.length)]!);
        if (moss) c.lerp(new Color('#8d8f7a'), 0.35);
        const d = DEEP * (0.92 + 0.16 * chance(k + 50));
        parts.push(painted(placed(new BoxGeometry(w - 0.02, h - 0.025, d), [x, y, (chance(k + 90) - 0.5) * 0.05], [1, 1, 1], [(chance(k + 20) - 0.5) * 0.05, (chance(k + 30) - 0.5) * 0.09, turn]), c));
        if (moss && chance(k + 70) > 0.35) {
            const out = Math.sin(turn), up = Math.cos(turn);
            parts.push(painted(placed(new IcosahedronGeometry(0.17, 1), [x - out * h * 0.5, y + up * h * 0.5, (chance(k + 80) - 0.5) * 0.3], turn ? [1.1 + 0.6 * chance(k), 0.4, 1.3] : [0.9, 0.3, 1.45], [0, 0, turn]), MOSS[k % MOSS.length]!));
        }
    };
    const r = HALF + THICK / 2;
    for (const s of [-1, 1]) {
        // (the lowest goes down into the ground)
        for (let i = 0; i < 4; i++) stone(s * r, i ? SIDE / 3 * (i - 0.5) : -0.25, THICK * (i ? 1 + 0.12 * chance(i + 40) : 1.35), i ? SIDE / 3 : 0.6, 0);
    }
    const n = 9;
    for (let i = 0; i < n; i++) {
        const a = Math.PI * ((i + 0.5) / n);
        stone(Math.cos(a) * r, SIDE + Math.sin(a) * r, THICK * (i === 4 ? 1.25 : 1), (Math.PI * r) / n + 0.06, a);
    }
    return joined(parts, true);
}

/** What one sees through it: the beach from the wood, the airfield from the beach, wavering as through water. */
const view = (home: boolean) => new ShaderMaterial({
    transparent: true, side: DoubleSide, depthWrite: false,
    uniforms: { t: { value: 0 }, open: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
        uniform float t, open; varying vec2 p;
        void main(){
            // the opening: straight sides and a round top
            float up = max(p.y - ${SIDE.toFixed(2)}, 0.), r = length(vec2(p.x, up)) / ${HALF.toFixed(2)};
            if (r > 1.03) discard;
            vec2 q = p + 0.028 * vec2(sin(p.y*7. + t*1.7) + .5*sin(p.y*13. - t*2.3), sin(p.x*6. - t*1.4) + .5*cos(p.x*11. + t*2.1));
            float ring = sin(length(p - vec2(0., 1.3)) * 11. - t * 2.6);
            q += ${home ? '.006' : '.018'} * ring * normalize(p - vec2(0.001, 1.3));
            vec3 c;
            ${home ? `
            // the airfield: sky and forest, the grass strip away between its white markers, the windsock, a plane that lifts
            float far = clamp((1.2 - q.y) / 1.2, 0., 1.), wide = mix(.07, .8, far);
            c = mix(vec3(.74,.87,.95), vec3(.30,.58,.86), smoothstep(1.3, 2.5, q.y));
            float wood = 1.42 + .05 * sin(q.x * 9.) + .03 * sin(q.x * 23. + 1.);
            c = mix(c, vec3(.05,.13,.07), 1. - smoothstep(wood, wood + .02, q.y));
            c = mix(c, mix(vec3(.16,.33,.09), vec3(.24,.42,.12), far), 1. - smoothstep(1.19, 1.21, q.y));
            float ground = step(q.y, 1.2);
            c = mix(c, vec3(.42,.60,.22), ground * (1. - smoothstep(wide - .02, wide, abs(q.x))));
            c = mix(c, vec3(.95), ground * step(.55, fract(2.2 / (far + .16))) * (1. - smoothstep(.0, .012 + .03 * far, abs(abs(q.x) - wide))));
            c = mix(c, vec3(.9), (1. - smoothstep(.012, .02, abs(q.x + .74))) * step(.8, q.y) * step(q.y, 1.72));
            float sock = (q.x + .74) / .42, blow = 1.66 + .02 * sin(q.x * 14. - t * 5.);
            c = mix(c, mod(floor(sock * 4.), 2.) < .5 ? vec3(.95,.36,.06) : vec3(.97), step(0., sock) * step(sock, 1.) * (1. - smoothstep(.0, .015, abs(q.y - blow) - .075 * (1. - .5 * sock))));
            float go = fract(t * .07); vec2 a = q - vec2(mix(-1.2, 1.3, go), mix(1.5, 2.25, go)); a = mat2(.96, -.29, .29, .96) * a;
            float body = max(abs(a.x) - .17, abs(a.y) - .024), wing = max(abs(a.x - .03) - .035, abs(a.y + .01) - .085), tail = max(abs(a.x + .15) - .025, abs(a.y - .045) - .05);
            c = mix(c, vec3(.98), 1. - smoothstep(.0, .012, min(body, min(wing, tail))));` : `
            // sky, the sea in its bands, white sand
            c = mix(vec3(.62,.84,.96), vec3(.22,.55,.88), smoothstep(1.35, 2.5, q.y));
            float sea = 1. - smoothstep(1.32, 1.36, q.y);
            vec3 water = mix(vec3(.30,.86,.80), vec3(.04,.36,.62), smoothstep(.72, 1.34, q.y));
            water += .22 * pow(max(0., sin(q.x * 19. + sin(q.y * 31. + t)) * sin(q.y * 47. - t * 2.)), 4.);
            c = mix(c, water, sea);
            float beach = 1. - smoothstep(.62, .68, q.y + .045 * sin(q.x * 3. + t * .5));
            c = mix(c, vec3(1.), beach * (1. - smoothstep(.0, .06, abs(q.y - .63))) * .7);
            c = mix(c, vec3(.95,.88,.73), beach * smoothstep(.0, .05, .64 - q.y));`}
            // the skin's own shine, brighter towards the stones
            c += vec3(.55,.9,.95) * (.10 * smoothstep(.55, 1., r) + .06 * ring * (1. - r));
            gl_FragColor = vec4(c, open * (.96 - .25 * smoothstep(.93, 1.03, r)));
            #include <colorspace_fragment>
        }`,
});

export type Arch = { object: Group; /** `light`: how much it shines in the wood, 0..1 */ tick(dt: number, t: number, light?: number): void; dispose(): void; /** its two sides, as trunks: x, bottom, z, radius, height */ sides: Float32Array };

/** An arch at (x, y, z) facing `yaw`. In the wood (`moss`) it is there little by little when one is near enough to see it, never with a leap. */
export function arch(at: { x: number; z: number; yaw: number }, y: number, moss: boolean): Arch {
    const stone = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, transparent: moss, opacity: moss ? 0 : 1, emissive: moss ? '#2fb8aa' : '#000000', emissiveIntensity: 0 }), geo = stones(moss), skin = view(!moss);
    const pane = new PlaneGeometry(2 * HALF + 0.1, SIDE + HALF + 0.1).translate(0, (SIDE + HALF) / 2, 0);
    const object = new Group(), body = new Mesh(geo, stone), face = new Mesh(pane, skin);
    object.name = 'strand portal';
    body.castShadow = body.receiveShadow = true;
    face.renderOrder = 2;
    object.add(body, face);
    const halo = moss ? makeHalo() : null;
    if (halo) object.add(halo.object);
    object.position.set(at.x, y, at.z); object.rotation.y = at.yaw;
    let up = moss ? 0 : 1;
    const c = Math.cos(at.yaw), s = Math.sin(at.yaw), r = HALF + THICK / 2;
    const sides = Float32Array.from([-1, 1].flatMap((k) => [at.x + k * r * c, y - 0.5, at.z - k * r * s, THICK / 2, SIDE + 1.2]));
    return {
        object, sides,
        tick(dt, t, light = 0) {
            up = Math.min(1, up + dt / 3);
            if (halo) { stone.opacity = up; stone.emissiveIntensity = 0.22 * light; halo.set(up * light); }
            skin.uniforms.open!.value = up;
            skin.uniforms.t!.value = t % 1000;
        },
        dispose() { geo.dispose(); stone.dispose(); pane.dispose(); skin.dispose(); halo?.dispose(); },
    };
}
