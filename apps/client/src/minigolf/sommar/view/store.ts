// Hole 3's store: a big blue box with nothing written on it, its car park and its loading yard. Its doors slide by
// the clock, belts run through it, and while the ball is in there its walls and roof are cut away, as in a model.
import { BoxGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Plane, PlaneGeometry, Vector3 } from 'three';
import { zonesOf } from '../floor.ts';
import { SOMMAR, STORE, YARDS } from '../holes.ts';
import { fromHole, PLACES } from '../land.ts';
import { oneMesh, type Models } from '../models.ts';
import { modelMat, patch } from './mats.ts';
import { many } from './plants.ts';

const TOP = 1.75, LOW = 0.3;

/** A conveyor's rubber, with arrows running the way it pushes. */
export function beltMat(ax: number, ay: number): MeshStandardMaterial {
    const l = Math.hypot(ax, ay), dir = `vec2(${(ax / l).toFixed(4)}, ${(ay / l).toFixed(4)})`;
    return patch(new MeshStandardMaterial({ roughness: 0.75 }), `sommar-belt-${dir}`, {
        head: 'varying vec2 vBelt;', begin: 'vBelt = vec2(position.x, -position.z);', pars: 'varying vec2 vBelt;',
        colour: `vec2 dir = ${dir}; float s = dot(vBelt, dir), o = vBelt.x * dir.y - vBelt.y * dir.x, e = abs(fract(o / 0.42) - 0.5) * 0.42, run = fract((s + e * 0.9 - uTime * 0.55) / 0.34) * 0.34;
            float rib = 0.75 + 0.25 * smoothstep(0.2, 0.5, abs(fract((s - uTime * 0.55) * 34.0) - 0.5)); diffuseColor.rgb = vec3(0.035, 0.037, 0.042) * rib * (0.8 + 0.4 * texture2D(uNoise, vBelt * 4.0).b);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.60, 0.05), step(run, 0.075) * step(e, 0.135));`,
    });
}

