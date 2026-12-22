// Hole 5's garden: three giant flowers over the winding lane, which open one after another as in Linnaeus's flower
// clock (their petals fold in over the gate when it's shut), beds along the lane, a cottage under turf, butterflies.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import { heightOf } from '../floor.ts';
import { BED, beside, GARDEN, SOMMAR, winding, YARDS } from '../holes.ts';
import { fromHole, groundAt, PLACES, rnd2, smooth } from '../land.ts';
import { oneMesh, type Models } from '../models.ts';
import { modelMat, patch } from './mats.ts';
import { many } from './plants.ts';

/** The flowers in their order: how many petals and how long, their colours at the foot, the middle and the tip, and what they are called. */
const KINDS = [
    { petal: 'petalA', anther: 'antherA', n: 15, long: 0.62, foot: [0.95, 0.80, 0.45], mid: [0.93, 0.88, 0.86], tip: [0.90, 0.48, 0.62], name: 'Vit näckros', latin: 'Nymphaea alba' },
    { petal: 'petalB', anther: 'antherB', n: 7, long: 0.60, foot: [0.98, 0.72, 0.06], mid: [0.96, 0.24, 0.02], tip: [1.00, 0.42, 0.06], name: 'Sibirisk vallmo', latin: 'Papaver nudicaule' },
    { petal: 'petalC', anther: 'antherC', n: 15, long: 0.60, foot: [0.62, 0.70, 0.98], mid: [0.10, 0.22, 0.86], tip: [0.22, 0.42, 0.98], name: 'Cikoria', latin: 'Cichorium intybus' },
] as const;
/** The calyx's half width and height (m), and the middle the petals fold in towards. */
const ARCH = { w: 0.72, h: 0.54, mid: 0.06 };

/** How far a flower is shut at clock t: 1 all the while the ball bounces off it. */
function shutAt(i: number, t: number): number {
    const { period, shut, next } = GARDEN, q = (((t - i * next) % period) + period) % period;
    return q < shut ? 1 : Math.max(1 - smooth(shut, shut + 0.8, q), smooth(period - 0.7, period, q));
}

