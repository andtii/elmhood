// Hole 6's lake: two jetties afloat that rock as the ball feels it (sim.ts, `sway`), the ferry between them by its
// timetable with a duck for a skipper, a boathouse, a rowing boat, reeds and lilies, ducks, a perch that leaps, and the splash.
import { BoxGeometry, CanvasTexture, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import { circlesOf, clockOn } from '../../sim.ts';
import { heightOf } from '../floor.ts';
import { LAKE, SOMMAR, WATERS } from '../holes.ts';
import { fromHole, PLACES, rnd2, smooth } from '../land.ts';
import { oneMesh, type Models } from '../models.ts';
import { modelMat } from './mats.ts';
import { many } from './plants.ts';

/** How far a jetty leans to the right at clock t (radians); a little more than the ball feels, so that one sees it. */
const lean = (t: number, phase: number) => (LAKE.rock.ax / 4.6) * Math.sin((2 * Math.PI * (t + phase)) / LAKE.rock.period);
/** Where the ferry is, m to the side of its place: out as its time is up, and back in good time. */
function ferryAt(t: number): number { const { period, on } = LAKE.ferry, q = ((t % period) + period) % period; return LAKE.off * smooth(on, on + 2.3, q) * (1 - smooth(period - 2.4, period, q)); }

export function makeLake(i: number, models: Models) {
    const p = PLACES[i]!, h = SOMMAR[i]!, m = models.lake, pond = WATERS[6]!.ponds[0]!, root = new Group(), mat = modelMat(), loose: Mesh[] = []; root.position.set(p.x, p.y, p.z); root.rotation.y = p.yaw;
    const model = (name: string, x: number, y: number, z: number, turn = 0, size = 1, to: Group = root) => { const o = new Mesh(oneMesh(m, name), mat); o.position.set(x, z, -y); o.rotation.y = turn; o.scale.setScalar(size); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
    const wood = new MeshStandardMaterial({ color: '#7a5230', roughness: 0.85 });
    for (const y of [LAKE.y0 + 0.02, LAKE.y1 - 0.02]) { const o = new Mesh(new BoxGeometry(1.36, 0.34, 0.05), wood); o.position.set(0, heightOf(h, 0, y) - 0.172, -y); o.receiveShadow = true; root.add(o); }

    // the jetties, each turning about the line along its middle
    const jetties = [[LAKE.y0, LAKE.gap, 0], [LAKE.over, LAKE.y1, 1.5]].map(([a, b, phase]) => { const g = new Group(); g.position.set(0, 0, -(a! + b!) / 2); root.add(g); model('jetty_', 0, 0, 0, 0, 1, g).scale.set(1, 1, (b! - a! - 0.03) / 2); model('ring_', -0.755, phase ? 0.1 : -0.0, 0.17, 0, 1, g); return { g, a: a!, b: b!, phase: phase! }; });
    for (const [x, y, r] of circlesOf(h)) { const o = new Mesh(new SphereGeometry(r, 24, 14, 0, 6.2832, 0, 1.75), new MeshStandardMaterial({ color: '#e5531f', roughness: 0.45 })); o.scale.y = 1.7; o.position.set(x, 0.03, -(y - (LAKE.over + LAKE.y1) / 2)); o.castShadow = true; jetties[1]!.g.add(o); }

    // the ferry, its skipper, and the lamps that say whether it's in
    const ferry = new Group(); ferry.position.z = -(LAKE.gap + LAKE.over) / 2; root.add(ferry); model('ferry_', 0, 0, 0, 0, 1, ferry); const skipper = new Group(); skipper.position.set(-0.85, 0.045, 0); ferry.add(skipper); model('duck_', 0, 0, 0, 0, 1.25, skipper); model('cap_', 0, 0, 0, 0, 1.25, skipper);
    const lamp = new MeshStandardMaterial({ color: '#111', roughness: 0.3 });
    for (const s of [-1, 1]) { const post = new Mesh(new BoxGeometry(0.03, 0.62, 0.03), wood), bulb = new Mesh(new SphereGeometry(0.05, 20, 14), lamp); post.position.set(s * 0.715, 0.3, -0.97); bulb.position.set(s * 0.715, 0.64, -0.97); post.castShadow = true; jetties[0]!.g.add(post, bulb); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const d = c.getContext('2d')!; d.fillStyle = '#0d3f73'; d.fillRect(0, 0, 512, 160); d.strokeStyle = '#fff'; d.lineWidth = 8; d.strokeRect(10, 10, 492, 140); d.fillStyle = '#fff'; d.textAlign = 'center'; d.font = '800 92px "Schibsted Grotesk", system-ui'; d.fillText('FÄRJA', 256, 114);
    const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8; const stop = new Mesh(new PlaneGeometry(0.42, 0.131), new MeshStandardMaterial({ map: tex, roughness: 0.4 })); stop.position.set(0.715, 0.49, -0.95); jetties[0]!.g.add(stop);

    // round about
    const up = pond.up, row = model('row_', 1.85, 3.75, up, 0.7, 1.15);
    model('hut_', 2.75, 7.0, up, -0.25, 1.05);
    const at = (x: number, y: number, z: number, s: number, yaw: number) => { const [wx, wy, wz] = fromHole(i, x, y, z); return { x: wx, y: wy, z: wz, s, yaw }; };
    const reeds: ReturnType<typeof at>[] = [], lilies: ReturnType<typeof at>[] = [];
    for (let k = 0; k < 420 && reeds.length < 110; k++) {
        const a = rnd2(k, 801) * 6.283, r = 0.90 + 0.11 * rnd2(k, 802), x = pond.x + Math.cos(a) * pond.rx * r, y = pond.y + Math.sin(a) * pond.ry * r;
        if (Math.abs(x) < 1.25 || (Math.hypot(x - 2.75, y - 6.9) < 1.1) || Math.hypot(x - 1.85, y - 3.6) < 0.8 || rnd2(Math.floor(a * 3), 803) < 0.38) continue; reeds.push(at(x, y, up, 0.8 + 0.6 * rnd2(k, 804), a * 7));
    }
    for (let k = 0; k < 200 && lilies.length < 20; k++) { const a = rnd2(k, 811) * 6.283, r = 0.55 + 0.33 * rnd2(k, 812), x = pond.x + Math.cos(a) * pond.rx * r, y = pond.y + Math.sin(a) * pond.ry * r; if (Math.abs(x) < 1.1 || (x < 0 && Math.abs(y - 5.2) < 0.85) || Math.hypot(x - 2.75, y - 6.7) < 1.2 || Math.hypot(x - 1.85, y - 3.75) < 0.9 || rnd2(k, 813) < 0.2) continue; lilies.push(at(x, y, up + 0.004, 0.9 + 0.5 * rnd2(k, 814), a * 5)); }
    const sway = modelMat('-reed', '{ vec3 at = instanceMatrix[3].xyz; transformed.x += position.y * position.y * 0.12 * sin(uTime * 1.3 + at.x * 1.3 + at.z); }'), afloat = modelMat('-afloat', 'transformed.y += 0.004 * sin(uTime * 1.7 + instanceMatrix[3].x * 5.0);');
    loose.push(...many(oneMesh(m, 'reed_'), sway, reeds, 1e6), ...many(oneMesh(m, 'lily_'), afloat, lilies, 1e6, undefined, false));

    // a duck with her young on their round, and the perch
    const family = [0, 1, 2, 3, 4].map((k) => model(k ? 'chick_' : 'duck_', 0, 0, up, 0, k ? 1.1 : 1.15)), fish = model('fish_', 0, 0, up, 0, 1.3); fish.rotation.order = 'YXZ';
    const swim = (s: number) => { const a = s * 0.16; return [3.35 + Math.cos(a) * 1.25, 4.95 + Math.sin(a) * 0.7 + 0.12 * Math.sin(a * 3)] as const; };

    // the splash: a crown of drops and a ring
    const N = 34, drops = new InstancedMesh(new SphereGeometry(0.016, 8, 6), new MeshStandardMaterial({ color: '#dff6fa', roughness: 0.1 }), N), ring = new Mesh(new TorusGeometry(1, 0.03, 8, 48), new MeshStandardMaterial({ color: '#f2fdff', roughness: 0.3, transparent: true })); ring.rotation.x = -Math.PI / 2; drops.frustumCulled = false; root.add(drops, ring);
    const M = new Matrix4(), from = { x: 0, y: 0 }; let since = 9, leap = -1;
    return {
        root, loose,
        /** How much higher the floor is at (x, y) at clock t than when all lies still. */
        lift(x: number, y: number, t: number): number { for (const j of jetties) if (y >= j.a && y <= j.b) return -x * Math.tan(lean(t, j.phase)); return 0; },
        splash(x: number, y: number) { from.x = x; from.y = y; since = 0; },
        update(t: number, dt: number) {
            for (const j of jetties) j.g.rotation.z = -lean(t, j.phase);
            const x = ferryAt(t), v = (ferryAt(t + 0.05) - x) / 0.05, away = Math.min(1, Math.abs(x)); ferry.position.x = x; ferry.position.y = 0.012 * Math.sin(t * 1.9) * away; ferry.rotation.x = -0.03 * (1 - away); ferry.rotation.z = -v * 0.022 + 0.015 * Math.sin(t * 1.4) * away;
            skipper.rotation.y = v < -0.05 ? -Math.PI / 2 : v > 0.05 ? Math.PI / 2 : skipper.rotation.y + (0.35 * Math.sin(t * 0.8) - skipper.rotation.y) * Math.min(1, dt * 3); skipper.position.y = 0.045 + 0.01 * Math.abs(Math.sin(t * 3));
            const q = ((t % LAKE.ferry.period) + LAKE.ferry.period) % LAKE.ferry.period, last = q > LAKE.ferry.on - 1.4; lamp.color.set('#111'); lamp.emissive.set(!clockOn(LAKE.ferry, t) ? '#ff2413' : last ? '#ff9a10' : '#25ff5a'); lamp.emissiveIntensity = last && clockOn(LAKE.ferry, t) && q % 0.4 < 0.2 ? 0.15 : 0.9;
            row.position.y = up + 0.012 * Math.sin(t * 1.5); row.rotation.z = 0.04 * Math.sin(t * 1.1);
            family.forEach((o, k) => { const s = t - k * (k ? 0.42 : 0) - (k ? 0.35 : 0), [a, b] = swim(s), [c1, d1] = swim(s + 0.1); o.position.set(a, up + 0.006 * Math.sin(t * 4 + k), -b); o.rotation.y = Math.atan2(-(c1 - a), d1 - b); });
            // the perch: up in an arc every ten seconds, now here, now there
            const n = Math.floor(t / 10), f = (t % 10) / 0.75; fish.visible = f < 1; if (f < 1) { const fx = -3.9 + 1.9 * rnd2(n, 821), fy = rnd2(n, 822) < 0.5 ? 3.75 : 6.75, turn = rnd2(n, 823) * 6.28; fish.position.set(fx + Math.sin(turn) * f * 0.5, up - 0.05 + 0.62 * 4 * f * (1 - f) * 0.7, -fy - Math.cos(turn) * f * 0.5); fish.rotation.set(1.1 * (1 - 2 * f), -turn, 0); if (leap !== n && f > 0.9 && since > 2) { leap = n; from.x = fx + Math.sin(turn) * 0.5; from.y = fy + Math.cos(turn) * 0.5; since = 0; } }
            since += dt; drops.visible = ring.visible = since < 0.9; if (!ring.visible) return;
            for (let k = 0; k < N; k++) { const a = (k / N) * 6.283 + rnd2(k, 831), s = 0.25 + 0.45 * rnd2(k, 832), z = (1.3 + 1.3 * rnd2(k, 833)) * since - 4.9 * since * since, r = z > -0.05 ? 0.6 + rnd2(k, 834) : 0; M.makeScale(r, r * 1.3, r).setPosition(from.x + Math.cos(a) * s * since, up + z, -from.y - Math.sin(a) * s * since); drops.setMatrixAt(k, M); }
            drops.instanceMatrix.needsUpdate = true; ring.position.set(from.x, up + 0.01, -from.y); ring.scale.set(0.06 + since * 0.65, 0.06 + since * 0.65, 0.3); ring.material.opacity = 0.8 * (1 - since / 0.9);
        },
    };
}
