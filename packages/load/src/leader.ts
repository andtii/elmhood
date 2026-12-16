// Leads a load test (docs/design/load-test.md): starts its groups, hears them and the server every
// BEAT ms, stops everything when it should, and keeps the result. Its I/O is passed in, so that a
// Durable Object, `pnpm dev` and `pnpm load` run the same. One test at a time.
import { sampleOf, strains, type Sample, type ServerStats } from '../../protocol/src/serverStats.ts';
import { joinParts, Spread, type Part } from './figures.ts';
import { beatOf, middle, Tail } from './steps.ts';
import type { GroupSpec } from './host.ts';
import { GATHERED, MOST, PER_OBJECT, PLACES, type Setup } from './setup.ts';
import type { Around } from './player.ts';
import { OWN_MOST, STRAIN, type LoadView, type Row, type Run, type RunHead, type Why } from './runTypes.ts';

export const BEAT = 5000;
/** How many runs and setups are kept. */
export const KEPT = { runs: 50, setups: 20 } as const;
/** How long the server may take to see that the test's players have gone (ms). */
const PATIENCE = 30_000;
/** The first seconds after everybody is in say nothing of the server: they aren't in the run's steps (s). */
const SETTLE = 10;
/** The server's own minute after a strain from before the test says nothing of the test (s). */
const WARM = 60;

export type LeaderIo = {
    now(): number;
    sleep(ms: number): Promise<void>;
    /** Has the server running; throws when it can't. */
    wake(): Promise<void>;
    /** How the server is doing; null: no answer. Never starts it. */
    stats(): Promise<ServerStats | null>;
    start(group: number, s: GroupSpec): Promise<void>;
    beat(group: number, run: string): Promise<Part | null>;
    stop(group: number): Promise<void>;
    /** Where a player is now. */
    place(run: string, pid: string): Promise<{ x: number; z: number } | null>;
    /** Wants `beat` called every BEAT ms from now on, or no more. */
    beats(on: boolean): Promise<void>;
    get<T>(key: string): Promise<T | undefined>;
    put(key: string, value: unknown): Promise<void>;
    remove(key: string): Promise<void>;
    /** A run is over: to write it down somewhere else too. */
    over?(run: Run): Promise<void>;
};

/** What a run needs besides what is told of it. */
type Going = { run: Run; groups: number; strained: number; silent: number; clean: boolean; late: number[]; own: number[]; tail: number[][] };

const RUN = 'run', HEADS = 'runs', SETUPS = 'setups', KEPT_RUN = (id: string) => `run:${id}`;

export class Leader {
    private io: LeaderIo;
    private g: Going | null | undefined;
    private starting = false;
    private ending: Promise<void> | null = null;
    private beating = false;
    constructor(io: LeaderIo) { this.io = io; }

    /** The run under way, also after the object has been made anew. */
    private async going(): Promise<Going | null> {
        if (this.g === undefined) {
            const kept = await this.io.get<Going>(RUN) ?? null;
            this.g ??= kept;
        }
        return this.g;
    }

    /** Whether a test is under way. */
    async active(): Promise<boolean> { return !!await this.going(); }

    /** Starts a test, or says in Swedish why not. */
    async start(asked: Setup, commit: string): Promise<string> {
        const { io } = this;
        if (this.starting || this.ending || await this.going()) return 'Ett test är redan i gång.';
        this.starting = true;
        const { pid: _, ...setup } = asked;
        try {
            await io.wake();
            const before = await this.stats();
            if (!before) return 'Servern svarar inte, så testet kan inte starta.';
            const id = io.now().toString(36);
            let around: Around = null;
            if (asked.at === 'player') {
                const p = await io.place(id, asked.pid!);
                if (!p) return 'Spelaren syns inte på kartan just nu.';
                around = { ...p, r: GATHERED };
            } else if (asked.at !== 'spread') around = { x: PLACES[asked.at].x, z: PLACES[asked.at].z, r: GATHERED };
            const groups = Math.ceil(setup.players / PER_OBJECT);
            const run: Run = {
                id, setup, commit, started: io.now(), ended: null, why: null, text: '', rows: [], first: null, sent: 0, errors: 0, error: '', half: -1, late: -1, latest: -1, slow: false, held: true, left: -1,
                memLimit: before.memLimit, cpuLimit: before.cpuLimit,
            };
            this.g = { run, groups, strained: 0, silent: 0, clean: strains(sampleOf(before.now), before.memLimit, []).length === 0, late: [], own: [], tail: [] };
            await io.put(RUN, this.g);
            await io.beats(true);
            try {
                await Promise.all(Array.from({ length: groups }, (_, i) => {
                    const first = Math.floor(i * setup.players / groups), count = Math.floor((i + 1) * setup.players / groups) - first;
                    return io.start(i, { run: id, first, count, all: setup.players, arrive: setup.arrive, around });
                }));
            } catch (e) {
                await this.end('failed', `Testet kom inte i gång (${(e as Error).message}).`);
                return 'Testet kom inte i gång.';
            }
            return '';
        } catch (e) {
            return `Testet kom inte i gång (${(e as Error).message}).`;
        } finally {
            this.starting = false;
        }
    }

