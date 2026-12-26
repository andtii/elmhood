// Football's goals during a match: round posts that shiver when they are hit, and nets that are caught by the ball
// where it goes in, swing back and hang. The mesh of the net is drawn by its shader, sharp near by and an even veil far off.
import { BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial, MeshStandardMaterial, SphereGeometry, Vector3, Vector4 } from 'three';
import { goalX, type TeamRules } from '@elmhood/sports';
import { joined, painted, rod } from '../world/painted.ts';

const POST = 0.06, ROOF = 0.4, HOLE = 0.13;
type P3 = [number, number, number];

/** One goal's net, open to the pitch at x 0, going back towards +x: roof, back and sides, each a fine grid of its own. */
function netGeometry(r: TeamRules): BufferGeometry {
    const w = r.goalW / 2, H = r.goalH, D = r.goalD, pos: number[] = [], nor: number[] = [], uv: number[] = [], pin: number[] = [];
    const sheet = (at: (u: number, v: number) => P3, n: P3, lu: number, lv: number, nu: number, nv: number) => {
        const put = (i: number, j: number) => {
            const u = i / nu, v = j / nv;
            pos.push(...at(u, v)); nor.push(...n); uv.push(u * lu, v * lv);
            pin.push(Math.min(1, 5 * Math.min(u, 1 - u, v, 1 - v))); // (held at its edges)
        };
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { put(i, j); put(i + 1, j); put(i + 1, j + 1); put(i, j); put(i + 1, j + 1); put(i, j + 1); }
    };
    const slope = Math.hypot(H, D - ROOF);
    sheet((u, v) => [ROOF * v, H, -w + 2 * w * u], [0, 1, 0], 2 * w, ROOF, 18, 3);
    sheet((u, v) => [ROOF + (D - ROOF) * v, H * (1 - v), -w + 2 * w * u], [H / slope, (D - ROOF) / slope, 0], 2 * w, slope, 26, 14);
    for (const s of [-1, 1]) sheet((u, v) => [(ROOF + (D - ROOF) * v) * u, H * (1 - v), s * w], [0, 0, s], D, H, 6, 10);
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('aPin', new Float32BufferAttribute(pin, 1));
    return g;
}

/** Posts, bar and the thin frame behind, for the same goal. */
function frameGeometry(r: TeamRules): BufferGeometry {
    const w = r.goalW / 2, H = r.goalH, D = r.goalD, v = (x: number, y: number, z: number) => new Vector3(x, y, z), parts: BufferGeometry[] = [];
    for (const s of [-1, 1]) {
        parts.push(painted(new CylinderGeometry(POST, POST, H, 14).translate(0, H / 2, s * w), '#fbfbf7'), painted(new SphereGeometry(POST, 14, 8).translate(0, H, s * w), '#fbfbf7'));
        parts.push(...([[v(0, H, s * w), v(ROOF, H, s * w)], [v(ROOF, H, s * w), v(D, 0.03, s * w)], [v(0, 0.03, s * w), v(D, 0.03, s * w)]] as const).map(([a, b]) => painted(rod(a, b, 0.024, 6), '#aab4b6')));
    }
    parts.push(painted(rod(v(0, H, -w), v(0, H, w), POST, 14), '#fbfbf7'), painted(rod(v(D, 0.03, -w), v(D, 0.03, w), 0.024, 6), '#aab4b6'));
    return joined(parts);
}

export function goals(r: TeamRules, still: () => boolean) {
    const root = new Group(), frame = frameGeometry(r), net = netGeometry(r);
    const white = new MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });
    white.defines = { ...white.defines, NO_WEATHER: '' };
    const each = [0, 1].map((t) => {
        const g = new Group(), hit = { value: new Vector4() }, time = { value: 0 };
        const mat = new MeshLambertMaterial({ color: '#f4f6f2', transparent: true, depthWrite: false, side: DoubleSide });
        mat.defines = { ...mat.defines, NO_WEATHER: '', USE_UV: '' };
        mat.onBeforeCompile = (s) => {
            s.uniforms.uHit = hit; s.uniforms.uSway = time;
            s.vertexShader = s.vertexShader
                .replace('#include <common>', '#include <common>\nattribute float aPin;\nuniform vec4 uHit;\nuniform float uSway;\nvarying vec2 vNet;')
                .replace('#include <begin_vertex>', `#include <begin_vertex>
                    vNet = uv;
                    vec3 off = position - uHit.xyz;
                    transformed += normal * aPin * ( uHit.w * exp( -dot( off, off ) * 1.5 ) + 0.018 * sin( uSway * 1.7 + position.z * 2.3 + position.y * 1.9 ) );`);
            s.fragmentShader = s.fragmentShader
                .replace('#include <common>', '#include <common>\nvarying vec2 vNet;')
                .replace('#include <color_fragment>', `#include <color_fragment>
                {
                    vec2 q = vNet / ${HOLE.toFixed(3)}, w = fwidth( q ) + 1e-4, d = abs( fract( q + 0.5 ) - 0.5 );
                    vec2 l = clamp( ( 0.075 - d ) / w + 0.5, 0.0, 1.0 ), even = vec2( 0.15 );
                    l = mix( l, even, smoothstep( 0.35, 0.8, w ) );
                    diffuseColor.a = 0.9 * max( l.x, l.y );
                }`);
        };
        mat.customProgramCacheKey = () => 'elmhood-foot-net';
        const cage = new Mesh(net, mat), posts = new Mesh(frame, white);
        posts.castShadow = true;
        cage.renderOrder = 2;
        g.add(cage, posts);
        g.position.x = goalX(r, t);
        if (t) g.rotation.y = Math.PI; // (mirrored by turning: the goal is the same from both sides)
        root.add(g);
        return { g, mat, hit, time, age: 9, force: 0, shake: 0 };
    });
    let clock = 0;
    return {
        root,
        /** The ball is in goal `t`'s net at (y, h), going at `v` m/s. */
        catch(t: number, y: number, h: number, v: number) {
            const e = each[t]!;
            e.hit.value.set(r.goalD * 0.75, Math.min(r.goalH - 0.3, h + 0.35), t ? -y : y, 0);
            e.age = 0; e.force = Math.min(0.75, 0.2 + v * 0.025);
        },
        /** A post or the bar of goal `t` was hit. */
        shiver(t: number) { each[t]!.shake = 1; },
        update(dt: number) {
            clock += dt;
            for (const e of each) {
                e.age += dt; e.shake = Math.max(0, e.shake - dt * 2.2);
                const calm = still();
                e.time.value = calm ? 0 : clock;
                e.hit.value.w = calm || e.age > 2.4 ? 0 : e.force * Math.exp(-e.age * 1.9) * Math.cos(e.age * 8.5);
                e.g.rotation.z = calm ? 0 : Math.sin(clock * 55) * e.shake * e.shake * 0.012;
            }
        },
        dispose() { root.removeFromParent(); frame.dispose(); net.dispose(); white.dispose(); for (const e of each) e.mat.dispose(); },
    };
}
