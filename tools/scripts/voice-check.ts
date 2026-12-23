// Two-browser voice chat check: two headless Chromes with a fake microphone (a beeping tone)
// join this checkout's dev client, A turns on open mic, and A walks (teleports) away from B step
// by step. For each distance it prints what B receives: RTP bytes and level from getStats, the
// Web Audio level of A's voice, the distance gain, and the resulting output level.
//
//   pnpm run server & pnpm dev          (this checkout's ports, .worktree.json)
//   node tools/scripts/voice-check.ts [--chrome <path>] [--keep] [--relay | --game | --mouth] [--webkit [--touch]]
//
// Needs Chrome (or Edge, or Chrome for Testing); talks to it over the DevTools protocol.
// --relay: both browsers may use only the TURN relay (?voice=relay); checks that A is heard by B
// through it, and nothing else. `pnpm dev` needs TURN_KEY_ID and TURN_KEY_API_TOKEN in server/.env.
// --game: A and B play a round of disc golf 200 m apart, and C stands beside A without being in it: A and B
// hear each other, C hears nobody and nobody calls C; when B has left the round, B hears A no more.
// --mouth: A says made-up vowels (apps/client/src/voice/vowels.ts; nobody's voice); prints the mouth B sees on A beside what B hears, how
// far apart they are in time, and the mouth of each vowel.
// --webkit: B (the listener, and the sender with the mic switch later) is Playwright's WebKit instead
// of a second Chrome, the closest thing to Safari on an iPad without one (install it once with
// `pnpm exec playwright-core install webkit`). --touch gives that page a touch screen. WebKit's
// fake microphone is its own test tone, and desktop WebKit doesn't hold an AudioContext back
// until a touch the way iOS does, so the iPad's autoplay rules are not reproduced here.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseWorktreeInfo, portsFor, WORKTREE_FILE } from './lanes.ts';
import { opt } from './args.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const f = join(ROOT, WORKTREE_FILE);
const info = (existsSync(f) && parseWorktreeInfo(readFileSync(f, 'utf8'))) || portsFor(0);
const argv = process.argv.slice(2);
const CHROME = opt('chrome') ?? [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(existsSync);
if (!CHROME) { console.error('voice-check: no Chrome found, pass --chrome <path>'); process.exit(1); }
const CLIENT = `http://localhost:${process.env.ELMHOOD_CLIENT_PORT ?? info.clientPort}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// The fake microphone plays this, looped by Chrome: 10 s of voice-like "syllables" (400 ms, each a
// pitch glide with harmonics, 100 ms gaps). A steady tone gets learned and removed by noise
// suppression, and Chrome's own fake device only beeps for 20 ms a second.
function toneWav(): string {
    const rate = 48000, n = rate * 10, data = Buffer.alloc(44 + n * 2);
    data.write('RIFF', 0); data.writeUInt32LE(36 + n * 2, 4); data.write('WAVEfmt ', 8);
    data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
    data.writeUInt32LE(rate, 24); data.writeUInt32LE(rate * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34);
    data.write('data', 36); data.writeUInt32LE(n * 2, 40);
    let seed = 7, phase = 0;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let f0 = 0, f1 = 0;
    for (let i = 0; i < n; i++) {
        const t = i / rate, k = t % 0.5;
        if (i % (rate / 2) === 0) { f0 = 110 + rnd() * 160; f1 = 110 + rnd() * 160; } // a new syllable
        const on = k < 0.4 ? Math.sin((Math.PI * k) / 0.4) : 0; // soft attack and release
        phase += (2 * Math.PI * (f0 + ((f1 - f0) * Math.min(k, 0.4)) / 0.4)) / rate;
        const v = Math.sin(phase) + 0.6 * Math.sin(2 * phase) + 0.4 * Math.sin(3 * phase) + 0.25 * Math.sin(5 * phase);
        data.writeInt16LE(Math.round(on * 0.3 * 32767 * v / 2.25), 44 + i * 2);
    }
    const file = join(mkdtempSync(join(tmpdir(), 'voice-check-tone-')), 'tone.wav');
    writeFileSync(file, data);
    return file;
}
const TONE = toneWav();

type Browser = { proc: ChildProcess | null; call: (expr: string) => Promise<unknown>; cdp: (method: string, params: object) => Promise<unknown>; nav: (url: string) => Promise<unknown>; close: () => void; dir: string };

/** Playwright's WebKit as a Browser (call and nav only: no DevTools protocol). */
async function launchWebkit(name: string): Promise<Browser> {
    const { webkit } = await import('playwright-core');
    const browser = await webkit.launch({ headless: true });
    const touch = argv.includes('--touch');
    const ctx = await browser.newContext({ permissions: ['microphone'], viewport: { width: 800, height: 600 }, hasTouch: touch, isMobile: touch });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log(`${name}: page error: ${e}`));
    return {
        proc: null, dir: '',
        call: (expr) => page.evaluate(expr),
        cdp: () => Promise.reject(new Error(`${name}: no DevTools protocol in WebKit`)),
        nav: (url) => page.goto(url),
        close: () => { browser.close().catch(() => {}); },
    };
}

async function launch(name: string, port: number, fakeUi = true): Promise<Browser> {
    const dir = mkdtempSync(join(tmpdir(), `voice-check-${name}-`));
    const proc = spawn(CHROME!, [
        '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
        '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${TONE}`, ...(fakeUi ? ['--use-fake-ui-for-media-stream'] : []),
        '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader', '--use-angle=swiftshader',
        ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), // Chrome refuses root (a container) otherwise
        '--no-first-run', '--no-default-browser-check', '--window-size=800,600', 'about:blank',
    ], { stdio: 'ignore', detached: process.platform !== 'win32' }); // own process group: its helpers go with it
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
    ws.onmessage = (ev) => { const m = JSON.parse(String(ev.data)); waiting.get(m.id)?.(m); waiting.delete(m.id); };
    const send = (method: string, params: object) => new Promise<{ result?: { result?: { value?: unknown }; exceptionDetails?: unknown } }>((r) => {
        const id = next++; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params }));
    });
    const call = async (expr: string) => {
        const m = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
        if (m.result?.exceptionDetails) throw new Error(`${name}: ${JSON.stringify(m.result.exceptionDetails).slice(0, 400)}`);
        return m.result?.result?.value;
    };
    await send('Emulation.setFocusEmulationEnabled', { enabled: true }); // headless pages are never focused, which stalls getUserMedia
    return { proc, dir, call, cdp: send, nav: (url) => send('Page.navigate', { url }), close: () => { try { ws.send(JSON.stringify({ id: next++, method: 'Browser.close', params: {} })); } catch { /* gone */ } } };
}

