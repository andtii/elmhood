// Two-browser traffic check: two headless Chromes join this checkout's dev client near each
// other and wait for cars. Then both are asked where every car is at the same server time: they
// must agree exactly (the same segments, the same lane graph). It also prints how far apart the
// two show the same car at their own clocks (clock sync) and what each received (bytes per
// second). Then one steps into the lane of a car coming its way: the car must stop short of
// them on both clients. Last, frame and physics tick times with and without traffic.
//
//   pnpm run server & pnpm dev          (this checkout's ports, .worktree.json)
//   node tools/scripts/traffic-check.ts [--chrome <path>] [--at x,z] [--seconds 30] [--keep]
//
// Needs Chrome (or Edge); talks to it over the DevTools protocol, no extra packages.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseWorktreeInfo, portsFor, WORKTREE_FILE } from './lanes.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const f = join(ROOT, WORKTREE_FILE);
const info = (existsSync(f) && parseWorktreeInfo(readFileSync(f, 'utf8'))) || portsFor(0);
const argv = process.argv.slice(2);
const opt = (name: string) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const CHROME = opt('--chrome') ?? [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(existsSync);
if (!CHROME) { console.error('traffic-check: no Chrome found, pass --chrome <path>'); process.exit(1); }
const CLIENT = `http://localhost:${info.clientPort}`;
const [AX, AZ] = (opt('--at') ?? '60,-40').split(',').map(Number);
const SECONDS = Number(opt('--seconds') ?? 30);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Browser = { proc: ChildProcess; call: (expr: string) => Promise<unknown>; cdp: (method: string, params: object) => Promise<unknown>; close: () => void; dir: string };

async function launch(name: string, port: number): Promise<Browser> {
    const dir = mkdtempSync(join(tmpdir(), `traffic-check-${name}-`));
    const proc = spawn(CHROME!, [
        '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
        ...(argv.includes('--gpu') ? ['--use-angle=metal', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']),
        '--no-first-run', '--no-default-browser-check', argv.includes('--gpu') ? '--window-size=1280,720' : '--window-size=320,200', 'about:blank',
    ], { stdio: 'ignore' });
    let target: { webSocketDebuggerUrl: string } | undefined;
    for (let i = 0; i < 150 && !target; i++) {
        await sleep(200);
        try { target = ((await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[]).find((t) => t.type === 'page'); } catch { /* not up yet */ }
    }
    if (!target) { proc.kill(); throw new Error(`${name}: Chrome did not start`); }
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let next = 1;
    const waiting = new Map<number, (v: { result?: { result?: { value?: unknown }; exceptionDetails?: unknown } }) => void>();
    type Frame = { functionName: string; url: string; location: { lineNumber: number } };
    ws.onmessage = (ev) => {
        const m = JSON.parse(String(ev.data));
        if (m.method === 'Debugger.paused') { // where a stuck page is (see the timeout in `call`)
            const at = (m.params.callFrames as Frame[]).slice(0, 12).map((f) => `  ${f.functionName || '(anonymous)'} ${f.url.replace(/^.*\/src\//, '')}:${f.location.lineNumber + 1}`);
            console.log(`${name} is stuck in:\n${at.join('\n')}`);
            ws.send(JSON.stringify({ id: 0, method: 'Debugger.resume', params: {} }));
        }
        waiting.get(m.id)?.(m); waiting.delete(m.id);
    };
    const send = (method: string, params: object) => new Promise<{ result?: { result?: { value?: unknown }; exceptionDetails?: unknown } }>((r) => {
        const id = next++; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params }));
    });
    const call = async (expr: string) => {
        const m = await Promise.race([
            send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }),
            sleep(60000).then(async () => {
                ws.send(JSON.stringify({ id: 0, method: 'Debugger.enable', params: {} }));
                ws.send(JSON.stringify({ id: 0, method: 'Debugger.pause', params: {} }));
                await sleep(5000);
                throw new Error(`${name}: no answer in 60 s to ${expr.slice(0, 80)}`); }),
        ]);
        if (m.result?.exceptionDetails) throw new Error(`${name}: ${JSON.stringify(m.result.exceptionDetails).slice(0, 400)}`);
        return m.result?.result?.value;
    };
    await send('Emulation.setFocusEmulationEnabled', { enabled: true });
    return { proc, dir, call, cdp: send, close: () => { try { ws.send(JSON.stringify({ id: next++, method: 'Browser.close', params: {} })); } catch { /* gone */ } } };
}

