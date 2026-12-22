// The running water beside a hole (holes.ts WATERS): brooks and ponds a hand deep over a sandy bed, clear,
// rippling the way they run, white where they hurry.
import { BufferAttribute, BufferGeometry, CircleGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { WATERS } from '../holes.ts';
import { PLACES } from '../land.ts';
import { BUMP, patch } from './mats.ts';

/** `run`: metres along, metres across from the middle (in half widths), how steeply it falls. */
export function flowMat(name: string, clear: number, tint = '#5cc3c4'): MeshStandardMaterial {
    return patch(new MeshStandardMaterial({ color: tint, roughness: 0.06, transparent: true, depthWrite: false }), `sommar-flow-${name}`, {
        head: 'attribute vec3 run; varying vec3 vRun;', begin: 'vRun = run;', pars: `varying vec3 vRun; float wH = 0.0; ${BUMP}`,
        colour: /* glsl */ `float t = uTime * (0.32 + vRun.z * 1.4); vec2 f = vec2(vRun.y * 0.22, vRun.x * 0.55);
            float a = texture2D(uNoise, f * vec2(1.0, 0.8) - vec2(0.0, t * 0.40)).r, b = texture2D(uNoise, f * vec2(2.6, 1.9) + vec2(0.3, -t * 0.95)).a, c = texture2D(uNoise, f * vec2(1.7, 1.1) + vec2(0.7, -t * 0.62)).g;
            wH = a * 0.5 + b * 0.35 + c * 0.3; float foam = smoothstep(0.72 - vRun.z * 1.2, 0.86 - vRun.z * 0.9, b * 0.6 + a * 0.4 + 0.10 * smoothstep(0.55, 0.95, abs(vRun.y)));
            float glint = smoothstep(0.03, 0.0, abs(a - c)); diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + 0.4 * a) + glint * vec3(0.10, 0.14, 0.12), vec3(0.95, 1.0, 1.0), foam * 0.8); diffuseColor.a = mix(${clear.toFixed(2)}, 0.95, foam);`,
        normal: 'normal = bumped(normal, -vViewPosition, wH * 0.035, 1.0);',
    });
}
export function geo(pos: number[], run: number[], idx: number[]): BufferGeometry {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('run', new BufferAttribute(new Float32Array(run), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function makeWater(i: number): Group | null {
    const p = PLACES[i]!, w = WATERS[p.n]; if (!w) return null;
    const root = new Group(), mat = w.brooks.length ? flowMat('brook', 0.62) : flowMat('lake', 0.80, '#1f7f92'); /* a lake is deeper */ root.position.set(p.x, p.y, p.z); root.rotation.y = p.yaw;
    for (const b of w.brooks) {
        const pos: number[] = [], run: number[] = [], idx: number[] = [], pts: number[][] = [];
        for (let k = 0; k + 1 < b.length; k++) for (let j = 0; j < 8; j++) pts.push(b[k]!.map((v, q) => v + (b[k + 1]![q]! - v) * (j / 8))); pts.push([...b.at(-1)!]);
        let s = 0;
        pts.forEach((q, k) => {
            const a = pts[Math.max(0, k - 3)]!, c = pts[Math.min(pts.length - 1, k + 3)]!, dx = c[0]! - a[0]!, dy = c[1]! - a[1]!, l = Math.hypot(dx, dy) || 1; if (k) s += Math.hypot(q[0]! - pts[k - 1]![0]!, q[1]! - pts[k - 1]![1]!);
            for (const e of [-1, 0, 1]) { const d = e * (q[3]! + 0.12); pos.push(q[0]! - (dy / l) * d, q[2]! + 0.002, -(q[1]! + (dx / l) * d)); run.push(s, e, Math.max(0, (a[2]! - c[2]!) / l)); }
            if (k) { const m = k * 3; for (const e of [0, 1]) idx.push(m - 3 + e, m + e, m - 2 + e, m - 2 + e, m + e, m + 1 + e); }
        });
        const g = geo(pos, run, idx); if (g.getAttribute('normal').getY(0) < 0) { g.setIndex([...idx].reverse()); g.computeVertexNormals(); }
        root.add(new Mesh(g, mat));
    }
    for (const q of w.ponds) {
        const g = new CircleGeometry(1, 56); g.rotateX(-Math.PI / 2); g.scale(q.rx + 0.12, 1, q.ry + 0.12); const a = g.getAttribute('position'), run = new Float32Array(a.count * 3); for (let k = 0; k < a.count; k++) run.set([a.getZ(k) * 0.8, a.getX(k) * 2.2, 0], k * 3);
        g.setAttribute('run', new BufferAttribute(run, 3)); const m = new Mesh(g, mat); m.position.set(q.x, q.up, -q.y); root.add(m);
    }
    root.traverse((o) => { if (o instanceof Mesh) { o.receiveShadow = true; o.renderOrder = 6; } });
    return root;
}