    /** Every BEAT ms while a test is under way. */
    async beat(): Promise<void> {
        const g = await this.going(), { io } = this;
        if (!g) { await io.beats(false); return; }
        if (this.ending) return this.ending;
        // an object that died between stopping the test and keeping it
        if (g.run.why) return this.end(g.run.why, g.run.text);
        if (this.starting || this.beating) return;
        this.beating = true;
        try {
            const [parts, stats] = await Promise.all([
                Promise.all(Array.from({ length: g.groups }, (_, i) => io.beat(i, g.run.id).catch(() => null))),
                this.stats(),
            ]);
            if (this.ending || this.g !== g) return;
            const said = this.judge(g, parts, stats);
            if (said) return await this.end(...said);
            await io.put(RUN, g);
        } finally {
            this.beating = false;
        }
    }

    /** Asked again at once when there is no answer: the server may have closed the idle connection the
     *  question went out on. */
    private async stats(): Promise<ServerStats | null> {
        const ask = () => this.io.stats().catch(() => null);
        return await ask() ?? await ask();
    }

    /** Takes in a beat's figures; why to stop, if it should. */
    private judge(g: Going, parts: (Part | null)[], stats: ServerStats | null): [Why, string] | null {
        const { run } = g, { guard, minutes } = run.setup, now = this.io.now(), at = (now - run.started) / 1000;
        if (parts.some((x) => x === null)) return ['failed', 'En del av testet startade om, oftast för att en ny version av spelet lades ut.'];
        const p = joinParts(parts.filter((x) => x !== null)), was = run.rows.at(-1)?.at ?? 0, span = Math.max(1, at - was);
        const s: Sample | null = stats && sampleOf(stats.now), late = new Spread(p.late), own = new Spread(p.own), round = new Spread(p.round), steps = new Tail(), told = stats?.steps;
        for (const x of parts) steps.join(x!.steps ?? []);
        const per = (n: number) => Math.round(n / span / Math.max(1, p.here));
        run.sent += p.inSize;
        run.errors += p.errors;
        run.error = p.error || run.error;
        const row: Row = {
            at: Math.round(at), here: p.here, wanted: p.wanted, lost: p.lost, down: per(p.inSize), up: per(p.outSize),
            half: late.at(0.5), late: late.at(0.95), own: own.at(0.95),
            gap: s?.gap ?? -1, work: s?.work ?? -1, workMax: s?.workMax ?? -1, lates: s && s.ticks > 0 ? s.late / s.ticks : -1, mem: s?.mem ?? -1, cpu: s?.cpu ?? -1, throttled: s?.throttled ?? -1,
            real: s?.players ?? -1,
        };
        if (p.quickest >= 0) row.trip = { round: [p.quickest, round.at(0.5), round.at(0.95)], out: middle(p.out), in: middle(p.in) };
        const latest = steps.latest(0.05);
        if (latest) row.steps = latest;
        if (told && told.span > 0) {
            const b = row.beat = beatOf(told);
            Object.assign(row, {
                gap: told.gap, work: b.work[0], workMax: b.work[2], lates: b.n ? told.tardy / b.n : -1, cpu: told.process < 0 ? row.cpu : told.process / told.span,
                throttled: told.periods < 0 ? row.throttled : told.periods === 0 ? 0 : told.held / told.periods,
            });
        }
        // a limit the server can't see: that it was never held back is no news
        if (stats?.unseen) row.throttled = -1;
        run.rows.push(row);
        const all = new Spread(g.late), mine = new Spread(g.own);
        all.join(p.late); mine.join(p.own);
        const tail = new Tail(g.tail ??= []);
        if (at > run.setup.arrive + SETTLE) tail.join(steps.b);
        run.latestSteps = tail.latest(0.05) ?? undefined;
        run.half = all.at(0.5); run.late = all.at(0.95); run.latest = all.at(0.99);
        run.slow = mine.at(0.95) > OWN_MOST;
        if (s && !run.first) {
            const found = strains(s, stats!.memLimit, []);
            if (!found.length) g.clean = true;
            else if (g.clean || at > WARM) run.first = { at: row.at, here: row.here, text: found[0]! };
        }
        g.silent = stats ? 0 : g.silent + 1;
        if (g.silent >= STRAIN.silent) return ['gone', 'Servern svarade inte på två frågor i rad.'];
        if (p.error && !run.rows.some((r) => r.here > 0) && p.errors >= p.wanted) return ['failed', `Servern släppte inte in testspelarna (${p.error.slice(0, 80)}).`];
        if (run.sent >= MOST.gigabytes * 1e9) return ['traffic', `Testet har skickat ${MOST.gigabytes} GB, det mesta det får.`];
        if (at >= minutes * 60) return ['time', 'Tiden var ute.'];
        const over = tooMuch(row, stats?.memLimit ?? -1);
        if (over) g.strained ||= now; else g.strained = 0;
        if (guard && over && now - g.strained >= STRAIN.seconds * 1000 - 500) return ['strained', `Servern var för ansträngd i ${STRAIN.seconds} sekunder: ${over}.`];
        return null;
    }

