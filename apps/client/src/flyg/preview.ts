// flyg.html: the flying game by itself, without the town round it, to try it in dev. With ?fran=x,y,z,yaw,pitch only
// the land is drawn, from there (&fart: metres a second ahead).
import '../games/gamebar.css';
import landUrl from 'virtual:flygland';
import { readLand } from './landFile.ts';
import { World, type Grade } from './view/world.ts';
const q = new URLSearchParams(location.search);
if (!q.has('fran')) {
    const [{ openFlyg }, { Sound }, { flygProbe }] = await Promise.all([import('./game.ts'), import('./sound.ts'), import('./state.ts')]); (window as unknown as { __flygspel: unknown }).__flygspel = flygProbe;
    const go = () => { const s = new Sound(); s.start(); const wake = () => s.start(); addEventListener('pointerdown', wake, { once: true }); addEventListener('keydown', wake, { once: true, capture: true }); openFlyg((at) => { console.info('landed', at); go(); }, s, (q.get('grad') as Grade) ?? undefined); }; go();
} else {
const canvas = document.querySelector('canvas')!, t0 = performance.now();
const buf = await new Response((await fetch(landUrl)).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), land = readLand(buf), t1 = performance.now();
const w = new World(canvas, land, (q.get('grad') as Grade) ?? 'high'), size = () => { const k = Math.min(1, Math.sqrt((1920 * 1080) / (innerWidth * innerHeight * devicePixelRatio ** 2))) * devicePixelRatio; w.resize(Math.round(innerWidth * k), Math.round(innerHeight * k), innerWidth / innerHeight); }; size(); addEventListener('resize', size);
const eye = (q.get('fran') ?? '0,420,900,0,-0.35').split(',').map(Number); w.cam.position.set(eye[0]!, eye[1]!, eye[2]!); w.cam.rotation.set(eye[4] ?? -0.3, eye[3] ?? 0, 0, 'YXZ'); let speed = Number(q.get('fart') ?? 0), last = performance.now(); const ms: number[] = [];
void w.ready.then(() => { P.housesMs = performance.now() - t1; }); const P = { w, ms, housesMs: 0, landMs: t1 - t0, set speed(v: number) { speed = v; } }; (window as unknown as { __flyg: unknown }).__flyg = P;
const loop = (n: number) => { requestAnimationFrame(loop); const dt = Math.min(0.1, (n - last) / 1000); ms.push(n - last); if (ms.length > 6000) ms.shift(); last = n; const a = w.cam.rotation.y; w.cam.position.x -= Math.sin(a) * speed * dt; w.cam.position.z -= Math.cos(a) * speed * dt; w.draw(dt); }; requestAnimationFrame(loop);
}