async function joinForm(b: Browser, name: string) {
    for (let i = 0; i < 900; i++) { await sleep(200); if (await b.call(`!!document.querySelector('.join input')`).catch(() => false)) return; }
    throw new Error(`${name}: no join form: ${await b.call('location.href + " " + document.body?.innerText.slice(0, 200)').catch((e) => e)}`);
}

async function joinGame(b: Browser, name: string, x: number, z: number) {
    await b.nav(`${CLIENT}/?pos=${x},${z},0&deer=calm${argv.includes('--relay') ? '&voice=relay' : ''}`);
    await joinForm(b, name);
    // a saved figure (any: it is sanitized), so the figure creator doesn't open first
    await b.call(`localStorage.setItem('elmhood:look', '{}'), location.reload(), true`);
    await sleep(500);
    await joinForm(b, name);
    await b.call(`(() => { const i = document.querySelector('.join input'); i.value = ${JSON.stringify(name)}; i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.join form').requestSubmit(); return true; })()`);
    for (let i = 0; i < 150; i++) { await sleep(200); if (await b.call(`!!window.__voice`).catch(() => false)) return; }
    throw new Error(`${name}: the game did not start`);
}

// What B hears from its (only) call over `ms`: RTP bytes received in that time, the loudest
// 20 ms RMS of A's voice as Web Audio gets it (before distance), the gain, and the distance.
const probe = (ms: number) => `(async () => {
    const v = window.__voice, p = [...v.peers.values()][0];
    const out = { peers: v.peers.size };
    if (!p) return out;
    const bytes = async () => { let b = 0; (await p.pc.getStats()).forEach((r) => { if (r.type === 'inbound-rtp' && r.kind === 'audio') b = r.bytesReceived; }); return b; };
    const b0 = await bytes(), an = p.ear?.node, buf = new Float32Array(an ? an.fftSize : 1);
    let peak = 0, spoke = false;
    const t0 = performance.now();
    while (performance.now() - t0 < ${ms}) {
        if (an) { an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; peak = Math.max(peak, Math.sqrt(s / buf.length)); }
        spoke ||= v.speaking.size > 0;
        await new Promise((r) => setTimeout(r, 20));
    }
    const a = p.audio, g = a ? a.gain.gain.value : 0;
    let d = NaN;
    if (a && a.parent) d = a.getWorldPosition(a.position.clone()).distanceTo(v.listener.position);
    let jb = 0; (await p.pc.getStats()).forEach((r) => { if (r.type === 'inbound-rtp' && r.kind === 'audio' && r.jitterBufferEmittedCount) jb = Math.round((1000 * r.jitterBufferDelay) / r.jitterBufferEmittedCount); });
    return { ...out, state: p.pc.connectionState, bytes: (await bytes()) - b0, peak, gain: g, d, spoke, jitterBufferMs: jb };
})()`;

