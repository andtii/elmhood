// A lane out of doors: short mown grass in stripes on the hills sim.ts rolls the ball over, a timber edge
// round it, the cup cut down into the turf with its flag, the tee's mat and the sign.
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector2, Vector4 } from 'three';
import { outsideDist } from '../../../../../../packages/protocol/src/segment.ts';
import type { Hole, P2 } from '../../course.ts';
import { CUP_R, WALL_H, WALL_W } from '../../sim.ts';
import { heightOf, ringsOf, zonesOf } from '../floor.ts';
import { GOAL, LAKE, MILL, RAIL, SOMMAR, STORE } from '../holes.ts';
import { groundAt, PLACES } from '../land.ts';
import { oneMesh, type Models } from '../models.ts';
import { BUMP, modelMat, patch } from './mats.ts';
import { CONCRETE } from './store.ts';

const CELL = 0.05;
/** The lane's surface as squares of CELL m; its ragged rim hides under the edge's timber. */
function turf(h: Hole): BufferGeometry {
    const pos: number[] = [], nor: number[] = [], idx: number[] = [], at = new Map<string, number>(), rings = ringsOf(h), wet = zonesOf(h).flatMap((z) => (z.k === 'water' && z.box ? [z.box] : [])), xs = rings.flat().map((p) => p[0]), ys = rings.flat().map((p) => p[1]);
    const point = (i: number, j: number) => {
        const k = `${i},${j}`, had = at.get(k); if (had !== undefined) return had;
        const x = i * CELL, y = j * CELL, e = 0.01, gx = (heightOf(h, x + e, y) - heightOf(h, x - e, y)) / (2 * e), gy = (heightOf(h, x, y + e) - heightOf(h, x, y - e)) / (2 * e), q = 1 / Math.hypot(gx, gy, 1);
        pos.push(x, heightOf(h, x, y), -y); nor.push(-gx * q, q, gy * q); at.set(k, pos.length / 3 - 1); return pos.length / 3 - 1;
    };
    for (let j = Math.floor(Math.min(...ys) / CELL) - 1; j * CELL < Math.max(...ys) + CELL; j++) for (let i = Math.floor(Math.min(...xs) / CELL) - 1; i * CELL < Math.max(...xs) + CELL; i++) {
        if (!rings.some((r) => outsideDist(r, (i + 0.5) * CELL, (j + 0.5) * CELL) < 0.03)) continue;
        if (h.theme === 'lake' && (j + 0.5) * CELL > LAKE.y0 && (j + 0.5) * CELL < LAKE.y1) continue;
        if (wet.some((b) => (i + 0.5) * CELL > b[0] && (i + 0.5) * CELL < b[2] && (j + 0.5) * CELL > b[1] && (j + 0.5) * CELL < b[3])) continue;
        const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1); idx.push(a, b, c, a, c, d);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(idx); return g;
}

