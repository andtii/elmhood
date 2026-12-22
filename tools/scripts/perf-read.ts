// Reading Chromium's traces and CPU profiles for perf.ts (pure, tested).

export type TraceEvent = { name: string; ph: string; pid: number; tid: number; ts: number; dur?: number; tdur?: number; args?: { name?: string } };
export type Frames = { frames: number; busy: number; perFrame: number; longest: number; long: number[]; gc: number; gcPerFrame: number; gcLongest: number };

/** The busiest page's main thread: its tasks' and collections' own CPU time (ms). */
export function frames(events: TraceEvent[]): Frames {
    const mains = new Set(events.filter((e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain').map((e) => `${e.pid}:${e.tid}`));
    const busyOf = new Map<string, number>();
    const cpu = (e: TraceEvent) => (e.tdur ?? e.dur ?? 0) / 1000;
    for (const e of events) if (e.name === 'RunTask' && e.ph === 'X') { const k = `${e.pid}:${e.tid}`; if (!mains.size || mains.has(k)) busyOf.set(k, (busyOf.get(k) ?? 0) + cpu(e)); }
    const thread = [...busyOf].sort((a, b) => b[1] - a[1])[0]?.[0];
    const mine = events.filter((e) => e.ph === 'X' && `${e.pid}:${e.tid}` === thread);
    const tasks = mine.filter((e) => e.name === 'RunTask').map(cpu).sort((a, b) => b - a);
    const gcs = mine.filter((e) => e.name === 'MinorGC' || e.name === 'MajorGC').map(cpu);
    const n = Math.max(1, mine.filter((e) => e.name === 'FireAnimationFrame').length);
    const busy = tasks.reduce((s, v) => s + v, 0), gc = gcs.reduce((s, v) => s + v, 0);
    return { frames: n, busy, perFrame: busy / n, longest: tasks[0] ?? 0, long: tasks.filter((v) => v > 50), gc, gcPerFrame: gc / n, gcLongest: Math.max(0, ...gcs) };
}

/** For each line of a bundle, the source file its first mapped piece comes from (its source map). */
export function linesOf(map: { sources: string[]; mappings: string }): string[] {
    const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let source = 0;
    let last = '';
    return map.mappings.split(';').map((line) => {
        let first: string | null = null;
        for (const seg of line.split(',')) {
            const v: number[] = [];
            let n = 0, shift = 0;
            for (const c of seg) {
                const d = B64.indexOf(c);
                n |= (d & 31) << shift; shift += 5;
                if (!(d & 32)) { v.push(n & 1 ? -(n >> 1) : n >> 1); n = 0; shift = 0; }
            }
            if (v.length >= 4) { source += v[1]!; first ??= map.sources[source] ?? ''; }
        }
        return last = first ?? last;
    });
}

/** The part of the client a source file belongs to; null for code everything runs through. */
export function partOf(path: string): string | null {
    if (/three-rapier|rapier3d/.test(path)) return 'rapier';
    const m = path.match(/(?:^|\/)src\/([^/]+)(?:\/([^/]+?))?(?:\.[a-z]+)?$/);
    if (path.includes('node_modules') || !m) return null;
    if (/packages\//.test(path) || /meter\/timing\./.test(path)) return null;   // (what times the others runs them)
    if (m[2] === undefined) return /^(App|state|probe|main)$/.test(m[1]!.replace(/\..*/, '')) ? null : m[1]!;
    return m[1] === 'sky' || m[1] === 'world' || m[1] === 'physics' ? `${m[1]}/${m[2]}` : m[1]!;
}

/** The source file a line of a built file comes from ('' unknown, null: not one of ours). */
export type Source = (url: string, line: number) => string | null;
/** `lines`: each built file's (`Game-….js`), by linesOf; asked for once. */
export function sourceIn(lines: (file: string) => string[] | null): Source {
    const had = new Map<string, string[] | null>();
    return (url, line) => {
        const file = /assets\/([^/?]+\.js)/.exec(url)?.[1];
        if (!file) return null;
        if (!had.has(file)) had.set(file, lines(file));
        const l = had.get(file);
        return l ? l[line] ?? '' : null;
    };
}

type Node = { id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[] };
export type Profile = { nodes: Node[]; samples: number[]; timeDeltas: number[] };

/** Time (ms) by the first part of the client on the way from the frame loop down, longest first. */
export function systemsOf(p: Profile, src: Source): [string, number][] {
    const byId = new Map(p.nodes.map((n) => [n.id, n])), self = new Map<number, number>();
    p.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (p.timeDeltas[i] ?? 0) / 1000));
    const out = new Map<string, number>();
    const walk = (n: Node, part: string | null) => {
        const f = n.callFrame;
        if (/^\((program|idle|root)\)$/.test(f.functionName)) { if (f.functionName === '(program)') out.set('(browser)', (out.get('(browser)') ?? 0) + (self.get(n.id) ?? 0)); if (f.functionName !== '(root)') return; }
        if (f.functionName === '(garbage collector)') part = '(gc)';
        const from = src(f.url, f.lineNumber), mine = from === null ? null : partOf(from);
        // the physics loop runs other parts' ticks: those are theirs
        if (mine && (part === null || (part.startsWith('physics/loop') && mine !== 'rapier'))) part = mine;
        if (part === 'probe' || part === null || part === 'three: render') {
            if (f.functionName === 'renderBufferDirect') part = 'three: draw';
            else if (/^projectObject$/.test(f.functionName)) part = 'three: cull and sort';
            else if (/updateMatrixWorld/.test(f.functionName)) part = 'three: matrices';
            else if (f.functionName === 'renderObject' && part !== 'three: shadow map') part = 'three: draw';
        }
        const key = part ?? (from?.includes('three') ? 'three: other' : 'other');
        const ms = self.get(n.id) ?? 0;
        if (ms) out.set(key, (out.get(key) ?? 0) + ms);
        for (const c of n.children ?? []) walk(byId.get(c)!, part);
    };
    const kids = new Set(p.nodes.flatMap((n) => n.children ?? []));
    for (const n of p.nodes) if (!kids.has(n.id)) walk(n, null);
    return [...out].sort((a, b) => b[1] - a[1]);
}

const nameOf = (n: Node, src: Source) => { const f = n.callFrame; return `${f.functionName || '(anonymous)'} ${(src(f.url, f.lineNumber) ?? f.url).replace(/^.*\/(?!.*town\/(tiles|sites)\/)(?=[^/]*$)|^.*town\/(tiles|sites)\//, '')}:${f.lineNumber + 1}`; };

/** The profile's part from `a` to `b` (µs, the clock of its startTime and of the traces). */
export function cut(p: Profile & { startTime: number }, a: number, b: number): Profile {
    const samples: number[] = [], timeDeltas: number[] = [];
    let t = p.startTime;
    // a sample stands for the time until the next one
    p.samples.forEach((id, i) => {
        t += p.timeDeltas[i] ?? 0;
        const next = t + (p.timeDeltas[i + 1] ?? 0), ms = Math.min(next, b) - Math.max(t, a);
        if (ms > 0) { samples.push(id); timeDeltas.push(ms); }
    });
    return { nodes: p.nodes, samples, timeDeltas };
}

/** What took the time: from the top down, as long as one call has more than `share` of it all. */
export function heaviest(p: Profile, src: Source, share = 0.5): string[] {
    const byId = new Map(p.nodes.map((n) => [n.id, n])), time = new Map<number, number>(), kids = new Set(p.nodes.flatMap((n) => n.children ?? []));
    p.samples.forEach((id, i) => time.set(id, (time.get(id) ?? 0) + (p.timeDeltas[i] ?? 0)));
    const all = [...time.values()].reduce((a, b) => a + b, 0);
    const sum = (n: Node): number => { let t = time.get(n.id) ?? 0; for (const c of n.children ?? []) t += sum(byId.get(c)!); return t; };
    const out: string[] = [];
    let at = p.nodes.filter((n) => !kids.has(n.id));
    for (;;) {
        const best = at.map((n) => [n, sum(n)] as const).sort((a, b) => b[1] - a[1])[0];
        if (!best || !all || best[1] < all * share) return out;
        if (best[0].callFrame.functionName !== '(root)') out.push(nameOf(best[0], src));
        at = (best[0].children ?? []).map((c) => byId.get(c)!);
    }
}

/** Time (ms) inside each function, what it calls included (once per way down), longest first: the profile's answer to "what took so long". */
export function inside(p: Profile, src: Source): [string, number][] {
    const byId = new Map(p.nodes.map((n) => [n.id, n])), self = new Map<number, number>(), out = new Map<string, number>();
    p.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (p.timeDeltas[i] ?? 0) / 1000));
    const walk = (n: Node, on: Set<string>): number => {
        const key = nameOf(n, src), first = !on.has(key);
        if (first) on.add(key);
        let ms = self.get(n.id) ?? 0;
        for (const c of n.children ?? []) ms += walk(byId.get(c)!, on);
        if (first) { on.delete(key); out.set(key, (out.get(key) ?? 0) + ms); }
        return ms;
    };
    const kids = new Set(p.nodes.flatMap((n) => n.children ?? []));
    for (const n of p.nodes) if (!kids.has(n.id)) walk(n, new Set());
    return [...out].filter(([k]) => !/^\((root|idle|program)/.test(k)).sort((a, b) => b[1] - a[1]);
}
