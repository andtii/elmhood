// The people round a football match: a line of them standing along the far side and behind the goals, half of them
// for each side, in one draw call. They sway a little by themselves; those whose side scores jump with their hands up.
import { BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, SphereGeometry, Vector2, Vector3 } from 'three';
import { lookFromSeed } from '@elmhood/protocol';
import type { TeamRules } from '@elmhood/sports';
import { joined, painted } from '../world/painted.ts';

export type Stand = { x: number; y: number; face: number; side: number };

/** Where they stand (pitch metres, `face`: the way they look), `n` of them; the same places every match. Pure. */
export function standing(r: TeamRules, n: number): Stand[] {
    const out: Stand[] = [], hx = r.len / 2, hy = r.wid / 2, rnd = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
    const ends = Math.floor(n * 0.14), far = n - 2 * ends;
    for (let i = 0; i < far; i++) {
        const back = i % 3 === 2 ? 1 : 0, x = ((i + 0.5) / far * 2 - 1) * (hx - 2.5) + (rnd(i, 1) - 0.5) * 0.5;
        out.push({ x, y: -hy - 1.25 - back * 0.75 - rnd(i, 2) * 0.25, face: Math.PI / 2, side: x < 0 ? 0 : 1 });
    }
    for (const t of [0, 1]) for (let i = 0; i < ends; i++) {
        // (behind the goals towards the far corner, out of the way of who looks from the near side)
        const s = t ? 1 : -1;
        out.push({ x: s * (hx + 1.3 + (i % 2) * 0.7), y: -hy + 2.6 + i * 0.95, face: t ? Math.PI : 0, side: t });
    }
    return out;
}

/** One of them, facing −z as the town's figures do. `aPart`: 0 the body, coloured by its height, 1 a hand, 2 the scarf, 3 a leg. */
function person(): BufferGeometry {
    const part = (g: BufferGeometry, k: number) => {
        const q = painted(g.index ? g.toNonIndexed() : g, '#ffffff');
        q.setAttribute('aPart', new Float32BufferAttribute(new Float32Array(q.getAttribute('position').count).fill(k), 1));
        return q;
    };
    return joined([
        part(new CapsuleGeometry(0.24, 1.0, 5, 12).scale(1, 1, 0.88).translate(0, 1.01, 0), 0),
        part(new CylinderGeometry(0.25, 0.258, 0.13, 12, 1).scale(1, 1, 0.9).translate(0, 1.2, 0), 2),
        ...[-1, 1].flatMap((s) => [part(new SphereGeometry(0.07, 6, 5).translate(s * 0.33, 0.85, 0), 1), part(new CylinderGeometry(0.075, 0.085, 0.36, 7).translate(s * 0.1, 0.18, 0), 3)]),
    ]);
}

export function crowd(r: TeamRules, n: number, height: (x: number, y: number) => number, kits: readonly string[]) {
    const geo = person(), at = standing(r, n), col = [0, 1, 2, 3, 4].map(() => new Float32Array(n * 3)), who = new Float32Array(n * 2), c = new Color();
    const mat = new MeshLambertMaterial({ emissive: '#101010' }), mesh = new InstancedMesh(geo, mat, n);
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), v = new Vector3(), size = new Vector3();
    at.forEach((p, i) => {
        const l = lookFromSeed(`publik-${i}`), small = i % 5 === 3 ? 0.72 : 0.94 + (i * 7 % 10) / 100;
        [l.trousers, l.jacket, l.skin, l.hair, kits[p.side]!].forEach((s, k) => c.set(s).toArray(col[k]!, i * 3));
        who[i * 2] = p.side; who[i * 2 + 1] = (i * 0.618) % 1;
        mesh.setMatrixAt(i, m.compose(v.set(p.x, height(p.x, p.y), p.y), q.setFromAxisAngle(up, -p.face - Math.PI / 2), size.setScalar(small)));
    });
    col.forEach((a, k) => geo.setAttribute(`aCol${k}`, new InstancedBufferAttribute(a, 3)));
    geo.setAttribute('aWho', new InstancedBufferAttribute(who, 2));
    const joy = { value: new Vector2() }, time = { value: 0 };
    mat.defines = { ...mat.defines, NO_WEATHER: '' };
    mat.onBeforeCompile = (s) => {
        s.uniforms.uJoy = joy; s.uniforms.uTime = time;
        s.vertexShader = s.vertexShader
            .replace('#include <common>', `#include <common>
                attribute float aPart; attribute vec2 aWho;
                attribute vec3 aCol0, aCol1, aCol2, aCol3, aCol4;
                uniform vec2 uJoy; uniform float uTime;
                varying vec3 vLegs, vTop, vSkin, vHair, vKit; varying vec4 vOn;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                vLegs = aCol0; vTop = aCol1; vSkin = aCol2; vHair = aCol3; vKit = aCol4;
                vOn = vec4( position, aPart );
                float arm = aPart > 0.5 && aPart < 1.5 ? 1.0 : 0.0;
                float glad = aWho.x < 0.5 ? uJoy.x : uJoy.y, own = aWho.y * 6.283;
                transformed.x += 0.03 * sin( uTime * ( 0.9 + 0.5 * aWho.y ) + own ) * position.y;
                transformed.y += glad * ( 0.26 * abs( sin( uTime * ( 6.0 + 2.0 * aWho.y ) + own ) ) + arm * ( 0.75 + 0.1 * sin( uTime * 13.0 + own ) ) );
                transformed.x *= 1.0 - 0.15 * arm * glad;`);
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vLegs, vTop, vSkin, vHair, vKit; varying vec4 vOn;')
            .replace('#include <color_fragment>', `#include <color_fragment>
                float y = vOn.y, hair = 1.6 - 0.16 * smoothstep( -0.1, 0.12, vOn.z ) - 0.02 * sin( vOn.x * 40.0 );
                diffuseColor.rgb = vOn.w > 2.5 ? vLegs : vOn.w > 1.5 ? vKit : vOn.w > 0.5 ? vSkin : y < 0.52 ? vLegs : y < 1.22 ? vTop : y < hair ? vSkin : vHair;
                if ( vOn.w < 0.5 && vOn.z < -0.1 ) diffuseColor.rgb *= smoothstep( 0.022, 0.03, length( vec2( abs( vOn.x ) - 0.085, vOn.y - 1.47 ) ) );`);
    };
    mat.customProgramCacheKey = () => 'elmhood-foot-crowd';
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    return {
        mesh, joy: joy.value,
        update(dt: number, still: boolean) {
            if (!still) time.value += dt;
            joy.value.multiplyScalar(Math.exp(-dt * 0.42));
            if (still || joy.value.x < 0.03) joy.value.x = 0;
            if (still || joy.value.y < 0.03) joy.value.y = 0;
        },
        dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); mesh.dispose(); },
    };
}