/** The timber round a lane: its section swept along the ring, cut where the railway crosses. */
function edging(h: Hole): BufferGeometry {
    const pos: number[] = [], idx: number[] = [], al: number[] = [], W = 0.085;
    const open = (x: number, y: number) => (h.theme === 'rail' ? Math.abs(y - RAIL.y) < 0.17 : h.theme === 'store' ? y > STORE.y0 - 0.01 && y < STORE.y1 + 0.01 : h.theme === 'football' ? Math.abs(y - GOAL.y) < 0.01 : h.theme === 'lake' ? y > LAKE.y0 && y < LAKE.y1 : h.theme === 'forest' ? Math.abs(x + 0.6) < 0.001 && ((y > 3.5 && y < 4.6) || (y > 6.9 && y < 8)) : h.theme === 'tower' && Math.abs(x) < 0.2 && y > 3 && y < 7.3);
    // inside to outside: up from the turf, over a rounded top, down into the ground
    const sect: P2[] = [[-WALL_W, -0.05], [-WALL_W, WALL_H - 0.02], [-WALL_W + 0.007, WALL_H - 0.005], [-WALL_W + 0.02, WALL_H], [W - 0.02, WALL_H], [W - 0.007, WALL_H - 0.005], [W, WALL_H - 0.02], [W, -0.16]];
    for (const ring of ringsOf(h)) {
        const pts: P2[] = [], n = ring.length; let turn = 0;
        for (let i = 0; i < n; i++) { const a = ring[i]!, b = ring[(i + 1) % n]!; turn += a[0] * b[1] - b[0] * a[1]; const m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.07)); for (let k = 0; k < m; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m]); }
        const out = turn > 0 ? 1 : -1, N = pts.length, rows: number[] = []; let s = 0;
        for (let i = 0; i <= N; i++) {
            const p = pts[i % N]!, a = pts[(i + N - 1) % N]!, b = pts[(i + 1) % N]!, u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(u[0]!, u[1]!), lv = Math.hypot(v[0]!, v[1]!);
            let n1 = [(u[1]! / lu) * out, (-u[0]! / lu) * out], n2 = [(v[1]! / lv) * out, (-v[0]! / lv) * out]; if (h.theme === 'forest') { const p1 = open((a[0] + p[0]) / 2, (a[1] + p[1]) / 2), p2 = open((b[0] + p[0]) / 2, (b[1] + p[1]) / 2); if (p1 && !p2) n1 = n2; else if (p2 && !p1) n2 = n1; /* cut straight off where the wall ends */ } let nx = n1[0]! + n2[0]!, ny = n1[1]! + n2[1]!; const l = 2 / (nx * nx + ny * ny); nx *= l; ny *= l;
            if (i) s += lu; rows.push(pos.length / 3); const z = heightOf(h, ...p);
            for (const [d, up] of sect) { pos.push(p[0] + nx * d, z + up, -(p[1] + ny * d)); al.push(s); }
        }
        for (let i = 0; i < N; i++) {
            const e = pts[(i + 1) % N]!; if (open((pts[i]![0] + e[0]) / 2, (pts[i]![1] + e[1]) / 2)) continue;
            for (let k = 0; k + 1 < sect.length; k++) { const a = rows[i]! + k, b = rows[i + 1]! + k; if (out > 0) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); }
        }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('along', new BufferAttribute(new Float32Array(al), 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

const LAWN = /* glsl */ `
    float far = length(vWorld - cameraPosition); vec2 lp = vLane;
    if (length(lp - uCup) < ${CUP_R.toFixed(3)}) discard;
    float band = smoothstep(-0.12, 0.12, sin(lp.y * 7.0)), n1 = texture2D(uNoise, lp * 0.5).r, n2 = texture2D(uNoise, lp * 3.0).a, n3 = texture2D(uNoise, lp * 14.0).b;
    diffuseColor.rgb = mix(vec3(0.105, 0.300, 0.030), vec3(0.165, 0.400, 0.050), band) * (0.86 + 0.28 * n1) * (0.88 + 0.24 * n2);`;

/** The pitch's white lines: the areas before the goal, the arc, the half-way line. */
const LINES = /* glsl */ `{ vec2 q = vec2(abs(lp.x), ${GOAL.y.toFixed(3)} - lp.y); float e = 1.0;
    if (q.y > 0.0) { vec2 a = q - vec2(0.74, 2.25), b = q - vec2(0.44, 0.95); e = min(abs(max(a.x, a.y)), abs(max(b.x, b.y))); float r = length(q - vec2(0.0, 2.05)); if (q.y > 2.25) e = min(e, abs(r - 0.46)); e = min(e, abs(q.y - 3.35)); e = min(e, abs(q.y - 0.10)); e = min(e, max(0.0, length(q - vec2(0.0, 1.55)) - 0.012)); }
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.90, 0.84) * (0.86 + 0.2 * texture2D(uNoise, lp * 6.0).b), 1.0 - smoothstep(0.011, 0.015, e)); }`;

export function makeLane(i: number, models: Models, layers: number) {
    const h = PLACES[i]!, hole = SOMMAR[i]!, root = new Group(); root.position.set(h.x, h.y, h.z); root.rotation.y = h.yaw;
    // indoors the lane is a concrete floor; what differs from lane to lane and layer to layer are numbers, so that all share a program or two
    const lawn = hole.theme === 'football' ? LAWN + LINES : LAWN, roofed = hole.theme === 'store', kind = lawn === LAWN ? 'lawn' : 'pitch', cup = 'uniform vec2 uCup, uRoof; uniform float uUp;\n#define INDOORS (vLane.y > uRoof.x && vLane.y < uRoof.y)\nuniform vec4 uBelts;\n#define BELT ((vLane.y > uBelts.x && vLane.y < uBelts.y) || (vLane.y > uBelts.z && vLane.y < uBelts.w))', head = 'uniform float uUp; varying vec2 vLane;',
        numbers = (up: number) => ({ uCup: { value: new Vector2(...hole.cup) }, uRoof: { value: roofed ? new Vector2(STORE.y0, STORE.y1) : new Vector2() }, uUp: { value: up }, uBelts: { value: hole.theme === 'mill' ? new Vector4(MILL.belts[0][1], MILL.belts[0][3], MILL.belts[1][1], MILL.belts[1][3]) : new Vector4() } }), begin = 'vLane = vec2(position.x, -position.z);', g = turf(hole);
    const base = new Mesh(g, patch(new MeshStandardMaterial({ roughness: 0.9 }), `sommar-turf-${kind}-${layers ? 1 : 0}`, { head, begin, uniforms: numbers(0), pars: `varying vec2 vLane;\n${cup}`, colour: `${lawn} diffuseColor.rgb *= mix(${layers ? '0.62' : '0.95'}, 0.95, smoothstep(2.0, 5.2, far)) * (0.85 + 0.3 * n3); if (INDOORS) ${CONCRETE('lp')}` }));
    base.receiveShadow = true; root.add(base);
    // the grass itself: layers over each other, in which fewer and fewer blades reach up
    for (let k = 1; k <= layers; k++) {
        const up = k / layers, mat = patch(new MeshStandardMaterial({ roughness: 0.75 }), `sommar-blade-${kind}`, {
            uniforms: numbers(up),
            head, begin: `vLane = vec2(position.x, -position.z); transformed.y += 0.0085 * uUp; transformed.x += 0.0022 * uUp * uUp * sin(uTime * 2.0 + position.z * 3.0);`, pars: `varying vec2 vLane;\n${cup}`,
            colour: `${lawn} { if (far > 5.5 || INDOORS || BELT) discard; vec2 c = lp * 260.0, id = floor(c); float a = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453), b = fract(a * 57.31); vec2 o = fract(c) - 0.5 - (vec2(a, b) - 0.5) * 0.5; if (a * smoothstep(5.6, 2.6, far) < uUp * 0.92 || length(o) > 0.62 - 0.38 * uUp) discard; diffuseColor.rgb *= (0.66 + 0.62 * uUp) * (0.8 + 0.4 * b); }`,
        });
        const m = new Mesh(g, mat); m.receiveShadow = true; root.add(m);
    }
    const wood = patch(new MeshStandardMaterial({ roughness: 0.55 }), 'sommar-edge', {
        head: 'attribute float along; varying float vAlong;', begin: 'vAlong = along;', pars: `varying float vAlong; float eH = 0.0; ${BUMP}`,
        colour: `float joint = abs(fract(vAlong / 1.1) - 0.5) * 1.1, beam = floor(vAlong / 1.1 + 0.5), fib = texture2D(uNoise, vec2(vAlong * 0.35 + beam * 0.37, (vWorld.x + vWorld.z) * 1.3 + vWorld.y * 5.0)).a, fin = texture2D(uNoise, vec2(vAlong * 1.2, (vWorld.x - vWorld.z) * 6.0 + vWorld.y * 11.0)).a;
            diffuseColor.rgb = mix(vec3(0.30, 0.135, 0.052), vec3(0.56, 0.30, 0.125), fib * 0.7 + fin * 0.4) * (0.86 + 0.28 * fract(beam * 0.618)); float gap = smoothstep(0.546, 0.549, joint); diffuseColor.rgb *= 1.0 - 0.8 * gap; eH = fin * 0.002 - gap * 0.004;`,
        rough: 'roughnessFactor = 0.42 + 0.25 * fib;', normal: 'normal = bumped(normal, -vViewPosition, eH, 0.8);',
    });
    const rim = new Mesh(edging(hole), wood); rim.castShadow = rim.receiveShadow = true; root.add(rim);

    // where water crosses the lane: a timber bridge under the turf, and the lane's cut ends
    for (const z of zonesOf(hole)) if (z.k === 'water' && z.box && z.box[2] <= 0) {
        const [, y0, x1, y1] = z.box, top = heightOf(hole, 0, (y0 + y1) / 2), flat = new MeshStandardMaterial({ color: '#8a6137', roughness: 0.8 });
        for (const [w, up, d, x, v] of [[-2 * x1 + 0.03, 0.05, y1 - y0 + 0.02, 0, (y0 + y1) / 2], [1.2, 0.2, 0.03, 0, y0 - 0.012], [1.2, 0.2, 0.03, 0, y1 + 0.012]] as const) { const m = new Mesh(new BoxGeometry(w, up, d), flat); m.position.set(x, top - up / 2 - 0.004, -v); m.castShadow = m.receiveShadow = true; root.add(m); }
    }

    // the cup: a white liner and its bottom, a rim of cut turf
    const [cx, cy] = hole.cup, cz = heightOf(hole, cx, cy), at = (o: Mesh | Group, y: number) => { o.position.set(cx, cz + y, -cy); root.add(o); return o; };
    const liner = new MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.4, side: DoubleSide });
    at(new Mesh(new CylinderGeometry(CUP_R, CUP_R, 0.1, 40, 1, true), liner), -0.062); at(new Mesh(new CylinderGeometry(CUP_R + 0.001, CUP_R + 0.001, 0.016, 40, 1, true), new MeshStandardMaterial({ color: '#4a3018', roughness: 1, side: DoubleSide })), -0.006);
    const floor = new Mesh(new CircleGeometry(CUP_R, 32), new MeshStandardMaterial({ color: '#8d8a80', roughness: 0.8 })); floor.rotation.x = -Math.PI / 2; at(floor, -0.11);
    const flag = new Group(), pole = new Mesh(new CylinderGeometry(0.007, 0.009, 1.45, 12), new MeshStandardMaterial({ color: '#fbfaf5', roughness: 0.35 })); pole.position.y = 0.725 - 0.1; pole.castShadow = true;
    const wave = 'float w = position.x + 0.21; transformed.z += w * 0.26 * sin(w * 13.0 - uTime * 6.5) ; transformed.y += w * 0.05 * sin(w * 8.0 - uTime * 5.0) - w * w * 0.25;';
    const cloth = new Mesh(new PlaneGeometry(0.42, 0.27, 24, 6), patch(new MeshStandardMaterial({ color: '#ff4b2e', roughness: 0.7, side: DoubleSide }), 'sommar-flag', { begin: wave, colour: 'diffuseColor.rgb *= 0.9 + 0.2 * texture2D(uNoise, vWorld.xy).r;' })); cloth.position.set(0.215, 1.18, 0); cloth.castShadow = true;
    flag.add(pole, cloth); at(flag, 0);

    // where one tees off: a woven mat let into the grass
    const mat = new Mesh(new PlaneGeometry(0.44, 0.5, 6, 6), patch(new MeshStandardMaterial({ roughness: 0.95 }), 'sommar-mat', { colour: 'vec2 wv = vWorld.xz * 60.0; float k = step(0.5, fract((floor(wv.x) + floor(wv.y)) * 0.5)); diffuseColor.rgb = mix(vec3(0.50, 0.36, 0.18), vec3(0.66, 0.50, 0.27), k) * (0.75 + 0.5 * fract(k > 0.5 ? wv.x : wv.y));' }));
    mat.rotation.x = -Math.PI / 2; { const p = mat.geometry.getAttribute('position') as BufferAttribute; for (let q = 0; q < p.count; q++) p.setZ(q, heightOf(hole, hole.tee[0] + p.getX(q), hole.tee[1] + p.getY(q)) + 0.0095); }
    mat.position.set(hole.tee[0], 0, -hole.tee[1]); mat.receiveShadow = true; root.add(mat);

    // the sign, to the right of the tee
    const sign = new Group(), post = new Mesh(oneMesh(models.things, 'sign_'), modelMat()); post.castShadow = true; sign.add(post);
    const c = document.createElement('canvas'); c.width = 768; c.height = 448; const d = c.getContext('2d')!; d.textAlign = 'center'; d.fillStyle = '#fff3d6';
    d.font = '800 210px "Schibsted Grotesk", system-ui'; d.fillText(String(hole.n), 384, 196); d.font = '700 88px "Schibsted Grotesk", system-ui'; for (let px = 86; d.measureText(hole.name).width > 700; px -= 2) d.font = `700 ${px}px "Schibsted Grotesk", system-ui`; d.fillText(hole.name, 384, 300); d.font = '400 62px "Schibsted Grotesk", system-ui'; d.fillText(`Par ${hole.par}`, 384, 388);
    const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8; const face = new Mesh(new PlaneGeometry(0.88, 0.513), new MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 })); face.position.set(0, 0.68, 0.023); sign.add(face);
    const sx = 1.42, sy = hole.theme === 'football' || hole.theme === 'garden' ? 1.0 : 2.0; sign.scale.setScalar(0.68); sign.position.set(sx, groundAt(h.x + sx, h.z - sy) - h.y, -sy); sign.rotation.y = -0.32; root.add(sign);
    return { root, flag, hole };
}
