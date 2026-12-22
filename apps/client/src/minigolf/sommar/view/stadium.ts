// Hole 4's arena: two stands under white wings with a crowd that jumps when it's a goal, floodlights, a big screen,
// boards with running light, the goal with its net, two free-kick dummies and a keeper sliding by the clock.
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from 'three';
import { circlesOf, moverAt } from '../../sim.ts';
import { heightOf } from '../floor.ts';
import { GOAL, SOMMAR, YARDS } from '../holes.ts';
import { fromHole, PLACES, rnd2 } from '../land.ts';
import { oneMesh, type Models } from '../models.ts';
import { modelMat, patch } from './mats.ts';
import { many } from './plants.ts';

const MID = 3.15, FACE = '800 {}px "Schibsted Grotesk", system-ui';

/** A picture of a canvas w × h, drawn by `paint`. */
function picture(w: number, h: number) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const d = c.getContext('2d')!, tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8; d.textAlign = 'center'; d.textBaseline = 'middle';
    return { tex, d, text(s: string, x: number, y: number, size: number, colour: string) { d.font = FACE.replace('{}', String(size)); d.fillStyle = colour; d.fillText(s, x, y); } };
}

export function makeStadium(i: number, models: Models) {
    const p = PLACES[i]!, h = SOMMAR[i]!, m = models.stadium, root = new Group(), mat = modelMat(), floor = YARDS[4]![0]!.up + 0.045; root.position.set(p.x, p.y, p.z); root.rotation.y = p.yaw;
    const put = <M extends Mesh>(o: M, x: number, y: number, z: number, turn = 0) => { o.position.set(x, z, -y); o.rotation.y = turn; o.castShadow = o.receiveShadow = true; root.add(o); return o; };
    const model = (name: string, x: number, y: number, z: number, turn = 0) => put(new Mesh(oneMesh(m, name), mat), x, y, z, turn);
    for (const turn of [0, Math.PI]) model('stand_', 0, MID, floor, turn);
    model('goal_', 0, GOAL.y - 0.02, 0); model('board_', -1.78, 7.0, floor, 0.12);
    const mast = oneMesh(m, 'mast_'); for (const [x, y, turn] of [[-3.15, 0.95, -2.3], [3.15, 0.95, 2.3], [-3.15, 5.35, -0.75], [3.15, 5.35, 0.75]] as const) put(new Mesh(mast, mat), x, y, 0.02, -turn);

    // paving under the stands and behind the goal
    const stone = patch(new MeshStandardMaterial({ roughness: 0.9 }), 'sommar-paving', { colour: `vec2 q = vWorld.xz / 0.24; vec2 e = abs(fract(q) - 0.5); float slab = fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb = vec3(0.50, 0.47, 0.42) * (0.82 + 0.2 * slab) * (0.85 + 0.3 * texture2D(uNoise, vWorld.xz * 2.0).b) * (1.0 - 0.5 * smoothstep(0.475, 0.49, max(e.x, e.y)));` });
    for (const { box: [a, b, c, d], up } of YARDS[4]!) { const o = put(new Mesh(new BoxGeometry(c - a, 0.12, d - b), stone), (a + c) / 2, (b + d) / 2, up - 0.015); o.castShadow = false; }

    // the net: from the bar back and down, and its sides
    const g = new BufferGeometry(), y0 = GOAL.y - 0.02, prof = [[0, 0.58], [0.28, 0.55], [0.74, 0.06]] as const, pos: number[] = [], uv: number[] = [], idx: number[] = []; let s = 0;
    prof.forEach(([y, z], k) => { if (k) s += Math.hypot(y - prof[k - 1]![0], z - prof[k - 1]![1]); for (const x of [-0.93, 0.93]) { pos.push(x, z, -y); uv.push(x, s); } if (k) idx.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2, k * 2 - 1, k * 2 + 1); });
    for (const x of [-0.93, 0.93]) { const at = pos.length / 3; for (const [y, z] of [...prof, [0, 0.0]] as const) { pos.push(x, z, -y); uv.push(y, z); } idx.push(at, at + 1, at + 3, at + 1, at + 2, at + 3); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals();
    const net = put(new Mesh(g, patch(new MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.6, side: DoubleSide }), 'sommar-net', { head: 'varying vec2 vNet;', begin: 'vNet = uv;', pars: 'varying vec2 vNet;',
        colour: 'vec2 n = abs(fract(mat2(0.707, 0.707, -0.707, 0.707) * vNet / 0.042) - 0.5); if (max(n.x, n.y) < 0.455) discard;' })), 0, y0, 0); net.castShadow = false;

    // boards of light along the pitch: words that run by
    const run = picture(2048, 64); run.d.fillStyle = '#06222c'; run.d.fillRect(0, 0, 2048, 64); ['HEJA ÄLMHULT', 'SOMMARBANAN', 'SIKTA PÅ KRYSSET', 'MÅL!'].forEach((t, k) => run.text(t, 256 + k * 512, 34, 46, k % 2 ? '#ffb629' : '#eafcff'));
    run.tex.wrapS = RepeatWrapping; const glow = new MeshBasicMaterial({ map: run.tex, toneMapped: false }), dark = new MeshStandardMaterial({ color: '#15191d', roughness: 0.5 });
    for (const side of [-1, 1]) {
        put(new Mesh(new BoxGeometry(0.03, 0.40, 3.5), dark), side * 1.075, MID, 0.17);
        const face = new PlaneGeometry(3.48, 0.13), q = face.getAttribute('uv') as BufferAttribute; for (let k = 0; k < q.count; k++) q.setX(k, q.getX(k) * 0.836); const o = put(new Mesh(face, glow), side * 1.058, MID, 0.298, -side * Math.PI / 2); o.castShadow = o.receiveShadow = false;
    }
    // the big screen
    const screen = picture(768, 384); let shown = '';
    const show = (a: string, b: string, back: string, ink: string) => { if (shown === a + b) return; shown = a + b; screen.d.fillStyle = back; screen.d.fillRect(0, 0, 768, 384); screen.text(a, 384, b ? 150 : 200, b ? 190 : 250, ink); if (b) screen.text(b, 384, 300, 62, ink); screen.tex.needsUpdate = true; };
    const lit = put(new Mesh(new PlaneGeometry(1.28, 0.64), new MeshBasicMaterial({ map: screen.tex, toneMapped: false })), -1.78 + 0.047 * Math.sin(-0.12), 7.0 - 0.047, floor + 1.62, 0.12); lit.castShadow = lit.receiveShadow = false;

    // the dummies and the keeper
    for (const [x, y] of circlesOf(h)) model('dummy_', x, y, heightOf(h, x, y), x < 0 ? 0.12 : -0.12);
    const keeper = model('keeper_', 0, GOAL.keeper, 0);

    // the crowd: each at a seat of its own, a few seats empty
    const uJoy = { value: 0 }, loose: Mesh[] = [], fans: { x: number; y: number; z: number; s: number; yaw: number }[][] = [[], [], [], []]; let n = 0;
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) for (let j = 0; j < 17; j++) {
        n++; if (rnd2(n, 601) < 0.2) continue; const [x, y, z] = fromHole(i, side * (1.27 + 0.34 * k), MID - 1.6 + 0.2 * j, floor + 0.30 + 0.17 * k);
        fans[Math.floor(rnd2(n, 602) * 4)]!.push({ x, y, z, s: 1.15 + 0.3 * rnd2(n, 603), yaw: p.yaw - side * Math.PI / 2 + (rnd2(n, 604) - 0.5) * 0.5 });
    }
    const jump = modelMat('-fans', `{ float o = fract(instanceMatrix[3].z * 7.31 + instanceMatrix[3].y * 3.7) * 6.283, up = max(0.0, sin(uTime * 11.0 + o)); transformed.y += uJoy * up * 0.07; transformed.x += sin(uTime * (1.3 + 0.6 * uJoy) + o) * 0.05 * transformed.y; }`, { uJoy });
    ['fanA_', 'fanB_', 'fanC_', 'fanD_'].forEach((name, k) => loose.push(...many(oneMesh(m, name), jump, fans[k]!, 1e6)));

    let joy = 0;
    return {
        root, loose,
        /** It's in: the crowd is up for a while. */
        cheer() { joy = 4; },
        update(t: number, dt: number, strokes: number) {
            joy = Math.max(0, joy - dt); uJoy.value += ((joy > 0 ? 1 : 0.06) - uJoy.value) * Math.min(1, dt * 5); run.tex.offset.x = (run.tex.offset.x + dt * 0.035) % 1;
            if (joy > 0) show('MÅL!', '', Math.floor(joy * 4) % 2 ? '#ffb629' : '#0b7a86', Math.floor(joy * 4) % 2 ? '#06222c' : '#ffffff'); else show(String(strokes), strokes === 1 ? 'SLAG' : 'SLAG · PAR ' + h.par, '#06222c', '#eafcff');
            const [x, y] = moverAt(h.movers![0]!, t) as [number, number], v = ((moverAt(h.movers![0]!, t + 0.05) as number[])[0]! - x) / 0.05;
            keeper.position.set(x, heightOf(h, x, y) + 0.012 * Math.abs(Math.sin(t * 9)) * Math.min(1, Math.abs(v) * 3), -y); keeper.rotation.z = -v * 0.28;
        },
    };
}
