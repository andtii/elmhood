// The factory's door as the way in to the BMX game (portal.ts): the house itself is the tile's; here are only a sheet of ply with
// a word on it, a BMX leaned by the wall and a warm light over the door. Drawn within 450 m; the game behind is game.ts.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { BoxGeometry, CanvasTexture, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, SRGBColorSpace, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useTimedFrame } from '../meter/timing.ts';
import { startMusic } from '../portalgame/music.ts';
import { riders } from '../paradis/riders.ts';
import { townRests, whenNear } from '../portalgame/portal.ts';
import { takeMusic } from '../radio/ownMusic.ts';
import { loadManifest } from '../radio/store.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { teleport } from '../state.ts';
import { watched } from '../version/watch.ts';
import { BACK, PORTAL } from './portal.ts';
import { bmx, bmxPress } from './state.ts';

const loadGame = watched(() => import('./game.ts')), Y = new Vector3(0, 1, 0);
type P = [number, number, number];
const tube = (a: P, b: P, r: number) => { const A = new Vector3(...a), d = new Vector3(...b).sub(A), g = new CylinderGeometry(r, r, d.length(), 7); return g.applyQuaternion(new Quaternion().setFromUnitVectors(Y, d.clone().normalize())).translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2); };
/** A BMX along x, its wheels on the ground: what is painted, what is black, what is bare steel. */
function bicycle(): { paint: BufferGeometry; black: BufferGeometry; rims: BufferGeometry } {
    const R = 0.25, back: P = [-0.47, R, 0], front: P = [0.48, R, 0], crank: P = [-0.1, 0.29, 0], seat: P = [-0.2, 0.56, 0], head: P = [0.31, 0.62, 0], low: P = [0.34, 0.53, 0], all = (g: BufferGeometry[]) => { const m = mergeGeometries(g); for (const x of g) x.dispose(); return m; };
    return {
        paint: all([tube(seat, head, 0.018), tube(crank, low, 0.021), tube(crank, seat, 0.016), ...[-0.05, 0.05].flatMap((z) => [tube([back[0], back[1], z], [crank[0], crank[1], z * 0.6], 0.011), tube([back[0], back[1], z], [seat[0], seat[1] - 0.04, z * 0.3], 0.009), tube([front[0], front[1], z], [low[0], low[1], z * 0.7], 0.014)])]),
        black: all([...[back, front].map((w) => new TorusGeometry(R - 0.03, 0.03, 7, 22).translate(...w)), new BoxGeometry(0.24, 0.045, 0.1).translate(-0.22, 0.61, 0), ...[-1, 1].map((s) => tube([0.27, 0.85, s * 0.24], [0.25, 0.85, s * 0.36], 0.018)), tube([-0.19, 0.20, 0.06], [-0.19, 0.20, 0.17], 0.018), tube([-0.01, 0.38, -0.06], [-0.01, 0.38, -0.17], 0.018)]),
        rims: all([...[back, front].flatMap((w) => [new TorusGeometry(R - 0.065, 0.012, 5, 22).translate(...w), ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI, x = Math.cos(a) * (R - 0.07), y = Math.sin(a) * (R - 0.07); return tube([w[0] - x, w[1] - y, 0], [w[0] + x, w[1] + y, 0], 0.002); }), tube([w[0], w[1], -0.1], [w[0], w[1], 0.1], 0.016)]), tube(head, [0.30, 0.68, 0], 0.016), ...[-1, 1].flatMap((s) => [tube([0.30, 0.68, 0], [0.28, 0.85, s * 0.16], 0.011), tube([0.28, 0.85, s * 0.16], [0.25, 0.85, s * 0.36], 0.011)]), tube([0.283, 0.79, -0.11], [0.283, 0.79, 0.11], 0.009), tube([-0.19, 0.20, 0.06], [-0.01, 0.38, -0.06], 0.01)]),
    };
}
function plywood(): CanvasTexture {
    const c = document.createElement('canvas'); c.width = 512; c.height = 384; const d = c.getContext('2d')!; d.fillStyle = '#b98d56'; d.fillRect(0, 0, 512, 384);
    for (let i = 0; i < 70; i++) { d.fillStyle = `rgba(${i % 2 ? '90,58,28' : '230,190,130'},0.10)`; d.fillRect(0, (i * 97) % 384, 512, 1 + (i % 4)); }
    d.textAlign = 'center'; d.lineJoin = 'round'; d.save(); d.translate(256, 190); d.rotate(-0.07); d.font = '900 176px "Arial Black", system-ui, sans-serif'; d.lineWidth = 20; d.strokeStyle = '#17171a'; d.strokeText('BMX', 0, 20, 470); d.fillStyle = '#ff4f9a'; d.fillText('BMX', 0, 20, 470); d.restore();
    d.fillStyle = '#17171a'; d.font = '800 46px system-ui, sans-serif'; d.fillText('Dörren är öppen', 256, 318, 450); for (const x of [120, 236, 377]) { d.fillStyle = '#ff4f9a'; d.fillRect(x, 222, 6, 24 + (x % 37)); } const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

export const BmxPortal = component((ctx) => {
    const root = new Group(), three = useThree(); root.name = 'bmx-portal'; let made: (() => void) | null = null;
    const make = (g: number) => {
        // in the door's frame: x along the wall (to the right as one faces the door), z in towards the wall; the wall is at 0.75
        const at = new Group(); at.position.set(PORTAL.x, g, PORTAL.z); at.rotation.y = PORTAL.yaw + Math.PI; const WALL = -0.75, map = plywood(), mats = { ply: new MeshStandardMaterial({ map, roughness: 0.85 }), paint: new MeshStandardMaterial({ color: '#d6317f', roughness: 0.35, metalness: 0.2 }), black: new MeshStandardMaterial({ color: '#17181a', roughness: 0.8 }), rims: new MeshStandardMaterial({ color: '#c8ced2', roughness: 0.3, metalness: 0.7 }), lamp: new MeshStandardMaterial({ color: '#ffd9a0', emissive: new Color('#ffb057'), emissiveIntensity: 0.9 }) };
        const geos: BufferGeometry[] = [], put = (geo: BufferGeometry, m: MeshStandardMaterial, into: Group = at) => { geos.push(geo); const o = new Mesh(geo, m); o.castShadow = o.receiveShadow = true; into.add(o); return o; };
        const ply = put(new BoxGeometry(1.3, 0.975, 0.02), mats.ply); ply.position.set(-2.1, 0.48, WALL + 0.27); ply.rotation.x = -0.2;
        const bike = new Group(), b = bicycle(); put(b.paint, mats.paint, bike); put(b.black, mats.black, bike); put(b.rims, mats.rims, bike); bike.position.set(2.3, 0, WALL + 0.44); bike.rotation.set(-0.16, 0.06, 0); at.add(bike);
        put(new CylinderGeometry(0.07, 0.16, 0.13, 12), mats.black).position.set(0, 3.32, WALL + 0.34); put(tube([0, 3.42, WALL - 0.02], [0, 3.36, WALL + 0.34], 0.015), mats.black); put(new CylinderGeometry(0.07, 0.07, 0.03, 10), mats.lamp).position.set(0, 3.25, WALL + 0.34);
        root.add(at); addLamps('bmx-portal', [{ x: PORTAL.x, y: g + 2.9, z: PORTAL.z, r: 9, k: 0.8 }]); void loadManifest();
        made = () => { root.clear(); for (const x of geos) x.dispose(); for (const m of Object.values(mats)) m.dispose(); map.dispose(); removeLamps('bmx-portal'); };
    };
    const drop = () => { made?.(); made = null; }, look = whenNear(PORTAL, { made: () => !!made, make, drop });
    let game: { close(): void } | null = null, loading = false, gone = false;
    const through = () => {
        if (bmx.open || loading) return; bmx.open = true; bmx.prompt = false; loading = true;
        // the music at once, on the press itself; the game when it is here
        const give = takeMusic(), music = startMusic('bmx', 'elmhood:bmx-volym'), wake = townRests(three), back = () => { game = null; bmx.open = false; give(); wake(); teleport(BACK.x, BACK.z, BACK.yaw, 'spot'); };
        void loadGame().then((m) => { loading = false; if (gone) { music.stop(); back(); return; } game = m.openBmx(music, back, undefined, riders); }, () => { loading = false; music.stop(); back(); });
    };
    useTimedFrame('portal', (_s, dt) => { if (bmxPress.pressed) { bmxPress.pressed = false; through(); } look.tick(dt); });
    ctx.onUnmounted(() => { gone = true; game?.close(); drop(); });
    return () => <primitive object={root} />;
});