    /** Stops the test under way: every connection is closed, and the server asked whether any is left. */
    async end(why: Why, text: string): Promise<void> {
        const g = await this.going();
        if (!g) return;
        return this.ending ??= this.finish(g, why, text).finally(() => { this.ending = null; });
    }

    private async finish(g: Going, why: Why, text: string): Promise<void> {
        const { io } = this, { run } = g;
        run.why = why; run.text = text;
        await io.put(RUN, g);
        // an object that doesn't answer stops by itself when it hears nothing (group.ts ALONE)
        await Promise.all(Array.from({ length: g.groups }, (_, i) => io.stop(i).catch(() => undefined)));
        const until = io.now() + PATIENCE;
        for (;;) {
            const s = await this.stats();
            run.left = s ? sampleOf(s.now).tests : -1;
            if (run.left === 0 || io.now() >= until || (!s && why !== 'asked' && why !== 'time')) break;
            await io.sleep(1000);
        }
        run.ended = io.now();
        const { rows: _, ...head } = run, heads = [head, ...(await io.get<RunHead[]>(HEADS) ?? []).filter((r) => r.id !== run.id)];
        await io.put(KEPT_RUN(run.id), run);
        await io.put(HEADS, heads.slice(0, KEPT.runs));
        for (const old of heads.slice(KEPT.runs)) await io.remove(KEPT_RUN(old.id));
        await io.over?.(run).catch((e: Error) => console.error(`writing the run down failed: ${e.message}`));
        await io.remove(RUN);
        await io.beats(false);
        this.g = null;
    }

    async view(): Promise<LoadView> {
        const g = await this.going(), runs = await this.io.get<RunHead[]>(HEADS) ?? [];
        return { run: g?.run ?? (runs[0] ? await this.kept(runs[0].id) : null), going: !!g, setups: await this.io.get<Setup[]>(SETUPS) ?? [], runs };
    }

    async kept(id: string): Promise<Run | null> {
        return await this.io.get<Run>(KEPT_RUN(id)) ?? null;
    }

    /** A setup is kept under its name: the same name again is the same setup changed. */
    async keep(s: Setup): Promise<void> {
        await this.io.put(SETUPS, [s, ...(await this.io.get<Setup[]>(SETUPS) ?? []).filter((o) => o.name !== s.name)].slice(0, KEPT.setups));
    }
    async forget(name: string): Promise<void> {
        await this.io.put(SETUPS, (await this.io.get<Setup[]>(SETUPS) ?? []).filter((o) => o.name !== name));
    }
}

/** Which limit of STRAIN is passed, in plain words, or ''. */
export function tooMuch(r: Row, memLimit: number): string {
    if (r.lates > STRAIN.late) return `${Math.round(r.lates * 100)} % av stans uppdateringar var sena (gräns ${STRAIN.late * 100} %)`;
    if (r.late > STRAIN.snapshots) return `det spelarna får veta kom ${r.late} ms sent (gräns ${STRAIN.snapshots} ms)`;
    if (memLimit > 0 && r.mem > memLimit * STRAIN.memory) return `minnet var fullt till ${Math.round(r.mem / memLimit * 100)} % (gräns ${STRAIN.memory * 100} %)`;
    return '';
}
