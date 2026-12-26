// What stands round a football match: the painted boards, two floodlight masts whose light is the town's own lamps'
// (sky/lamps.ts), the numbers on the shirts, the keepers' gloves, and bits of grass that fly.
import { BoxGeometry, BufferGeometry, CylinderGeometry, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, Object3D, Quaternion, RepeatWrapping, SphereGeometry, Vector3, type Bone } from 'three';
import type { Court } from '@elmhood/protocol';
import type { TeamRules } from '@elmhood/sports';
import { print } from '../games/table/print.ts';
import { addLamps, lampHalos, removeLamps, type Lamp } from '../sky/lamps.ts';
import { environment } from '../sky/environment.ts';
import { joined, painted, rod } from '../world/painted.ts';
import { FB } from '../kuller/figure.ts';
import { courtPoint, outline } from './build.ts';

const FONT = 'Fredoka, Nunito, system-ui, sans-serif';
/** What the boards say: the place and what one shouts, no brand. */
const WORDS: [string, string, string][] = [
    ['HAGANÄS', '#0d5a4e', '#fff6dc'], ['HEJA HEJA!', '#ffdf55', '#14332c'], ['ÄLMHULT', '#1f56a8', '#fff6dc'], ['PASSA MERA', '#f6f1e2', '#c2342a'],
    ['BRA KÄMPAT', '#c2342a', '#fff6dc'], ['ELMHOOD', '#14332c', '#ffdf55'], ['SNYGGT MÅL!', '#f6f1e2', '#1f56a8'], ['SMÅLAND', '#5f9e3d', '#fff6dc'],
];
/** One turn of the picture round the boards (m). */
const TURN = 32;

export function boards(r: TeamRules, high: number, down: number) {
    const map = print(2048, 64, (g) => {
        g.textAlign = 'center'; g.textBaseline = 'middle';
        WORDS.forEach(([word, ground, ink], i) => {
            g.fillStyle = ground; g.fillRect(i * 256, 0, 256, 64);
            g.fillStyle = ink; g.font = `800 38px ${FONT}`; g.fillText(word, i * 256 + 128, 35, 226);
            g.globalAlpha = 0.35; g.fillRect(i * 256, 0, 3, 64); g.fillRect(i * 256 + 253, 0, 3, 64); g.globalAlpha = 1;
        });
    });
    map.wrapS = RepeatWrapping; map.anisotropy = 8;
    const T = 0.07, inner = outline(r, 0, 8), outer = outline(r, T, 8), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [];
    let along = 0;
    const quad = (p: number[][], n: number[], u: number[], v: number[], c: number) => { for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...p[k]!); nor.push(...n); uv.push(u[k]!, v[k]!); col.push(c, c, c); } };
    inner.forEach((a, i) => {
        const j = (i + 1) % inner.length, b = inner[j]!, oa = outer[i]!, ob = outer[j]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1e-6) return;
        const n = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l], u0 = along / TURN, u1 = (along + l) / TURN;
        // (the words read the right way from inside, and once more from outside)
        quad([[b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], high, a[1]], [b[0], high, b[1]]], [-n[0]!, 0, -n[2]!], [u1, u0, u0, u1], [0, 0, 1, 1], 1);
        quad([[oa[0], down, oa[1]], [ob[0], down, ob[1]], [ob[0], high, ob[1]], [oa[0], high, oa[1]]], n, [-u0, -u1, -u1, -u0], [down / high, down / high, 1, 1], 1);
        quad([[a[0], high, a[1]], [oa[0], high, oa[1]], [ob[0], high, ob[1]], [b[0], high, b[1]]], [0, 1, 0], [0.13, 0.13, 0.13, 0.13], [0.06, 0.06, 0.06, 0.06], 1.6);
        along += l;
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new Float32BufferAttribute(col, 3));
    const mat = new MeshStandardMaterial({ map, vertexColors: true, roughness: 0.5, side: 2 }), mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    return { mesh, dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); map.dispose(); } };
}

const LIGHTS = 'fotboll-match';
/** Two masts on the far side. By day they only stand there; when it gets dark the whole pitch is lit. */
export function floodlights(r: TeamRules, court: Court, floor: number, town: Object3D) {
    const root = new Group(), H = 8.2, z = -r.wid / 2 - 3.4, parts: BufferGeometry[] = [], glass: BufferGeometry[] = [], heads: Lamp[] = [];
    for (const x of [-r.len * 0.3, r.len * 0.3]) {
        parts.push(painted(rod(new Vector3(x, -1.5, z), new Vector3(x, H, z), 0.09, 8), '#7d878b'), painted(new BoxGeometry(2, 0.12, 0.12).translate(x, H, z), '#59636a'));
        for (const k of [-1, 0, 1]) {
            parts.push(painted(new BoxGeometry(0.56, 0.42, 0.14).rotateX(0.75).translate(x + k * 0.68, H + 0.1, z + 0.12), '#3d464c'));
            glass.push(painted(new BoxGeometry(0.48, 0.34, 0.02).rotateX(0.75).translate(x + k * 0.68, H + 0.05, z + 0.19), '#ffffff'));
            const p = courtPoint(court, x + k * 0.68, z + 0.2);
            heads.push({ x: p.x, y: floor + H, z: p.z, r: 1, k: 0 });
        }
    }
    const metal = new MeshLambertMaterial({ vertexColors: true }), lit = new MeshLambertMaterial({ color: '#cfd6d8', emissive: '#fff3d2', emissiveIntensity: 0 });
    const masts = new Mesh(joined(parts), metal), panes = new Mesh(joined(glass), lit), halos = lampHalos(heads);
    masts.castShadow = true;
    root.add(masts, panes);
    town.add(halos);
    // the pools overlap, so that it is even from goal to goal
    addLamps(LIGHTS, [-0.42, -0.14, 0.14, 0.42].flatMap((u) => [-0.27, 0.27].map((v) => {
        const p = courtPoint(court, r.len * u, r.wid * v);
        return { x: p.x, y: floor + H, z: p.z, r: 13, k: 0.95 };
    })));
    return {
        root,
        update() { const night = 1 - environment.daylight; lit.emissiveIntensity = 2.2 * night; halos.visible = night > 0.35; },
        dispose() { removeLamps(LIGHTS); halos.removeFromParent(); halos.geometry.dispose(); root.removeFromParent(); for (const o of [masts, panes]) { o.geometry.dispose(); o.material.dispose(); } },
    };
}