async function joinForm(b: Browser, name: string) {
    for (let i = 0; i < 900; i++) { await sleep(200); if (await b.call(`!!document.querySelector('.join input')`).catch(() => false)) return; }
    throw new Error(`${name}: no join form`);
}

async function joinGame(b: Browser, name: string, x: number, z: number, extra = '') {
    await b.cdp('Page.navigate', { url: `${CLIENT}/?pos=${x},${z},0&deer=calm${extra}` });
    await joinForm(b, name);
    await b.call(`localStorage.setItem('elmhood:look', '{}'), location.reload(), true`);
    await sleep(500);
    await joinForm(b, name);
    await b.call(`(() => { const i = document.querySelector('.join input'); i.value = ${JSON.stringify(name)}; i.dispatchEvent(new Event('input', { bubbles: true })); setTimeout(() => document.querySelector('.join form').requestSubmit(), 0); return true; })()`);
    for (let i = 0; i < 300; i++) { await sleep(200); if (await b.call(`!!window.__traffic && !!window.__physics`).catch(() => false)) return; }
    throw new Error(`${name}: the game did not start`);
}

type Car = [number, number, number, number, number]; // id, x, z, yaw, v
const carsAt = (t: string) => `window.__traffic.cars(${t})`;

/** Frame times over `ms` (requestAnimationFrame), and the physics tick (smoothed). */
const frames = (ms: number) => `(async () => {
    const ts = []; const t0 = performance.now();
    await new Promise((done) => { const f = (t) => { ts.push(t); if (t - t0 < ${ms}) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
    const d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
    return { frames: d.length, median: d[d.length >> 1], p95: d[Math.floor(d.length * 0.95)], tickMs: window.__physics.stats.tickMs, bodies: window.__physics.stats.bodies };
})()`;

/** A car going faster than 6 m/s with 70 m of straight lane ahead, the point 50 m ahead of it in its lane, and beside that point on the pavement (0.8 m past the lane edge, on the kerb side): [id, x, z, px, pz]. */
const LANE_AHEAD = `(() => {
    const T = window.__traffic, g = T.traffic.graph, now = T.serverNow();
    for (const c of T.cars(now)) {
        if (c[4] < 6) continue;
        const cur = T.seg(c[0]).cur, P = g.paths[cur.lane];
        if (P.conn || P.len - cur.s < 70) continue;
        const s = cur.s + 50;
        let i = 1;
        while (P.cum[i] < s) i++;
        const u = (s - P.cum[i - 1]) / (P.cum[i] - P.cum[i - 1]);
        const x = P.xs[i - 1] + (P.xs[i] - P.xs[i - 1]) * u, z = P.zs[i - 1] + (P.zs[i] - P.zs[i - 1]) * u;
        const dx = P.xs[i] - P.xs[i - 1], dz = P.zs[i] - P.zs[i - 1], l = Math.hypot(dx, dz), off = P.half + 0.8;
        return [c[0], x, z, x - (dz / l) * off, z + (dx / l) * off];
    }
    return null;
})()`;

