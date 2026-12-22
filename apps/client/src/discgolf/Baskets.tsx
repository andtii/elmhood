// The disc golf baskets of the loaded tiles (`discBaskets` in @elmhood/town-kit): drawn far off as
// a few instanced shapes, near by with every link of their chains, which swing when a disc or a
// player hits them (chains.ts). Their chains are ticked here, except while a disc is among them:
// then whoever flies the disc ticks them (flight.ts).
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { Box3, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Sphere, Vector3, type BufferGeometry } from 'three';
import { discBaskets, type DiscBasket } from '@elmhood/town-kit';
import { TOUCH } from '../device.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { onTick, STEP } from '../physics/loop.ts';
import { lampMap } from '../sky/worldShading.ts';
import { me } from '../state.ts';
import { firstThrow, THROWS } from '../world/nearShadows.ts';
import { bandShape, bandTexture, BAND_YELLOW, capShape, linkShape, rackShape, steelShape, strandsShape } from './basketModel.ts';
import { Chains, strandAngle, strandLinks, strandStart, STRANDS } from './chains.ts';

/** No part of a basket is farther than this (m) from its foot. */
const TALL = 2;
/** Nearer than this (m) to the camera a basket's links are drawn; one whose chains swing from farther. */
const NEAR = TOUCH ? 13 : 20, NEAR_SWINGING = 45;
/** This near (m) the pole a player walking into it shakes the chains. */
const BUMP = 0.75;
const LINKS = Array.from({ length: STRANDS }, (_, s) => strandLinks(s)).reduce((a, b) => a + b, 0);
/** At night the chains glow a little, as the band and the rim do in the tile. */
const NIGHT = new Color('#9fe3ff');

const chains = new Map<DiscBasket, Chains>();

/** The chains of the basket at (x, z), if a tile has put one up there. */
export function chainsAt(x: number, z: number): Chains | undefined {
    for (const b of discBaskets.list) {
        if (Math.abs(b.x - x) > 0.3 || Math.abs(b.z - z) > 0.3) continue;
        let c = chains.get(b);
        if (!c) chains.set(b, c = new Chains());
        return c;
    }
}

type Near = { links: InstancedMesh; frame: Group; basket: DiscBasket | null; drawn: number };