/** A number on the shirt's back and a small one on its front, bent round the body: hung on a figure's bones. */
export function dressing(kits: readonly { shirt: string }[]) {
    const map = print(512, 64, (g) => {
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 58px ${FONT}`; g.fillStyle = '#fff'; g.strokeStyle = '#0005'; g.lineWidth = 3;
        [1, 7, 10, 23, 4, 18, 9, 11].forEach((n, i) => { g.strokeText(String(n), i * 64 + 32, 35, 58); g.fillText(String(n), i * 64 + 32, 35, 58); });
    }), order = [1, 7, 10, 23, 4, 18, 9, 11];
    const ink = [new MeshLambertMaterial({ map, transparent: true, color: '#ffffff', emissive: '#555555' }), new MeshLambertMaterial({ map, transparent: true, color: '#1f3a8a' })];
    for (const m of ink) m.defines = { ...m.defines, NO_WEATHER: '' };
    const patch = (cell: number, back: boolean) => {
        const w = back ? 1.15 : 0.55, h = back ? 0.34 : 0.17, g = new CylinderGeometry(0.262, 0.262, h, 8, 1, true, -w / 2, w), uv = g.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) uv.setX(i, (cell + uv.getX(i)) / 8);
        g.scale(1, 1, 0.88).translate(back ? 0 : 0.08, back ? 0.62 : 0.74, 0);
        return back ? g : g.translate(-0.08, 0, 0).rotateY(Math.PI - 0.38);
    };
    const made: BufferGeometry[] = [], glove = new SphereGeometry(0.1, 10, 8).scale(0.9, 1.15, 0.9), gloves = kits.map((_, t) => new MeshLambertMaterial({ color: t ? '#6fe0ff' : '#b8ff4a', emissive: '#222222' }));
    return {
        /** `t`: its side; `n`: its number. */
        number(bones: readonly Bone[], t: number, n: number) {
            const cell = Math.max(0, order.indexOf(n));
            for (const back of [true, false]) { const g = patch(cell, back); made.push(g); bones[FB.body]!.add(new Mesh(g, ink[t]!)); }
        },
        gloves(bones: readonly Bone[], t: number) { for (const h of [FB.handL, FB.handR]) bones[h]!.add(new Mesh(glove, gloves[t]!)); },
        dispose() { for (const g of made) g.dispose(); glove.dispose(); map.dispose(); for (const m of [...ink, ...gloves]) m.dispose(); },
    };
}

/** Tufts of grass torn up by a kick or a slide. */
export function tufts(most = 40) {
    const geo = new BoxGeometry(0.075, 0.014, 0.022), mat = new MeshLambertMaterial({ color: '#4f9c35' }), mesh = new InstancedMesh(geo, mat, most);
    mesh.frustumCulled = false; mesh.count = 0;
    const bits: { p: Vector3; v: Vector3; life: number; spin: number }[] = [], m = new Matrix4(), q = new Quaternion(), e = new Euler(), one = new Vector3(1, 1, 1);
    return {
        mesh,
        throw(x: number, y: number, vx: number, vy: number, n: number) {
            for (let i = 0; i < n; i++) {
                if (bits.length >= most) bits.shift();
                const a = Math.random() * 6.283, s = 0.4 + Math.random() * 1.3;
                bits.push({ p: new Vector3(x, 0.05, y), v: new Vector3(vx * 0.16 + Math.cos(a) * s, 1.3 + Math.random() * 1.9, vy * 0.16 + Math.sin(a) * s), life: 0.75, spin: Math.random() * 9 });
            }
        },
        update(dt: number) {
            for (let i = bits.length - 1; i >= 0; i--) {
                const b = bits[i]!;
                b.life -= dt; b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt);
                if (b.life <= 0 || b.p.y < 0.01) bits.splice(i, 1);
            }
            bits.forEach((b, i) => mesh.setMatrixAt(i, m.compose(b.p, q.setFromEuler(e.set(b.life * b.spin, b.spin, b.life * 7)), one)));
            mesh.count = bits.length; mesh.visible = bits.length > 0;
            mesh.instanceMatrix.needsUpdate = true;
        },
        dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); mesh.dispose(); },
    };
}