/** A steps into the lane of a car coming its way; the car must stop short of A, on both clients. */
async function carStopsForPlayer(A: Browser, B: Browser): Promise<{ ok: boolean; msg: string }> {
    let pick: [number, number, number, number, number] | null = null;
    for (let i = 0; i < 60 && !pick; i++) {
        pick = (await A.call(LANE_AHEAD)) as [number, number, number, number, number] | null;
        if (!pick) await sleep(1000);
    }
    if (!pick) return { ok: false, msg: 'FAIL: no car with a long straight lane ahead to step in front of' };
    const [id, x, z, px, pz] = pick;
    await Promise.all([A.call(`window.__traffic.teleport(${x}, ${z}, 0), true`), B.call(`window.__traffic.teleport(${x + 8}, ${z}, 0), true`)]);
    let closest = Infinity, stoppedA = false, stoppedB = false, gone = false;
    for (let i = 0; i < 60; i++) { // 15 s
        await sleep(250);
        const [ca, cb] = (await Promise.all([A, B].map((b) => b.call(`window.__traffic.cars().find((c) => c[0] === ${id}) ?? null`)))) as (Car | null)[];
        if (!ca) { gone = true; break; }
        closest = Math.min(closest, Math.hypot(ca[1] - x, ca[2] - z));
        if (ca[4] === 0) stoppedA = true;
        if (cb && cb[4] === 0) stoppedB = true;
        if (stoppedA && stoppedB && i >= 20) break;
    }
    const stopShot = opt('--stop-shot');
    if (stopShot && stoppedB) { // B looks at the waiting car from behind: its brake lights are on
        const c = (await B.call(`window.__traffic.cars().find((c) => c[0] === ${id}) ?? null`)) as Car | null;
        if (c) {
            const [, cx, cz, yaw] = c;
            const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
            await B.call(`window.__traffic.teleport(${cx - fx * 9 + fz * 1.5}, ${cz - fz * 9 - fx * 1.5}, ${yaw}), true`);
            await sleep(2500);
            const r = (await B.cdp('Page.captureScreenshot', { format: 'png' })) as { result?: { data?: string } };
            if (r.result?.data) { writeFileSync(stopShot, Buffer.from(r.result.data, 'base64')); console.log(`screenshot of the waiting car: ${stopShot}`); }
        }
    }
    const ok = stoppedA && stoppedB && closest > 3.5;
    const what = `car ${id} came to ${closest.toFixed(1)} m (centre to the player), stopped for A: ${stoppedA}, for B: ${stoppedB}${gone ? ', then left the area' : ''}`;
    if (!ok || gone) return { ok, msg: `${ok ? 'OK' : 'FAIL'}: a car stops for a player in its lane: ${what}` };
    // A steps out onto the pavement beside the lane (B a step farther off the road): the car drives
    // on past them, on both clients
    await Promise.all([A.call(`window.__traffic.teleport(${px}, ${pz}, 0), true`), B.call(`window.__traffic.teleport(${px + (px - x)}, ${pz + (pz - z)}, 0), true`)]);
    let fastest = 0, passed = false, sawB = false;
    for (let i = 0; i < 40 && !passed; i++) { // 10 s
        await sleep(250);
        const [ca, cb] = (await Promise.all([A, B].map((b) => b.call(`window.__traffic.cars().find((c) => c[0] === ${id}) ?? null`)))) as (Car | null)[];
        if (!ca) { passed = true; break; } // driven out of A's area
        fastest = Math.max(fastest, ca[4]);
        if (cb && cb[4] > 0) sawB = true;
        // past the spot where A stood in the lane: in front of it along its heading
        if ((x - ca[1]) * -Math.sin(ca[3]) + (z - ca[2]) * -Math.cos(ca[3]) < -3) passed = true;
    }
    const on = passed && fastest > 3 && sawB;
    return {
        ok: on,
        msg: `${on ? 'OK' : 'FAIL'}: a car stops for a player in its lane, and drives on past them once they step onto the pavement: ${what}; ` +
            `after stepping out: drove on ${passed}, up to ${fastest.toFixed(1)} m/s, moving on B too: ${sawB}`,
    };
}