export function makeStore(i: number, models: Models) {
    const p = PLACES[i]!, h = SOMMAR[i]!, m = models.store, root = new Group(), mat = modelMat(), cut = modelMat(), { y0, y1, half, up } = STORE; root.position.set(p.x, p.y, p.z); root.rotation.y = p.yaw;
    const plane = new Plane(new Vector3(0, -1, 0), p.y + up + TOP); cut.clippingPlanes = [plane]; cut.clipShadows = true; cut.side = DoubleSide;
    const put = <M extends Mesh>(o: M, x: number, y: number, z: number, turn = 0) => { o.position.set(x, z, -y); o.rotation.y = turn; o.castShadow = o.receiveShadow = true; root.add(o); return o; };
    for (const n of ['shell_', 'portal_', 'shop_', 'dock_']) put(new Mesh(oneMesh(m, n), cut), 0, y0, up);
    const leaf = oneMesh(m, 'leaf_'), doors = [-1, 1].map((s) => ({ s, o: put(new Mesh(leaf, cut), 0, STORE.door, up) }));

    // the floors: ground concrete in the store, asphalt with its lines outside
    const floor = patch(new MeshStandardMaterial({ roughness: 0.45 }), 'sommar-concrete', { colour: CONCRETE('vWorld.xz') });
    const flat = (w: number, d: number, x: number, y: number, z: number, material: MeshStandardMaterial) => { const g = new PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); const o = put(new Mesh(g, material), x, y, z); o.castShadow = false; return o; };
    flat(half * 2 - 0.06, y1 - y0 - 0.06, 0, (y0 + y1) / 2, up - 0.006, floor);
    const kerb = new MeshStandardMaterial({ color: '#b9b4a8', roughness: 0.9 });
    for (const [k, yard] of YARDS[3]!.entries()) {
        if (!yard.paved) continue; const [a, b, c, d] = yard.box, w = c - a, l = d - b, z = yard.up + 0.045;
        const tar = patch(new MeshStandardMaterial({ roughness: 0.93 }), `sommar-tar-${k}`, {
            head: 'varying vec2 vYard;', begin: 'vYard = position.xz;', pars: 'varying vec2 vYard;',
            colour: `float t1 = texture2D(uNoise, vWorld.xz * 6.0).b, t2 = texture2D(uNoise, vWorld.xz * 0.4).r; diffuseColor.rgb = vec3(0.060, 0.062, 0.066) * (0.7 + 0.6 * t1) * (0.75 + 0.5 * t2);
                ${k === 0 ? `vec2 q = vYard + vec2(${(w / 2).toFixed(3)}, ${(l / 2).toFixed(3)}); float bay = abs(fract(q.x / 0.417) - 0.5) * 0.417; float row = step(q.y, 0.86) + step(${(l - 0.86).toFixed(3)}, q.y);
                float white = row * step(0.1995, bay); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75), white * (0.65 + 0.35 * t1));` : ''}`,
        });
        flat(w, l, (a + c) / 2, (b + d) / 2, z, tar);
        for (const [kw, kd, x, y] of [[w + 0.1, 0.05, (a + c) / 2, b - 0.025], [w + 0.1, 0.05, (a + c) / 2, d + 0.025], [0.05, l, a - 0.025, (b + d) / 2], [0.05, l, c + 0.025, (b + d) / 2]] as const) if (!(k === 1 && y < y1 + 0.1)) put(new Mesh(new BoxGeometry(kw, 0.09, kd), kerb), x, y, z - 0.02);
    }

    // what keeps the ball on its way in there: steel kerbs, and flat packs on their rack across it
    const steel = new MeshStandardMaterial({ color: '#f0b310', roughness: 0.4 });
    const rail = (xa: number, ya: number, xb: number, yb: number) => put(new Mesh(new BoxGeometry(Math.abs(xb - xa) + 0.08, 0.11, Math.abs(yb - ya) + 0.08), steel), (xa + xb) / 2, (ya + yb) / 2, up + 0.055);
    rail(-1.15, y0 + 0.11, -1.15, y1 - 0.11); rail(1.15, y0 + 0.11, 1.15, y1 - 0.02); rail(-1.11, y1 - 0.11, STORE.out[0], y1 - 0.11); rail(-1.11, y0 + 0.11, -0.64, y0 + 0.11); rail(0.64, y0 + 0.11, 1.11, y0 + 0.11);
    const [rx, ry] = STORE.rack; put(new Mesh(oneMesh(m, 'low_'), mat), (rx + 1.15) / 2, ry, up).scale.x = (1.15 - rx) / 1.35;

    // the belts: rubber with arrows running the way it pushes, between steel sills
    const sill = new MeshStandardMaterial({ color: '#9aa0a5', roughness: 0.35, metalness: 0.7 });
    for (const z of zonesOf(h)) if (z.k === 'boost') {
        const [a, b, c, d] = z.box;
        flat(c - a - 0.08, d - b, (a + c) / 2, (b + d) / 2, up + 0.004, beltMat(z.ax, z.ay));
        for (const y of [b, d]) put(new Mesh(new BoxGeometry(c - a - 0.08, 0.006, 0.035), sill), (a + c) / 2, y, up + 0.003);
    }

    // racks along both sides, parcels, trolleys, cars and lamps
    const spots = (l: readonly (readonly [number, number, number])[], z: (x: number, y: number) => number, s = 1) => l.map(([x, y, yaw]) => { const [wx, wy, wz] = fromHole(i, x, y, z(x, y)); return { x: wx, y: wy, z: wz, s, yaw }; });
    const loose: Mesh[] = [], add = (name: string, l: readonly (readonly [number, number, number])[], z: (x: number, y: number) => number, s = 1) => loose.push(...many(oneMesh(m, name), mat, spots(l, z, s), 1e6));
    const Q = Math.PI / 2, side = [3.78, 4.75, 5.72], inside = () => up - 0.004, lot = YARDS[3]![0]!, tar = () => lot.up + 0.046;
    add('rack_', side.flatMap((y, k) => [[-1.42, y, Q], [1.42, y, -Q], [-2.2, y, k === 1 ? -Q : Q], [2.2, y, k === 1 ? Q : -Q]] as const), inside);
    add('pallet_', [[-1.81, 3.55, 0.1], [1.81, 5.9, 1.5], [1.82, 3.6, 0]], inside); add('pallet_', [[-2.1, 7.5, 0.2], [-1.35, 7.7, 1.2]], () => YARDS[3]![1]!.up + 0.046);
    add('cart_', [[-1.81, 4.4, 0.3], [1.80, 4.8, 3]], inside); add('cart_', [0, 1, 2, 3].map((k) => [-1.55 - k * 0.24, 2.78, 0.04 * k] as const), () => 0.10);
    const bay = (k: number) => lot.box[0] + 0.417 * (k + 0.5), far = lot.box[3] - 0.42, near = lot.box[1] + 0.42;
    const cars = { carA: [[bay(1), far, 0], [bay(5), near, Math.PI]], carB: [[bay(2), far, Math.PI], [bay(6), far, 0.03], [bay(1), near, 0]], carC: [[bay(4), far, 0.02], [bay(3), near, Math.PI]] } as const;
    for (const [n, l] of Object.entries(cars)) add(n, l, tar); add('car_', Object.values(cars).flat() as unknown as [number, number, number][], tar);
    add('lamp_', [[bay(0) - 0.1, (near + far) / 2, 0], [bay(8), (near + far) / 2, 0]], tar);

    // three bare flags
    const pole = new MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.4 }), wave = 'float w = position.x + 0.13; transformed.z += w * 0.30 * sin(w * 12.0 - uTime * 5.0 + modelMatrix[3].x * 3.0);';
    for (const [k, x] of [1.95, 2.4, 2.85].entries()) {
        put(new Mesh(new BoxGeometry(0.016, 1.9, 0.016), pole), x, 2.55, 0.95);
        put(new Mesh(new PlaneGeometry(0.26, 0.62, 14, 4), patch(new MeshStandardMaterial({ color: k === 1 ? '#0f4fa8' : '#f4b60f', roughness: 0.7, side: DoubleSide }), 'sommar-banner', { begin: wave })), x + 0.14, 2.55, 1.54);
    }
    let open = 0;
    return {
        root, loose,
        /** `inside`: whether to look in through the walls. */
        update(t: number, dt: number, inside: boolean) {
            const q = ((t % STORE.period) + STORE.period) % STORE.period, shut = Math.max(q < STORE.shut ? 1 : 1 - (q - STORE.shut) / 0.5, 1 - (STORE.period - q) / 0.5, 0), k = shut * shut * (3 - 2 * shut);
            for (const { s, o } of doors) o.position.x = s * (0.279 + 0.57 * (1 - k));
            open += ((inside ? 1 : 0) - open) * Math.min(1, dt * 9); plane.constant = p.y + up + TOP + (LOW - TOP) * open;
        },
    };
}
/** Ground concrete, by the place `at` on the floor. */
export const CONCRETE = (at: string) => `{ float c1 = texture2D(uNoise, ${at} * 0.35).r, c2 = texture2D(uNoise, ${at} * 5.0).b, c3 = texture2D(uNoise, ${at} * 1.3).a; diffuseColor.rgb = vec3(0.40, 0.395, 0.38) * (0.8 + 0.3 * c1) * (0.92 + 0.16 * c2) * (0.88 + 0.24 * c3); }`;