export function makeGarden(i: number, models: Models) {
    const p = PLACES[i]!, h = SOMMAR[i]!, m = models.garden, root = new Group(), mat = modelMat(), loose: Mesh[] = []; root.position.set(p.x, p.y, p.z); root.rotation.y = p.yaw;
    const ground = (x: number, y: number) => { const [wx, , wz] = fromHole(i, x, y); return groundAt(wx, wz) - p.y; };
    const model = (name: string, x: number, y: number, z: number, turn = 0, size = 1) => { const o = new Mesh(oneMesh(m, name), mat); o.position.set(x, z, -y); o.rotation.y = turn; o.scale.setScalar(size); o.castShadow = o.receiveShadow = true; root.add(o); return o; };

    // ---- the flowers over the lane
    const M = new Matrix4(), foot = new Vector3(), out = new Vector3(), up = new Vector3(), face = new Vector3(), side = new Vector3();
    const flowers = KINDS.map((k, n) => {
        const y = GARDEN.flowers[n]!, { x, lean } = winding(y), at = new Group(); at.position.set(x, heightOf(h, x, y), -y); at.rotation.y = -Math.atan(lean); root.add(at);
        const stem = modelMat('-stem'); stem.transparent = true;
        for (const name of ['arch_', k.anther]) { const o = new Mesh(oneMesh(m, name), stem); o.castShadow = o.receiveShadow = true; at.add(o); }
        const petals = new InstancedMesh(oneMesh(m, k.petal), patch(new MeshStandardMaterial({ roughness: 0.5, side: DoubleSide, transparent: true }), 'sommar-petal', {
            uniforms: { uFoot: { value: new Vector3(...k.foot) }, uMid: { value: new Vector3(...k.mid) }, uTip: { value: new Vector3(...k.tip) }, uKind: { value: n + 0.3 } },
            head: 'varying vec3 vPetal;', begin: 'vPetal = position;', pars: 'varying vec3 vPetal; uniform vec3 uFoot, uMid, uTip; uniform float uKind;',
            colour: `float along = clamp(vPetal.y, 0.0, 1.0), vein = texture2D(uNoise, vec2(vPetal.x * 5.0 / (0.35 + along), along * 0.22 + uKind)).b;
                diffuseColor.rgb = mix(mix(uFoot, uMid, smoothstep(0.02, 0.34, along)), uTip, smoothstep(0.62, 1.05, along)); diffuseColor.rgb *= (0.80 + 0.32 * vein) * (0.88 + 0.12 * smoothstep(0.0, 0.03, abs(vPetal.x)));`,
            emissive: 'totalEmissiveRadiance += diffuseColor.rgb * 0.10;',   // the light through a thin petal
        }), k.n); petals.castShadow = petals.receiveShadow = true; petals.frustumCulled = false; at.add(petals);
        // its label, as in a botanical garden
        const c = document.createElement('canvas'); c.width = 512; c.height = 256; const d = c.getContext('2d')!; d.fillStyle = '#f7f4ea'; d.fillRect(0, 0, 512, 256); d.strokeStyle = '#2c4a2a'; d.lineWidth = 8; d.strokeRect(12, 12, 488, 232); d.fillStyle = '#22331f'; d.textAlign = 'center';
        d.font = 'italic 400 54px Georgia, serif'; d.fillText(k.latin, 256, 112); d.font = '700 50px "Schibsted Grotesk", system-ui'; d.fillText(k.name, 256, 188);
        const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8;
        const s = n % 2 ? 1 : -1, [lx, ly] = beside(s * (BED.to + 0.12), y - 0.5, y - 0.4)[0]!, sign = new Mesh(new PlaneGeometry(0.42, 0.21), new MeshStandardMaterial({ map: tex, roughness: 0.4, side: DoubleSide })); sign.position.set(lx, ground(lx, ly) + 0.40, -ly); sign.rotation.set(-0.35, -s * 0.35, 0, 'YXZ'); sign.castShadow = true;
        const stake = new Mesh(new PlaneGeometry(0.018, 0.42), new MeshStandardMaterial({ color: '#59615a', roughness: 0.5, side: DoubleSide })); stake.position.set(lx, ground(lx, ly) + 0.19, -ly - 0.012); stake.rotation.y = -s * 0.35; root.add(sign, stake);
        return { petals, stem, y, ...k };
    });
    const fold = (f: (typeof flowers)[number], shut: number, breath: number) => {
        for (let j = 0; j < f.n; j++) {
            // from the calyx outwards (open, leaning to whoever comes) over towards one and in to the middle (shut)
            const a = ((8 + (164 * (j + 0.5)) / f.n) * Math.PI) / 180, late = Math.min(1, Math.max(0, shut * 1.25 - 0.25 * (((j * 7) % f.n) / f.n))), turn = 0.38 + breath * 0.05 * Math.sin(j * 2.1) + late * 2.56, back = j % 2 ? 0.02 : 0;
            foot.set(Math.cos(a) * ARCH.w, Math.sin(a) * ARCH.h - 0.01, 0.01 - back); out.set(foot.x, foot.y - ARCH.mid, 0); const far = out.length(); out.divideScalar(far);
            up.copy(out).multiplyScalar(Math.cos(turn)); up.z += Math.sin(turn); face.copy(out).multiplyScalar(-Math.sin(turn)); face.z += Math.cos(turn); side.crossVectors(up, face);
            const long = f.long * (0.94 + 0.12 * rnd2(j, 701)) * (1 - late) + (far + 0.03) * late, wide = f.long * (1 - late) + Math.min(f.long, 0.52) * late;
            M.makeBasis(side.multiplyScalar(wide), up.multiplyScalar(long), face.multiplyScalar(wide)).setPosition(foot); f.petals.setMatrixAt(j, M);
        }
        f.petals.instanceMatrix.needsUpdate = true;
    };

    // ---- the beds: dark soil along both sides, a brick edge, and rows of flowers
    const soil = patch(new MeshStandardMaterial({ roughness: 1 }), 'sommar-bed', { head: 'attribute vec2 bed; varying vec2 vBed;', begin: 'vBed = bed;', pars: 'varying vec2 vBed;',
        colour: `float e1 = texture2D(uNoise, vWorld.xz * 1.7).r, e2 = texture2D(uNoise, vWorld.xz * 8.0).b, brick = step(0.5, abs(vBed.x)), cut = smoothstep(0.44, 0.48, abs(fract(vBed.y / 0.14) - 0.5));
            diffuseColor.rgb = mix(vec3(0.085, 0.050, 0.030) * (0.6 + 0.9 * e2) * (0.75 + 0.5 * e1), mix(vec3(0.42, 0.15, 0.085), vec3(0.55, 0.25, 0.14), fract(floor(vBed.y / 0.14 + 0.5) * 0.618)) * (0.7 + 0.5 * e2) * (1.0 - 0.6 * cut), brick);` });
    const spots: Record<string, { x: number; y: number; z: number; s: number; yaw: number }[]> = { tulip_: [], lavender_: [], daisy_: [], gold_: [] }, order = ['lavender_', 'daisy_', 'tulip_', 'gold_'];
    for (const s of [-1, 1]) {
        const { from, to, y0, y1 } = BED, rows = [[from, 0, 1], [from, 0.035, 1], [from + 0.05, 0.035, 1], [from + 0.05, 0.022, 0], [(from + to) / 2, 0.045, 0], [to - 0.05, 0.022, 0], [to - 0.05, 0.035, 1], [to, 0.035, 1], [to, -0.03, 1]] as const;
        const lines = rows.map(([off]) => beside(s * off, y0, y1)), pos: number[] = [], bed: number[] = [], idx: number[] = [], n = rows.length;
        for (let k = 0; k < lines[0]!.length; k++) rows.forEach(([, z, brick], r) => { const [x, y] = lines[r]![k]!; pos.push(x, ground(x, y) + z, -y); bed.push(brick, y0 + k * 0.1); if (k && r) { const a = k * n + r, b = a - n; if (s > 0) idx.push(b - 1, b, a, b - 1, a, a - 1); else idx.push(b - 1, a, b, b - 1, a - 1, a); } });
        const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('bed', new BufferAttribute(new Float32Array(bed), 2)); g.setIndex(idx); g.computeVertexNormals(); const o = new Mesh(g, soil); o.receiveShadow = true; root.add(o);
        for (let k = 0; k < 430; k++) {
            const u = rnd2(k, 710 + s), y = y0 + 0.1 + (y1 - y0 - 0.2) * rnd2(k, 720 + s), off = from + 0.09 + (to - from - 0.18) * u; if (GARDEN.flowers.some((f) => Math.abs(y - f) < 0.16)) continue;
            const [x, v] = beside(s * off, y, y)[0]!, patchNo = Math.floor((y - y0) / 0.62 + (s > 0 ? 0 : 1.5)), name = order[(patchNo * 3 + (u > 0.55 ? 1 : 0)) % 4]!, [wx, wy, wz] = fromHole(i, x, v, ground(x, v) + 0.03);
            spots[name]!.push({ x: wx, y: wy, z: wz, s: (name === 'gold_' ? 1.05 : 0.95) + 0.45 * rnd2(k, 730 + s), yaw: rnd2(k, 740 + s) * 6.28 });
        }
    }
    const sway = modelMat('-bed', '{ vec3 at = instanceMatrix[3].xyz; transformed.x += position.y * 0.10 * sin(uTime * 1.6 + at.x * 1.1 + at.z * 0.7); }');
    for (const [name, l] of Object.entries(spots)) loose.push(...many(oneMesh(m, name), sway, l, 1e6));

    // ---- the cottage, the sundial and the watering can
    const plot = YARDS[5]![0]!, cx = (plot.box[0] + plot.box[2]) / 2, cy = (plot.box[1] + plot.box[3]) / 2; model('cot_', cx, cy, plot.up - 0.02, 0.5, 1.12);
    // flowers have seeded themselves on its roof
    const roof: typeof spots[string] = []; for (let k = 0; k < 70; k++) {
        const u = (rnd2(k, 790) - 0.5) * 1.4, v = rnd2(k, 791) * 0.36 + 0.02, side = k % 2 ? 1 : -1, c = Math.cos(0.5), s = Math.sin(0.5), a = u * 1.12, b = side * v * 1.12; if (Math.abs(u - 0.3) < 0.14 && v < 0.16) continue;
        const [x, y, z] = fromHole(i, cx + a * c - b * s, cy + a * s + b * c, plot.up - 0.02 + (1.035 - v * 0.824) * 1.12 - 0.115); roof.push({ x, y, z, s: 0.7 + 0.4 * rnd2(k, 792), yaw: k });
    }
    loose.push(...many(oneMesh(m, 'daisy_'), sway, roof.filter((_, k) => k % 3), 1e6), ...many(oneMesh(m, 'gold_'), sway, roof.filter((_, k) => !(k % 3)), 1e6));
    model('dial_', 1.75, 7.0, ground(1.75, 7.0), 0.3); model('can_', -1.35, 1.35, ground(-1.35, 1.35), -0.5, 1.1);

    // ---- butterflies and bumblebees over the beds
    const air = (name: string, n: number, seed: number, move: string, size: number) => {
        const l = Array.from({ length: n }, (_, k) => { const y = BED.y0 + 0.4 + (BED.y1 - BED.y0 - 0.8) * rnd2(k, seed), s = rnd2(k, seed + 1) < 0.5 ? -1 : 1, [x, v] = beside(s * (0.95 + 0.3 * rnd2(k, seed + 2)), y, y)[0]!, [wx, wy, wz] = fromHole(i, x, v, ground(x, v) + 0.34 + 0.25 * rnd2(k, seed + 3)); return { x: wx, y: wy, z: wz, s: size * (0.85 + 0.4 * rnd2(k, seed + 4)), yaw: rnd2(k, seed + 5) * 6.28 }; });
        for (const o of many(oneMesh(m, name), modelMat(`-${name}`, move), l, 1e6)) { o.frustumCulled = false; loose.push(o); }
    };
    const ROAM = 'float o = fract(instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 5.3) * 6.283, w = uTime * 0.7 + o;';
    for (const [k, name] of ['flyA_', 'flyB_'].entries()) air(name, 7, 750 + k * 10, `{ ${ROAM} transformed.y += abs(position.x) * 1.5 * sin(uTime * 17.0 + o * 5.0); transformed.xyz += vec3(sin(w) * 0.30, 0.07 * sin(w * 2.7) + 0.03 * sin(uTime * 6.0 + o), cos(w * 1.3) * 0.26); }`, 1.7);
    air('bee_', 6, 780, `{ ${ROAM} if (abs(position.x) > 0.026) transformed.y += abs(position.x) * 0.8 * sin(uTime * 90.0); transformed.xyz += vec3(sin(w * 1.4) * 0.2, 0.04 * sin(w * 3.1), cos(w) * 0.2); }`, 1.35);

    return {
        root, loose,
        /** `ball`: how far up this lane the ball is, null when one plays elsewhere: a flower between it and the camera is seen through. */
        update(t: number, dt: number, ball: number | null) {
            flowers.forEach((f, n) => {
                fold(f, shutAt(n, t), Math.sin(t * 1.3 + n)); const past = ball === null ? 0 : ball - f.y, see = past > 0.1 && past < 2.9 ? 0.16 : 1;
                for (const look of [f.petals.material as MeshStandardMaterial, f.stem]) { look.opacity += (see - look.opacity) * Math.min(1, dt * 7); look.depthWrite = look.opacity > 0.9; }
            });
        },
    };
}
