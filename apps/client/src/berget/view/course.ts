// The jumps' searchlights, and the arch over the way into the village. A pair of lamps by each kicker throws its beams high up,
// so one sees from afar where the jumps are: warm while the bonus is there to take, cold once one has it.
import { BufferAttribute, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3, type MeshStandardMaterial } from 'three';
import { GOAL, KICKER, KICKERS, type World } from '../features.ts';
import { heightAt } from '../terrain.ts';
import { PRESS, shared } from './glsl.ts';
import { board } from './sign.ts';
import { asMade, thing } from './things.ts';

const HIGH = 150;

export function makeCourse(w: World, things: Group) {
    const root = new Group(), made: { dispose(): void }[] = [], M = new Matrix4(), Q = new Quaternion(), Y = new Vector3(0, 1, 0), S = new Vector3(1, 1, 1), P = new Vector3();
    const geo = (n: string) => things.getObjectByName(n) as Mesh, many = (n: string, mat: ShaderMaterial, at: Matrix4[]) => { const m = new InstancedMesh(geo(n).geometry, mat, at.length); at.forEach((a, i) => m.setMatrixAt(i, a)); m.frustumCulled = false; root.add(m); made.push(m, mat); return m; };
    const y = (x: number, z: number) => heightAt(w.field.h, x, z);

    // --- the lamps and their beams
    const feet: { x: number; y: number; z: number; k: number }[] = [];
    KICKERS.forEach((k, i) => { for (const s of [-1, 1]) { const u = s * (KICKER.half * k.size + 1.5), x = k.x + Math.cos(k.yaw) * u, z = k.z - Math.sin(k.yaw) * u; feet.push({ x, y: y(x, z), z, k: i }); } });
    const at = feet.map((f) => M.clone().compose(P.set(f.x, f.y, f.z), Q.setFromAxisAngle(Y, KICKERS[f.k]!.yaw), S));
    many('lamp', asMade(geo('lamp').material as MeshStandardMaterial, { snow: 0.25 }), at);
    const glass = many('lampGlass', thing({ color: '#ffffff', glow: '#ffb35c', rough: 0.2 }), at); glass.renderOrder = 1;
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    g.setAttribute('foot', new InstancedBufferAttribute(new Float32Array(feet.flatMap((f, i) => [f.x, f.y + 1.25, f.z, i])), 4));
    const on = new InstancedBufferAttribute(new Float32Array(feet.length).fill(1), 1); g.setAttribute('on', on); g.instanceCount = feet.length;
    const light = new ShaderMaterial({
        transparent: true, depthWrite: false, side: 2, uniforms: shared,
        vertexShader: /* glsl */ `uniform vec3 uEye; uniform float uTime; attribute vec4 foot; attribute float on; varying vec2 vU; varying float vOn, vD;
            void main() {
                // the two of a pair sweep slowly against each other
                float t = uTime * 0.33 + floor(foot.w * 0.5) * 1.7, s = mod(foot.w, 2.0) * 2.0 - 1.0;
                vec3 up = normalize(vec3(sin(t) * 0.13 * s, 1.0, cos(t * 0.83) * 0.10 * s)), p = foot.xyz + up * position.y * ${HIGH}.0;
                float d = length(foot.xyz - uEye); vec3 side = normalize(cross(up, normalize(uEye - p)));
                // never thinner than one can see
                p += side * position.x * max(0.36 + position.y * 4.4, d * 0.0022); vU = position.xy; vOn = on; vD = d;
                gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
            }`,
        fragmentShader: PRESS + /* glsl */ `varying vec2 vU; varying float vOn, vD;
            void main() {
                float e = max(0.0, 1.0 - vU.x * vU.x), a = e * e * pow(clamp(1.0 - vU.y, 0.0, 1.0), 1.1) * mix(0.34, 0.95, vOn) * smoothstep(5.0, 40.0, vD) * (1.0 - 0.5 * smoothstep(900.0, 2200.0, vD));
                gl_FragColor = vec4(pressed(mix(vec3(0.62, 1.25, 2.3), vec3(3.6, 1.75, 0.42), vOn)), a);
            }`,
    });
    const beams = new Mesh(g, light); beams.frustumCulled = false; beams.renderOrder = 45; root.add(beams); made.push(g, light);

    // --- the arch one comes in under
    const arch = (q: { x: number; z: number; yaw: number }, frame: ShaderMaterial, back: string, ink: string, text: string, under: string) => {
        const a = new Group(); a.position.set(q.x, y(q.x, q.z), q.z); a.rotation.y = q.yaw + Math.PI; a.add(new Mesh(geo('arch').geometry, frame), new Mesh(geo('archBoard').geometry, dark));
        const t = board(9.1, 1.12, back, ink, [{ text, size: 0.44, weight: 800, y: 0.37 }, { text: under, size: 0.26, weight: 800, y: 0.75 }], made); t.position.set(0, 4.3, 0.06); a.add(t); root.add(a);
    };
    arch(GOAL, begin, '#b8380a', '#ffffff', 'OakValley Ski resort', 'MÅL');

    return {
        root, noShade: [beams],
        /** `jumps`: those jumped, a bit each. */
        update(jumps: number) {
            let new_ = false; feet.forEach((f, i) => { const v = jumps & (1 << f.k) ? 0 : 1; if (on.array[i] !== v) { on.array[i] = v; new_ = true; } }); if (new_) on.needsUpdate = true;
        },
        dispose() { for (const m of made) m.dispose(); },
    };
}
const begin = thing({ color: '#d9500b', rough: 0.5, snow: 0.2 }), dark = thing({ color: new Color('#0d2230'), rough: 0.8 });