export const Baskets = component((ctx) => {
    const three = useThree(), root = new Group();
    root.name = 'discgolf-baskets';
    const steel = new MeshStandardMaterial({ color: '#bcc1c3', roughness: 0.42, metalness: 0.4 });
    const chain = new MeshStandardMaterial({ color: '#cdd2d4', roughness: 0.34, metalness: 0.45, emissive: NIGHT, emissiveIntensity: 0 });
    const yellow = new MeshStandardMaterial({ color: BAND_YELLOW, roughness: 0.5 });
    const black = new MeshStandardMaterial({ color: '#17181a', roughness: 0.6 });
    const made: { dispose(): void }[] = [steel, chain, yellow, black];
    let band: MeshStandardMaterial | null = null;
    let far: { mesh: InstancedMesh; chains: boolean }[] = [], throwing = 0;
    let shapes: { steel: BufferGeometry; rack: BufferGeometry; cap: BufferGeometry; band: BufferGeometry; link: BufferGeometry } | null = null;
    const near: Near[] = [];

    /** Everything is made when the first basket is put up: most of the town has none. */
    const make = () => {
        const map = bandTexture(TOUCH ? 1024 : 2048);
        band = new MeshStandardMaterial({ map, roughness: 0.45 });
        const still = new Chains();
        shapes = { steel: steelShape(true), rack: rackShape(true), cap: capShape(), band: bandShape(TOUCH ? 32 : 48), link: TOUCH ? linkShape(8, 4) : linkShape(12, 6) };
        const farShapes: [BufferGeometry, MeshStandardMaterial, boolean][] = [
            [steelShape(false), steel, false], [rackShape(false), yellow, false], [bandShape(20), band, false],
            [strandsShape(still.p, Array.from({ length: STRANDS }, (_, s) => ({ from: strandStart(s), links: strandLinks(s) }))), chain, true],
        ];
        made.push(map, band, ...Object.values(shapes), ...farShapes.map((f) => f[0]));
        far = farShapes.map(([geo, mat, isChain]) => {
            const mesh = new InstancedMesh(geo, mat, 32);
            mesh.castShadow = true; mesh.receiveShadow = true; mesh.count = 0;
            mesh.name = 'discgolf-baskets';
            mesh.boundingSphere = new Sphere();               // round them all: none is drawn with the back to the course
            firstThrow(mesh, () => throwing);
            root.add(mesh);
            return { mesh, chains: isChain };
        });
    };
    const nearOne = (i: number): Near => {
        while (near.length <= i) {
            const links = new InstancedMesh(shapes!.link, chain, LINKS), frame = new Group();
            links.frustumCulled = false;
            links.castShadow = !TOUCH; links.receiveShadow = true;
            links.name = 'discgolf-chains';
            for (const [g, m] of [[shapes!.steel, steel], [shapes!.rack, yellow], [shapes!.cap, black], [shapes!.band, band!]] as const) {
                const mesh = new Mesh(g, m);
                mesh.castShadow = mesh.receiveShadow = true;
                mesh.name = 'discgolf-basket';
                frame.add(mesh);
            }
            root.add(frame, links);
            near.push({ links, frame, basket: null, drawn: -1 });
        }
        return near[i]!;
    };

    // every link between its two nodes, each a quarter turn from the last
    const hangLinks = (mesh: InstancedMesh, c: Chains) => {
        const out = mesh.instanceMatrix.array, p = c.p;
        let k = 0;
        for (let s = 0; s < STRANDS; s++) {
            const from = strandStart(s), n = strandLinks(s), a = strandAngle(s), tx = -Math.sin(a), tz = Math.cos(a);
            for (let i = 0; i < n; i++, k += 16) {
                const o = (from + i) * 3;
                let dx = p[o + 3]! - p[o]!, dy = p[o + 4]! - p[o + 1]!, dz = p[o + 5]! - p[o + 2]!;
                const l = Math.hypot(dx, dy, dz) || 1;
                dx /= l; dy /= l; dz /= l;
                // across: round the pole, made square to the link; the links by turns flat and on edge,
                // halfway between as real ones hang
                const t = tx * dx + tz * dz;
                let ax = tx - t * dx, ay = -t * dy, az = tz - t * dz;
                const al = Math.hypot(ax, ay, az) || 1;
                ax /= al; ay /= al; az /= al;
                const bx = ay * dz - az * dy, by = az * dx - ax * dz, bz = ax * dy - ay * dx, w = i % 2 ? 1 : -1, h = Math.SQRT1_2;
                const ux = (ax + bx * w) * h, uy = (ay + by * w) * h, uz = (az + bz * w) * h;
                const vx = uy * dz - uz * dy, vy = uz * dx - ux * dz, vz = ux * dy - uy * dx;
                out[k] = ux; out[k + 1] = uy; out[k + 2] = uz; out[k + 3] = 0;
                out[k + 4] = dx; out[k + 5] = dy; out[k + 6] = dz; out[k + 7] = 0;
                out[k + 8] = vx; out[k + 9] = vy; out[k + 10] = vz; out[k + 11] = 0;
                out[k + 12] = p[o]!; out[k + 13] = p[o + 1]!; out[k + 14] = p[o + 2]!; out[k + 15] = 1;
            }
        }
        mesh.instanceMatrix.needsUpdate = true;
    };

    const m4 = new Matrix4(), round = new Box3(), foot = new Vector3();
    let lx = NaN, lz = NaN, ticks = 0;
    const offTick = onTick('post', () => {
        if (!discBaskets.list.length) return;
        // walking into a basket shakes it: a push every now and then while I go at it
        const { x, y, z } = me.position, vx = (x - lx) / STEP, vz = (z - lz) / STEP, v = Math.hypot(vx, vz);
        lx = x; lz = z;
        if (++ticks % 12 === 0 && v > 0.8 && v < 12) for (const b of discBaskets.list) {
            if (Math.hypot(b.x - x, b.z - z) > BUMP || Math.abs(b.y - y) > 2) continue;
            const k = Math.min(0.5, v * 0.15) / v;
            chainsAt(b.x, b.z)?.shove(vx * k, vz * k);
        }
        for (const c of chains.values()) {
            if (c.disc > 0) c.disc--;                         // whoever flies the disc ticks them
            else if (c.awake) c.tick(STEP, null);
        }
    });

    let version = -1, shown = '';
    useTimedFrame('discgolf korgar', () => {
        const list = discBaskets.list;
        root.visible = list.length > 0;
        if (version !== discBaskets.version) {
            for (const b of chains.keys()) if (!list.includes(b)) chains.delete(b);
        }
        if (!list.length) { version = discBaskets.version; return; }
        if (!shapes) make();
        chain.emissiveIntensity = 0.3 * lampMap.w;
        const cam = three.camera!.position;
        const close = list.filter((b) => {
            const d = Math.hypot(b.x - cam.x, b.y + 1 - cam.y, b.z - cam.z);
            return d < NEAR || (d < NEAR_SWINGING && chains.get(b)?.awake);
        });
        const reached = list.filter((b) => !close.includes(b) && Math.hypot(b.x - cam.x, b.z - cam.z) < THROWS);
        const key = `${close.map((b) => list.indexOf(b)).join()}|${reached.map((b) => list.indexOf(b)).join()}`;
        if (version !== discBaskets.version || key !== shown) {
            version = discBaskets.version; shown = key;
            let n = 0;
            throwing = reached.length;
            round.makeEmpty();
            for (const b of [...reached, ...list.filter((x) => !close.includes(x) && !reached.includes(x))]) {
                if (n === 32) break;
                round.expandByPoint(foot.set(b.x, b.y, b.z));
                for (const f of far) f.mesh.setMatrixAt(n, f.chains ? m4.makeTranslation(b.x, b.y, b.z) : m4.makeRotationY(b.yaw).setPosition(b.x, b.y, b.z));
                n++;
            }
            for (const f of far) {
                f.mesh.count = n; f.mesh.instanceMatrix.needsUpdate = true; f.mesh.visible = n > 0;
                if (n) round.getBoundingSphere(f.mesh.boundingSphere!).radius += TALL;
            }
            for (let i = 0; i < Math.max(close.length, near.length); i++) {
                const one = nearOne(i), b = close[i] ?? null;
                one.frame.visible = one.links.visible = !!b;
                if (one.basket !== b) { one.basket = b; one.drawn = -1; }
                if (b) { one.frame.position.set(b.x, b.y, b.z); one.links.position.copy(one.frame.position); one.frame.rotation.y = b.yaw; }
            }
        }
        for (const one of near) {
            if (!one.basket) continue;
            const c = chainsAt(one.basket.x, one.basket.z)!;
            if (one.drawn === c.version) continue;
            one.drawn = c.version;
            hangLinks(one.links, c);
        }
    });

    ctx.onUnmounted(() => {
        offTick();
        for (const n of near) n.links.dispose();
        for (const f of far) f.mesh.dispose();
        for (const x of made) x.dispose();
        chains.clear();
    });
    return () => <primitive object={root} />;
});