const browsers: Browser[] = [];
async function cleanup() {
    if (argv.includes('--keep')) return;
    for (const b of browsers.splice(0)) {
        b.close();
        await sleep(1000);
        if (process.platform === 'win32') { try { execFileSync('taskkill', ['/PID', String(b.proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
        else b.proc.kill();
        await sleep(500);
        rmSync(b.dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    }
}
const watchdog = setTimeout(() => { console.error('traffic-check: timed out'); cleanup().then(() => process.exit(2)); }, 600000);
let failed = false;
try {
    const A = await launch('ann', 9321); browsers.push(A);
    const B = await launch('bo', 9322); browsers.push(B);
    await joinGame(A, 'ann', AX, AZ);
    await joinGame(B, 'bo', AX + 3, AZ);
    console.log(`client ${CLIENT}; A at ${AX},${AZ}, B 3 m east of it`);
    let n = 0;
    for (let i = 0; i < 120 && n < 5; i++) {
        await sleep(1000);
        const t0 = Date.now();
        await A.call('1');
        const t1 = Date.now();
        n = ((await A.call(carsAt(''))) as Car[]).length;
        if (process.env.TRAFFIC_CHECK_DEBUG) console.log(`ping ${t1 - t0} ms, cars() ${Date.now() - t1} ms, ${n} cars, ${JSON.stringify(await A.call('[window.__physics.stats.tickMs, window.__physics.stats.ticks]'))}`);
    }
    console.log(`cars known to A after joining: ${n}`);
    if (n === 0) throw new Error('no cars arrived');
    const b0 = (await Promise.all([A, B].map((b) => b.call('[window.__traffic.traffic.bytes, performance.now()]')))) as number[][];

    let worst = 0, compared = 0, shared = 0, onlyOne = 0, clockWorst = 0, behind = 0, samples = 0;
    // one call reads both what a client has heard (the server time of its newest car message)
    // and where it puts every car at server time T, so nothing arrives in between
    const snap = (T: string) => `[window.__traffic.traffic.lastT, window.__traffic.serverNow(), ${carsAt(T)}]`;
    for (let s = 0; s < SECONDS * 4; s++) {
        if (s % 20 == 0) console.log(`comparing, ${s / 4} s`);
        await sleep(250);
        // the same server time for both: when both have heard the same messages, positions must agree exactly
        const T = (await A.call('window.__traffic.serverNow() + 200')) as number;
        const [sa, sb] = (await Promise.all([A.call(snap(String(T))), B.call(snap(String(T)))])) as [number, number, Car[]][];
        samples++;
        if (sa[0] !== sb[0]) { behind++; continue; } // one of them is still working through its messages
        const mb = new Map(sb[2].map((c) => [c[0], c]));
        for (const c of sa[2]) {
            const o = mb.get(c[0]);
            if (!o) { onlyOne++; continue; }
            shared++;
            const dd = Math.hypot(c[1] - o[1], c[2] - o[2]);
            if (dd > 1e-6 && process.env.TRAFFIC_CHECK_DEBUG && dd > worst) console.log(`car ${c[0]} differs by ${dd.toFixed(2)} m at T=${T}: A ${(c as unknown[])[5]} B ${(o as unknown[])[5]}`);
            worst = Math.max(worst, dd);
            compared++;
        }
        // each at its own clock: how far apart the same car is shown (clock sync between them)
        const [na, nb] = (await Promise.all([A.call(carsAt('')), B.call(carsAt(''))])) as Car[][];
        const nbm = new Map(nb.map((c) => [c[0], c]));
        for (const c of na) { const o = nbm.get(c[0]); if (o) clockWorst = Math.max(clockWorst, Math.hypot(c[1] - o[1], c[2] - o[2])); }
    }
    const b1 = (await Promise.all([A, B].map((b) => b.call('[window.__traffic.traffic.bytes, performance.now()]')))) as number[][];
    const bps = b1.map((x, i) => ((x[0] - b0[i][0]) / (x[1] - b0[i][1])) * 1000);
    console.log(`same server time: ${compared} car positions compared in ${samples - behind} of ${samples} samples (in the others one browser had not handled the newest message yet), worst difference ${worst.toExponential(2)} m (${onlyOne} seen by only one client: they are 3 m apart, at the edge of an area)`);
    console.log(`each at its own clock: worst difference ${clockWorst.toFixed(2)} m (clock sync between the two browsers)`);
    console.log(`received: A ${bps[0].toFixed(0)} B/s, B ${bps[1].toFixed(0)} B/s of car messages (JSON)`);
    // a car stops for a player standing in its lane, and both clients see it stop there
    const stop = await carStopsForPlayer(A, B);
    console.log(stop.msg);
    if (!stop.ok) failed = true;
    await A.call(`window.__traffic.teleport(${AX}, ${AZ}, 0), true`);

    // what the cars cost: B starts again without traffic at the same place; then each is measured
    // for 8 s while the other keeps running. Then the roles swap (A without, B with), so neither
    // browser's own speed decides the comparison.
    const fmt = (r: Record<string, number>) => `${r.frames} frames, median ${r.median?.toFixed(1)} ms, p95 ${r.p95?.toFixed(1)} ms, physics tick ${r.tickMs.toFixed(2)} ms, ${r.bodies} bodies`;
    const measure = async (withCars: Browser, without: Browser) => {
        // a reloaded page loads its tiles for a while: wait until both have as many bodies for 5 s
        let last = '', same = 0;
        for (let i = 0; i < 120 && same < 5; i++) {
            await sleep(1000);
            const now = JSON.stringify(await Promise.all([withCars, without].map((b) => b.call('window.__physics.stats.bodies'))));
            same = now === last ? same + 1 : 0;
            last = now;
        }
        await sleep(3000);
        const on = (await withCars.call(frames(8000))) as Record<string, number>;
        const off = (await without.call(frames(8000))) as Record<string, number>;
        const n = (await withCars.call('window.__traffic.cars().length')) as number;
        console.log(`with traffic (${withCars === A ? 'A' : 'B'}, ${n} cars): ${fmt(on)}`);
        console.log(`without (${without === A ? 'A' : 'B'}):              ${fmt(off)}`);
    };
    await joinGame(B, 'bo', AX + 3, AZ, '&traffic=off');
    await measure(A, B);
    await joinGame(A, 'ann', AX, AZ, '&traffic=off');
    await joinGame(B, 'bo', AX + 3, AZ);
    await measure(B, A);
    if (worst > 1e-6 || shared === 0) { failed = true; console.log('FAIL: the clients disagree'); }
    else console.log('OK: both clients see the same cars at the same places');
    const shot = opt('--shot');
    if (shot) { // what B sees (it has traffic after the swap), standing at the roadside 25 m ahead of a car and facing it
        const list = ((await B.call(carsAt(''))) as Car[]).filter((c) => c[4] > 5);
        const c = list.sort((p, q) => Math.hypot(p[1] - AX, p[2] - AZ) - Math.hypot(q[1] - AX, q[2] - AZ))[0];
        if (c) {
            const [, x, z, yaw] = c;
            const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
            await B.call(`window.__traffic.teleport(${x + fx * 30 + rx * 7}, ${z + fz * 30 + rz * 7}, ${yaw + Math.PI + 0.25}), true`);
            await sleep(Number(opt('--shot-wait') ?? 2500));
        }
        const r = (await B.cdp('Page.captureScreenshot', { format: 'png' })) as { result?: { data?: string } };
        if (r.result?.data) { writeFileSync(shot, Buffer.from(r.result.data, 'base64')); console.log(`screenshot: ${shot}`); }
    }
} catch (e) {
    failed = true;
    console.error(e);
} finally {
    clearTimeout(watchdog);
    await cleanup();
}
process.exit(failed ? 1 : 0);
