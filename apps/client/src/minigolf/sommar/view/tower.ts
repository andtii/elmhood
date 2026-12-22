// Hole 2's water tower: Älmhult's own, a seventeenth of its size, standing in its pond, with the gate the ball
// goes in by, the pipe it comes out of, and spouts that keep the brooks running.
import { CanvasTexture, CircleGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three';
import { heightOf } from '../floor.ts';
import { SOMMAR } from '../holes.ts';
import { PLACES, rnd2 } from '../land.ts';
import { oneMesh, type Models } from '../models.ts';
import { modelMat } from './mats.ts';
import { makePuffs } from './steam.ts';
import { flowMat, geo } from './water.ts';

/** One figure of the band, as on the real one (the town tile's landmark.ts): blue, arms and legs spread, over an orange sun on yellow. */
function paint(c: CanvasRenderingContext2D, W: number, H: number) {
    const X = (u: number) => (u + 0.5) * W, Y = (v: number) => (1 - v) * H, at = (q: number[]) => q.map((n, i) => (i % 2 ? Y(n) : X(n))) as [number, number, number, number, number, number];
    const shape = (col: string, from: number[], ...to: number[][]) => { c.fillStyle = col; c.beginPath(); c.moveTo(X(from[0]!), Y(from[1]!)); for (const q of to) if (q.length === 6) c.bezierCurveTo(...at(q)); else c.lineTo(X(q[0]!), Y(q[1]!)); c.fill(); };
    const round = (col: string, u: number, v: number, r: number) => { c.fillStyle = col; c.beginPath(); c.arc(X(u), Y(v), r * W, 0, 7); c.fill(); };
    const YELLOW = '#e3a93a', SUN = '#d2622f', BLUE = '#2f7bdc';
    c.fillStyle = YELLOW; c.fillRect(0, 0, W, H); round(SUN, -0.02, 0.57, 0.33);
    for (const s of [-1, 1]) shape(BLUE, [s * 0.35, 1.02], [s * 0.31, 0.8, s * 0.2, 0.66, s * 0.04, 0.62], [s * 0.02, 0.46], [s * 0.22, 0.52, s * 0.42, 0.7, s * 0.5, 0.94], [s * 0.52, 1.02]);
    shape(BLUE, [-0.02, 1.02], [-0.02, 0.85, -0.08, 0.7, -0.13, 0.56], [0.13, 0.56], [0.1, 0.7, 0.05, 0.85, 0.055, 1.02]);
    shape(BLUE, [-0.13, 0.6], [-0.1, 0.5, -0.1, 0.46, -0.13, 0.42], [-0.26, 0.36, -0.44, 0.24, -0.53, -0.02], [-0.3, -0.02], [-0.29, 0.1, -0.22, 0.16, -0.16, 0.17], [-0.12, 0.17, -0.1, 0.1, -0.095, -0.02], [0.32, -0.02], [0.28, 0.2, 0.2, 0.32, 0.12, 0.42], [0.1, 0.46, 0.1, 0.5, 0.13, 0.6]);
    c.strokeStyle = '#74c7ad'; c.lineWidth = W * 0.022; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(0.335), Y(0.33)); c.quadraticCurveTo(X(0.33), Y(0.23), X(0.275), Y(0.17)); c.stroke();
    for (let i = 0, w = W / 16; i < 16; i++) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(i * w, 0, w * 0.1, H); c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(i * w + w * 0.1, 0, w * 0.3, H); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(i * w + w * 0.6, 0, w * 0.2, H); }
}

export function makeTower(i: number, models: Models) {
    const p = PLACES[i]!, h = SOMMAR[i]!, root = new Group(), mat = modelMat(); root.position.set(p.x, p.y, p.z); root.rotation.y = p.yaw;
    const put = (m: Mesh, x: number, y: number, up: number, turn = 0) => { m.position.set(x, up, -y); m.rotation.y = turn; m.castShadow = m.receiveShadow = true; root.add(m); return m; };
    const foot = 0.24, gate = oneMesh(models.tower, 'gate_');
    put(new Mesh(oneMesh(models.tower, 'tower_'), mat), 0, 4.3, foot);
    const c = document.createElement('canvas'); c.width = 910; c.height = 1024; paint(c.getContext('2d')!, c.width, c.height);
    const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; tex.wrapS = RepeatWrapping; tex.repeat.x = 8; tex.anisotropy = 8;
    put(new Mesh(new CylinderGeometry(0.4806, 0.4806, 0.414, 96, 1, true), new MeshStandardMaterial({ map: tex, roughness: 0.5 })), 0, 4.3, foot + 2.382);
    put(new Mesh(gate, mat), 0, 3.86, heightOf(h, 0, 3.8)); put(new Mesh(gate, mat), 0, 7.13, heightOf(h, 0, 7.2), Math.PI);
    put(new Mesh(new CircleGeometry(0.18, 40), new MeshBasicMaterial({ color: '#0b0e10' })), 0, 7.112, heightOf(h, 0, 7.2) + 0.1, Math.PI).castShadow = false;   // dark in there

    // the spouts: water arching out and down into the pond
    const spray = makePuffs(90, 0.9, 0.02, 0.15, 0.22, 0.5), ends: Vector3[] = [], up = 1.02, level = 0.17, jet = flowMat('jet', 0.75), T = Math.sqrt((2 * (foot + up - 0.03 - level)) / 9.81), out = 0.95;
    for (const a of [1.22, -1.22, 2.6]) {   // from the side towards the tee, round: both sides, and the back
        put(new Mesh(oneMesh(models.tower, 'spout_'), mat), 0, 4.3, foot + up, a);
        const sx = Math.sin(a), sz = Math.cos(a), pos: number[] = [], run: number[] = [], idx: number[] = [], N = 18, S = 8;
        for (let k = 0; k <= N; k++) { const t = (k / N) * T, r = 0.565 + out * t, y = foot + up - 0.03 - 4.905 * t * t, w = 0.024 + 0.012 * (k / N); for (let q = 0; q <= S; q++) { const b = (q / S) * 6.2832, e = Math.cos(b) * w; pos.push(sx * r + sz * e + sx * Math.sin(b) * w, y, -4.3 + sz * r - sx * e + sz * Math.sin(b) * w); run.push(k * 0.06, q / S, 0.42); } }
        for (let k = 0; k < N; k++) for (let q = 0; q < S; q++) { const m = k * (S + 1) + q, n = m + S + 1; idx.push(m, m + 1, n, n, m + 1, n + 1); }
        const m = new Mesh(geo(pos, run, idx), jet); m.renderOrder = 8; root.add(m);
        const r = 0.565 + out * T; ends.push(new Vector3(sx * r, level + 0.02, -4.3 + sz * r));
    }
    let due = 0, n = 0; const at = new Vector3(); root.updateMatrixWorld(true);
    return { root, spray: spray.mesh, update(dt: number) { due += Math.min(dt, 0.1) * 70; while (due > 1) { due -= 1; n++; at.copy(ends[n % 3]!).applyMatrix4(root.matrixWorld); spray.puff(at, (rnd2(n, 1) - 0.5) * 0.5, 0.25 + 0.35 * rnd2(n, 2), (rnd2(n, 3) - 0.5) * 0.5, rnd2(n, 4)); } } };
}