const browsers: Browser[] = [];
async function cleanup() {
    if (argv.includes('--keep')) return;
    for (const b of browsers.splice(0)) {
        b.close();
        await sleep(1000);
        if (!b.proc) continue; // Playwright closes its own
        if (process.platform === 'win32') { try { execFileSync('taskkill', ['/PID', String(b.proc.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
        else { try { process.kill(-b.proc.pid!, 'SIGTERM'); } catch { /* gone */ } } // the group: on macOS helpers outlive the main process
        await sleep(500);
        rmSync(b.dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); // the throwaway profile
    }
    rmSync(dirname(TONE), { recursive: true, force: true });
}
/** A's mic as a sound made in the page (a tone going up and down): nothing that Chrome does to a
 *  fake device's sound can silence it. */
const PAGE_MIC = `(() => {
    const ac = window.__voice.listener.context, o = ac.createOscillator(), sweep = ac.createOscillator(), depth = ac.createGain(), level = ac.createGain(), out = ac.createMediaStreamDestination();
    o.frequency.value = 300; sweep.frequency.value = 2; depth.gain.value = 120; level.gain.value = 0.3;
    sweep.connect(depth).connect(o.frequency); o.connect(level).connect(out); o.start(); sweep.start();
    navigator.mediaDevices.getUserMedia = async () => out.stream.clone();
    return true;
})()`;
/** The call went through the relay at both ends, and B heard A. */
async function relayCheck(A: Browser, B: Browser, call: Record<string, unknown>) {
    const PATH = `(async () => {
        const p = [...window.__voice.peers.values()][0];
        const report = document.querySelector('.voice-debug pre')?.innerText;
        if (!p) return { local: 'no call', report };
        const st = await p.pc.getStats();
        let pair;
        st.forEach((s) => { if (s.type === 'transport' && s.selectedCandidatePairId) pair = st.get(s.selectedCandidatePairId); });
        st.forEach((s) => { if (!pair && s.type === 'candidate-pair' && s.state === 'succeeded' && s.nominated) pair = s; });
        const l = pair && st.get(pair.localCandidateId);
        return { local: l?.candidateType ?? 'none', by: l?.relayProtocol, rttMs: Math.round(1000 * pair?.currentRoundTripTime), bytesOut: pair?.bytesSent, bytesIn: pair?.bytesReceived,
            policy: p.pc.getConfiguration().iceTransportPolicy, report };
    })()`;
    // the first seconds of a call are quiet: the mic opens, the jitter buffer fills
    let heard: Record<string, unknown> = call;
    for (let i = 0; i < 5; i++) {
        heard = (await B.call(probe(5000))) as Record<string, unknown>;
        console.log(`B hears A over 5 s: ${JSON.stringify(heard)}`);
        if ((heard.peak as number) > 0.02) break;
    }
    const ends: Record<string, unknown>[] = [];
    for (const [name, b] of [['A', A], ['B', B]] as const) {
        const e = (await b.call(PATH)) as Record<string, unknown>;
        ends.push(e);
        console.log(`${name}: ${JSON.stringify({ ...e, report: undefined })}`);
        console.log(String(e.report ?? '').split('\n').filter((l) => /ice servers|path /.test(l)).join('\n'));
    }
    const ok = heard.state === 'connected' && ends.every((e) => e.local === 'relay') && (heard.bytes as number) > 0 && (heard.peak as number) > 0.02;
    console.log(ok ? 'relay: OK' : 'relay: FAILED');
    if (!ok) { process.exitCode = 1; for (const e of ends) console.log(`\n${e.report ?? 'no report'}`); }
}
/** Two in one round 200 m apart hear each other; one who stands beside the one of them hears nothing. */
async function gameCheck(A: Browser, B: Browser, C: Browser) {
    const send = (b: Browser, what: string) => b.call(`import('/src/net/net.ts').then((n) => { n.sendGame(${what}); return true; })`);
    const seen = (b: Browser) => b.call(`(() => { const v = window.__voice; return { to: v.talk.to, n: v.talk.n, calls: v.peers.size, x: Math.round(v.me.position.x), z: Math.round(v.me.position.z) }; })()`) as Promise<{ to: string; n: number; calls: number; x: number; z: number }>;
    const until = async (what: string, ok: () => Promise<boolean>) => {
        for (let i = 0; i < 80; i++) { if (await ok()) return; await sleep(500); }
        throw new Error(`game: ${what}: never\nA ${JSON.stringify(await seen(A))} B ${JSON.stringify(await seen(B))} C ${JSON.stringify(await seen(C))}`);
    };
    const results: boolean[] = [];
    const say = (ok: boolean, what: string) => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
    const heard = async (b: Browser) => ((await b.call(probe(4000))) as { peers: number; peak?: number; gain?: number });
    for (const b of [A, B, C]) await b.call('window.__elmhood.draw(false), true');
    for (const b of [A, B]) { await b.call(PAGE_MIC); await b.call('window.__voice.setMic(true), true'); }
    await until('all three near each other talk', async () => (await seen(C)).n === 2);
    console.log('ok   before the game C, who stands near, is connected to both');
    await send(A, `'open', undefined, undefined, '${GAME.board}'`); await sleep(1500);
    await send(B, `'open', undefined, undefined, '${GAME.board}'`);
    await until('A and B are in one game', async () => (await seen(A)).to === 'game' && (await seen(B)).to === 'game');
    await send(A, `'start'`); await sleep(5000);
    await B.call(`window.__voice.teleport(${GAME.x + 200}, ${GAME.z}, 0, undefined, true), true`); // `free`: a jump a game allows
    await sleep(8000);
    const [a, b, c] = [await seen(A), await seen(B), await seen(C)];
    const apart = Math.hypot(a.x - b.x, a.z - b.z);
    say(apart > 150, `A and B are ${apart.toFixed(0)} m apart, C ${Math.hypot(a.x - c.x, a.z - c.z).toFixed(0)} m from A`);
    await until('A and B are connected', async () => (await seen(A)).n === 1 && (await seen(B)).n === 1);
    for (const [n, x] of [['A', A], ['B', B]] as const) { const h = await heard(x); say((h.peak ?? 0) > 0.02 && (h.gain ?? 0) > 0.8, `${n} hears the other in the game: ${JSON.stringify(h)}`); }
    const h = await heard(C);
    say(h.peers === 0 && (await seen(C)).to === 'near', `C, beside A, has no call and hears nothing: ${JSON.stringify(h)}`);
    // hung up on both sides, and it stays so
    await send(B, `'leave'`);
    await until('B is out of the game', async () => (await seen(B)).to === 'near');
    await sleep(3000);
    say((await seen(B)).calls === 0 && (await seen(A)).calls === 0, `B has left the game: no call between them (A ${JSON.stringify(await seen(A))}, B ${JSON.stringify(await seen(B))})`);
    console.log(results.every(Boolean) ? 'game: OK' : 'game: FAILED');
    if (!results.every(Boolean)) process.exitCode = 1;
}
/** What A says, over and over, each sound so long (s): one after a pause, and two run together. */
const SAID = '  aa  oo  ee  ii  uu  mama soso ', EACH = 0.15;
/** Made-up vowels in A's mic, and A's mouth as B sees it. */
async function mouthCheck(A: Browser, B: Browser) {
    for (const b of [A, B]) await b.call('window.__elmhood.draw(false), true');
    await A.call(`import('/src/voice/vowels.ts').then((v) => {
        const ac = window.__voice.listener.context, x = v.speech(${JSON.stringify(SAID)}, { rate: ac.sampleRate, each: ${EACH} }), b = ac.createBuffer(1, x.length, ac.sampleRate), s = ac.createBufferSource(), out = ac.createMediaStreamDestination();
        b.copyToChannel(x, 0); s.buffer = b; s.loop = true; s.connect(out); s.start();
        navigator.mediaDevices.getUserMedia = async () => out.stream.clone();
        window.__voice.setMic(true); return true; })`);
    for (let i = 0; i < 80 && !(await B.call('window.__voice.mouths.of.size > 0')); i++) await sleep(250);
    await sleep(4000);
    type Row = { t: number; rms: number; open: number; wide: number; says: boolean };
    const got = (await B.call(`(async () => {
        const v = window.__voice, p = [...v.peers.values()][0], an = p.ear.node, buf = new Float32Array(an.fftSize), rows = [], t0 = performance.now();
        while (performance.now() - t0 < ${2 * SAID.length * EACH * 1000 + 500}) {
            an.getFloatTimeDomainData(buf); let s = 0; for (let i = buf.length - 512; i < buf.length; i++) s += buf[i] * buf[i];
            const m = v.mouths.of.get(p.id); rows.push({ t: performance.now() - t0, rms: Math.sqrt(s / 512), open: m?.open ?? 0, wide: m?.wide ?? 0, says: !!m?.says });
            await new Promise((r) => setTimeout(r, 4));
        }
        const ac = v.listener.context; let frames = 0; const f0 = performance.now(); while (performance.now() - f0 < 1000) { await new Promise(requestAnimationFrame); frames++; }
        return { rows, out: ac.outputLatency, base: ac.baseLatency, frames, mine: v.mouths.mine };
    })()`)) as { rows: Row[]; out: number; base: number; frames: number };
    const { rows } = got, at = (t: number) => rows.reduce((p, q) => (Math.abs(q.t - t) < Math.abs(p.t - t) ? q : p));
    if (!rows.some((r) => r.open > 0.3)) throw new Error('mouth: it never opened');
    const like = (x: number[], y: number[]) => { const mx = x.reduce((p, q) => p + q) / x.length, my = y.reduce((p, q) => p + q) / y.length; let a = 0, b = 0, c = 0; x.forEach((v, i) => { a += (v - mx) * (y[i]! - my); b += (v - mx) ** 2; c += (y[i]! - my) ** 2; }); return a / Math.sqrt(b * c || 1); };
    const times = Array.from({ length: 700 }, (_, i) => 200 + i * 10), fits = Array.from({ length: 40 }, (_, k) => like(times.map((t) => at(t).rms), times.map((t) => at(t + (k - 10) * 10).open)));
    const lag = (fits.indexOf(Math.max(...fits)) - 10) * 10;
    console.log(`the mouth moves ${lag} ms after the sound is in the page (fit ${Math.max(...fits).toFixed(2)}); the loudspeaker has it ${Math.round((got.out || 0) * 1000)} ms after; ${got.frames} frames a second`);
    // where in what is said B is: by how loud
    const loud = [...SAID].map((c) => ({ a: 1, o: 0.85, u: 0.7, e: 0.85, i: 0.7, m: 0.3, s: 0.2 })[c] ?? 0), cycle = SAID.length * EACH * 1000;
    const from = Array.from({ length: Math.floor(cycle / 10) }, (_, i) => i * 10).map((o) => ({ o, fit: like(times.map((t) => at(t).rms), times.map((t) => loud[Math.floor(((t + o) % cycle) / (EACH * 1000))]!)) })).reduce((p, q) => (q.fit > p.fit ? q : p)).o;
    const seen = new Map<string, { open: number[]; wide: number[] }>();
    for (const r of rows) {
        const u = ((r.t - lag + from) % cycle) / (EACH * 1000), i = Math.floor(u), c = SAID[i]!;
        // (the middle of a sound that has settled: the second of two)
        if (c === ' ' ? SAID[i + 1] !== ' ' || u - i < 0.5 : 'aoeiu'.includes(c) ? SAID[i - 1] !== c || u - i > 0.7 : u - i < 0.5) continue;
        const s = seen.get(c) ?? seen.set(c, { open: [], wide: [] }).get(c)!; s.open.push(r.open); s.wide.push(r.wide);
    }
    const mean = (x: number[]) => x.reduce((p, q) => p + q, 0) / x.length;
    console.log('| sound | open (0..1) | wide (1) or round (-1) |\n|---|---|---|');
    for (const [c, s] of seen) console.log(`| ${c === ' ' ? 'pause' : c} | ${mean(s.open).toFixed(2)} | ${mean(s.wide).toFixed(2)} |`);
    console.log('\n   s  said  loudness              mouth');
    for (let t = 200; t < 200 + Math.min(4500, cycle); t += 75) { const r = at(t), m = at(t + lag), bar = (x: number) => '#'.repeat(Math.round(x * 20)).padEnd(20); console.log(`${((t - 200) / 1000).toFixed(2)}  ${SAID[Math.floor(((t + from) % cycle) / (EACH * 1000))]}     ${bar(Math.min(1, r.rms * 6))}  ${bar(m.open)} ${m.open < 0.06 ? '' : m.wide > 0.3 ? 'wide' : m.wide < -0.3 ? 'round' : 'open'}`); }
    const o = (c: string) => mean(seen.get(c)!.open), w = (c: string) => mean(seen.get(c)!.wide);
    const ok = o('a') > 0.6 && o(' ') < 0.1 && o('a') > o('m') + 0.4 && w('e') > 0.3 && w('i') > 0.3 && w('o') < -0.3 && w('u') < -0.3 && Math.abs(lag) <= 80;
    console.log(ok ? 'mouth: OK' : 'mouth: FAILED');
    if (!ok) process.exitCode = 1;
}
/** Where they play: Älmhult's nine holes. */
const GAME = (() => {
    const { boards } = JSON.parse(readFileSync(join(ROOT, 'town/tiles/+2_-3/games.json'), 'utf8')) as { boards: { id: string; x: number; z: number }[] };
    const b = boards.find((x) => x.id === 'discgolf9')!;
    return { board: b.id, x: b.x, z: b.z };
})();
// never leave browsers behind, even if a step hangs
const watchdog = setTimeout(() => { console.error('voice-check: timed out'); cleanup().then(() => process.exit(2)); }, 600000);
check: try {
    if (argv.includes('--relay')) {
        const r = (await (await fetch(`${CLIENT}/api/turn`)).json()) as { relay?: boolean };
        if (!r.relay) throw new Error('no relay: /api/turn has STUN only (TURN_KEY_ID and TURN_KEY_API_TOKEN in server/.env?)');
    }
    const A = await launch('ann', 9311); browsers.push(A);
    const B = argv.includes('--webkit') ? await launchWebkit('bo') : await launch('bo', 9312); browsers.push(B);
    if (argv.includes('--game')) {
        const C = await launch('cy', 9313); browsers.push(C);
        const no = Date.now() % 1000; // new names each run: a seat from the last one is held two minutes
        await joinGame(A, `ann ${no}`, GAME.x + 2, GAME.z); await joinGame(B, `bo ${no}`, GAME.x + 4, GAME.z); await joinGame(C, `cy ${no}`, GAME.x + 2, GAME.z + 3);
        await gameCheck(A, B, C);
        break check;
    }
    await joinGame(A, 'ann', 74, -60);
    await joinGame(B, 'bo', 76, -60);
    // without a graphics card drawing holds the page up for seconds at a time; the relay needs no picture
    if (argv.includes('--relay')) for (const b of [A, B]) await b.call('window.__elmhood.draw(false), true');
    if (argv.includes('--mouth')) { await mouthCheck(A, B); break check; }
    if (argv.includes('--relay')) await A.call(PAGE_MIC);
    await A.call(`window.__voice.setMic(true), true`);
    console.log(`client ${CLIENT}; A (ann) mic on with the fake device; B (bo, ${argv.includes('--webkit') ? 'WebKit' : 'Chrome'}) listens at x=76`);
    let call: Record<string, unknown> = {};
    for (let i = 0; i < 60; i++) { await sleep(500); call = (await B.call(probe(500))) as Record<string, unknown>; if (call.state === 'connected' && (call.bytes as number) > 0) break; }
    console.log(`call: ${JSON.stringify(call)}`);
    if (argv.includes('--relay')) { await relayCheck(A, B, call); break check; }
    if (call.state !== 'connected') {
        const hud = 'JSON.stringify({ me: window.__voice.me.position, hud: window.__voice.hud, calls: [...window.__voice.peers.values()].map((p) => p.pc.connectionState) })';
        throw new Error(`no call between A and B\nA: ${await A.call(hud)}\nB: ${await B.call(hud)}`);
    }
    console.log(`B audio context: ${await B.call('window.__voice.listener.context.state')}`);
    // B faces north (-z) and A stands 2 m west: A's voice must sit on B's left (listener-local x < 0),
    // in front/behind ~0; the HRTF panner turns that into the left/right ear difference
    const side = (await B.call(`(() => { const v = window.__voice, a = [...v.peers.values()][0].audio, l = v.listener;
        const p = l.worldToLocal(a.getWorldPosition(a.position.clone())); return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }; })()`)) as { x: number; z: number };
    console.log(`A's voice in B's listener frame (x right, -z ahead): ${JSON.stringify(side)} -> ${side.x < 0 ? 'left' : 'right'}`);
    const start: string[] = [];
    for (let s = 1; s <= 6; s++) start.push(((((await B.call(probe(1000))) as Record<string, number>).peak) ?? 0).toFixed(3));
    console.log(`voice peak RMS at 2 m, each second after the call connected: ${start.join(' ')}`);
    console.log('\n| A at x | distance (m) | calls | RTP bytes in 2.5 s | voice peak RMS | gain | gain (dB) | heard peak | speaking shown |');
    console.log('|---|---|---|---|---|---|---|---|---|');
    // --skip-walk: just walk out of range and back, so the mic switch check runs on a fresh call
    for (const dx of argv.includes('--skip-walk') ? [90] : [2, 5, 10, 15, 20, 30, 40, 50, 70, 90]) {
        await A.call(`window.__voice.teleport(${76 - dx}, -60, 0), true`);
        await sleep(3000); // land, send the teleport, interpolate, smooth the gain
        const r = (await B.call(probe(2500))) as Record<string, number | boolean | string>;
        const g = (r.gain as number) ?? 0, d = r.d as number, peak = (r.peak as number) ?? 0;
        const ax = await A.call(`window.__voice.me.position.x.toFixed(1)`);
        const db = g > 0 ? (20 * Math.log10(g)).toFixed(1) : '-inf';
        console.log(`| ${ax} | ${Number.isFinite(d) ? d.toFixed(1) : '-'} | ${r.peers} | ${r.bytes ?? '-'} | ${peak.toFixed(3)} | ${g.toFixed(3)} | ${db} | ${(peak * g).toFixed(4)} | ${r.spoke ?? '-'} |`);
    }

    // the other way: B's mic switch on and off (B answered the call, so this also checks the callee sends)
    await A.call(`window.__voice.teleport(74, -60, 0), true`);
    const t1 = Date.now();
    for (let i = 0; i < 120 && (await A.call('window.__voice.hud.peers')) !== 1; i++) await sleep(250);
    console.log(`\nA back at 2 m: call connected again after ${((Date.now() - t1) / 1000).toFixed(1)} s`);
    await sleep(2000);
    // B's own mic as captured (zeros while the track is disabled), peak RMS over `ms`
    const LOCAL = (ms: number) => `(async () => { const t = window.__voice.micTrack(); if (!t) return -1;
        const ac = window.__voice.listener.context, src = ac.createMediaStreamSource(new MediaStream([t])), an = ac.createAnalyser();
        an.fftSize = 2048; src.connect(an); const buf = new Float32Array(2048); let peak = 0; const t0 = performance.now();
        while (performance.now() - t0 < ${ms}) { an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; peak = Math.max(peak, Math.sqrt(s / 2048)); await new Promise((r) => setTimeout(r, 20)); }
        src.disconnect(); return +peak.toFixed(3); })()`;
    const mic = async (held: boolean) => {
        await B.call(`window.__voice.setMic(${held}), true`);
        await sleep(500);
        const [r, local] = (await Promise.all([A.call(probe(2500)), B.call(LOCAL(2500))])) as [Record<string, number>, number];
        if (process.env.VOICE_CHECK_DEBUG) console.log(JSON.stringify({ ...r, bLocalMic: local }));
        return (r.peak ?? 0).toFixed(3);
    };
    const t0 = Date.now();
    await B.call('window.__voice.setMic(true), true');
    for (let i = 0; i < 120 && (await B.call('window.__voice.hud.mic')) !== 'on'; i++) await sleep(250);
    console.log(`\nB mic opened ${((Date.now() - t0) / 1000).toFixed(1)} s after its mic was first turned on (on throughout)`);
    await B.call('window.__voice.setMic(false), true');
    await sleep(1000);
    const quiet = await mic(false), talking = await mic(true), released = await mic(false);
    console.log(`\nB's mic, A 2 m away, voice peak RMS heard by A: off ${quiet}, on ${talking}, off again ${released}`);

    // A records (machine clock, shared by both browsers) when its probe started and when it first
    // heard B; B records when it pressed. A press only counts if A was already listening.
    const HEARD = `(async () => { const p = [...window.__voice.peers.values()][0], an = p.ear?.node, buf = new Float32Array(an.fftSize);
        window.__listening = Date.now(); const t0 = performance.now();
        while (performance.now() - t0 < 5000) { an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x;
            if (Math.sqrt(s / buf.length) > 0.02) return { start: window.__listening, heard: Date.now() }; await new Promise((r) => setTimeout(r, 5)); }
        return { start: window.__listening, heard: -1 }; })()`;
    const lat: string[] = [];
    for (let i = 0; i < 5; i++) {
        const heard = A.call(HEARD) as Promise<{ start: number; heard: number }>;
        heard.catch(() => {}); // still awaited below; a failure there must not end the process before cleanup
        await sleep(400);
        const pressed = (await B.call('(() => { const t = Date.now(); window.__voice.setMic(true); return t; })()')) as number;
        const h = await heard;
        lat.push(h.start > pressed ? 'n/a' : h.heard < 0 ? 'none' : String(h.heard - pressed));
        await sleep(1500);
        await B.call('window.__voice.setMic(false), true');
        await sleep(1500);
    }
    console.log(`mic switched on to heard by A (ms; n/a: A's probe started late, none: not within 5 s): ${lat.join(' ')}`);
    console.log(`B mic after release: ${await B.call('window.__voice.hud.mic')} (closed after 30 s idle)`);

    // a client without voice (it ignores signals) next to A: A's unanswered call must time out
    const old = new WebSocket(`ws://127.0.0.1:${info.serverPort}/ws`);
    await new Promise((r, j) => { old.onopen = r; old.onerror = j; });
    let oldId = -1;
    old.onmessage = (ev) => { const m = JSON.parse(String(ev.data)); if (m.type === 'welcome') oldId = m.id; };
    old.send(JSON.stringify({ type: 'hello', name: 'old', version: 1 }));
    const ay = (await A.call('window.__voice.me.position.y')) as number; // distances are 3D
    const oldState = setInterval(() => old.send(JSON.stringify({ type: 'state', state: { kind: 'player', x: 74, y: ay, z: -58, yaw: 0, vx: 0, vy: 0, vz: 0, anim: 'idle' } })), 200);
    const callsTo = async () => (await A.call(`(() => { const p = window.__voice.peers.get(${oldId}); return p ? (p.up ? 'up' : 'pending') : 'none'; })()`)) as string;
    let seen = -1, gone = -1;
    const t2 = Date.now();
    while (Date.now() - t2 < 40000) {
        const s = oldId < 0 ? 'none' : await callsTo();
        if (s === 'pending' && seen < 0) seen = Date.now();
        if (seen >= 0 && s === 'none') { gone = Date.now(); break; }
        await sleep(250);
    }
    clearInterval(oldState); old.close();
    console.log(`client without voice: A's call to it ${seen < 0 ? 'never started' : gone < 0 ? 'still pending after 40 s' : `hung up after ${((gone - seen) / 1000).toFixed(1)} s unanswered`}`);

    // a third browser whose mic permission is denied gets a clear message
    const C = await launch('cy', 9313, false); browsers.push(C);
    await C.cdp('Browser.setPermission', { permission: { name: 'audioCapture' }, setting: 'denied', origin: CLIENT });
    await joinGame(C, 'cy', 90, -60);
    await C.call(`window.__voice.setMic(true), true`);
    for (let i = 0; i < 80 && (await C.call('window.__voice.hud.mic')) === 'asking'; i++) await sleep(250);
    console.log(`mic denied: ${JSON.stringify(await C.call('({ mic: window.__voice.hud.mic, message: window.__voice.hud.message })'))}`);
} finally {
    clearTimeout(watchdog);
    await cleanup();
}
