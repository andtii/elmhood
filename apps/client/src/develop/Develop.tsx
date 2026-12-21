// The develop board (/develop/, admins only): the project's GitHub issues in three columns, by work
// type and category, assigned to admins and handed to Claude. Design: docs/design/develop.md. Every
// rule is the server's (packages/protocol/src/develop.ts); here it only shows and asks.
import { component } from 'sigx';
import { CATEGORY_NAMES, DEVELOP_PATH, STATUS_NAMES, STATUSES, WORK_TYPE_NAMES, WORK_TYPES, type Card, type Category, type ClaudeStarted, type DevelopView, type IssueView, type Status, type WorkType } from '@elmhood/protocol';
import { call } from '../admin/api.ts';
import { Gate, type GateState } from '../admin/Gate.tsx';

const EVERY = 30_000;
/** Klart shows the newest this many, until asked for more. */
const DONE_SHOWN = 30;
const NOTE_MAX = 600;

const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'short' });
const when = (ms: number) => day.format(ms);
const initials = (name: string) => name.split(/\s+/).map((w) => [...w][0] ?? '').join('').slice(0, 2).toUpperCase();

type Who = '' | 'mine' | 'none' | string;

export const Develop = component((ctx) => {
    const ui = ctx.signal({
        view: null as DevelopView | null,
        gate: { gate: '', text: '' } as GateState,
        /** filters */
        type: '' as '' | WorkType, category: '' as '' | Category, who: '' as Who, text: '',
        /** on a phone one column at a time */
        column: 'backlog' as Status,
        moreDone: false,
        /** the card opened, its text when it has come, and the Claude prompt */
        open: 0, issue: null as IssueView | null, asking: false, claudeNote: '', started: '',
        busy: false, error: '', note: '',
    });

    const load = async () => {
        const r = await call<DevelopView>(DEVELOP_PATH);
        if (r.data) { ui.view = r.data; ui.gate = { gate: '', text: '' }; return; }
        if (r.code === 'sign-in') ui.gate = { gate: 'sign-in', text: '' };
        else if (r.status === 403 || r.status === 404) ui.gate = { gate: 'no', text: r.error };
        else if (ui.view) { ui.error = r.error; return; }
        else ui.gate = { gate: '', text: r.error };
        ui.view = null;
    };
    const fromHash = () => { const n = Number(location.hash.slice(1)); if (Number.isInteger(n) && n > 0) void openCard(n); };
    void load().then(fromHash);
    const timer = setInterval(() => { if (!document.hidden && ui.view && !ui.busy) void load(); }, EVERY);
    addEventListener('hashchange', fromHash);
    ctx.onUnmounted(() => { clearInterval(timer); removeEventListener('hashchange', fromHash); });

    const card = (n: number) => ui.view?.cards.find((c) => c.n === n);
    async function openCard(n: number) {
        ui.open = n; ui.issue = null; ui.asking = false; ui.claudeNote = ''; ui.started = ''; ui.error = ''; ui.note = '';
        if (location.hash !== `#${n}`) history.replaceState(null, '', `#${n}`);
        const r = await call<IssueView>(`${DEVELOP_PATH}/issue?n=${n}`);
        if (ui.open !== n) return;
        if (r.data) ui.issue = r.data; else ui.error = r.error;
    }
    const shut = () => { ui.open = 0; ui.issue = null; ui.asking = false; history.replaceState(null, '', location.pathname); };

    /** does it, says so, shows the board as it is now */
    const send = async <T,>(path: string, body: object, said: string): Promise<T | null> => {
        if (ui.busy) return null;
        ui.busy = true; ui.error = ''; ui.note = '';
        const r = await call<T>(DEVELOP_PATH + path, body);
        ui.busy = false;
        if ('status' in r) {
            if (r.code === 'sign-in') await load(); else ui.error = r.error;
            return null;
        }
        ui.note = said;
        await load();
        return r.data as T;
    };
    const move = (c: Card, to: Status) => void send('/move', { n: c.n, to }, `#${c.n} ligger nu i ${STATUS_NAMES[to]}.`);
    const setType = (c: Card, type: WorkType) => void send('/type', { n: c.n, type }, `#${c.n} är nu ${WORK_TYPE_NAMES[type].toLowerCase()}.`);
    const assign = (c: Card, pid: string) => {
        const who = ui.view!.admins.find((a) => a.pid === pid);
        void send<{ mailed?: boolean }>('/assign', { n: c.n, pid: pid || null }, who ? `#${c.n} är tilldelat ${who.name}.` : `#${c.n} är inte tilldelat någon.`).then((r) => {
            if (r && who && who.pid !== ui.view!.me.pid) ui.note += r.mailed ? ' Hen har fått ett mejl och får se det i spelet.' : ' Hen får se det i spelet nästa gång.';
        });
    };
    const toClaude = (c: Card) => void send<ClaudeStarted>('/claude', { n: c.n, note: ui.claudeNote }, `Claude jobbar nu med #${c.n}.`).then((r) => {
        if (r) { ui.started = r.url; ui.asking = false; }
    });

    const shown = (v: DevelopView) => {
        const t = ui.text.trim().toLowerCase();
        return v.cards.filter((c) => (!ui.type || c.type === ui.type) && (!ui.category || c.category === ui.category)
            && (!ui.who || (ui.who === 'mine' ? c.to?.pid === v.me.pid : ui.who === 'none' ? !c.to : c.to?.pid === ui.who))
            && (!t || c.title.toLowerCase().includes(t) || `#${c.n}` === t || String(c.n) === t));
    };
    /** an epic's parts: how many are done of how many */
    const parts = (v: DevelopView, n: number) => {
        const of = v.cards.filter((c) => c.of === n);
        return of.length ? `${of.filter((c) => c.status === 'done').length}/${of.length} klara` : '';
    };

    const tile = (v: DevelopView, c: Card) => (
        <li key={c.n}>
            <button class={`dv-card ${c.type}`} onClick={() => void openCard(c.n)} aria-label={`#${c.n} ${c.title}`}>
                <span class="dv-top"><span class={`dv-type ${c.type}`}>{WORK_TYPE_NAMES[c.type]}</span><span class="dv-n">#{c.n}</span>{c.to && <span class="dv-who" title={c.to.name}>{initials(c.to.name)}</span>}</span>
                <span class="dv-title">{c.title}</span>
                <span class="dv-meta">
                    <span>{CATEGORY_NAMES[c.category]}</span>
                    {c.type === 'epic' && parts(v, c.n) && <span>{parts(v, c.n)}</span>}
                    {c.of && <span>del av #{c.of}</span>}
                    {c.pulls.length > 0 && <span class="dv-pr">PR #{c.pulls[0]}</span>}
                    {c.claude && <span class="dv-claude">Claude</span>}
                    {c.note && <span>från en lapp</span>}
                </span>
            </button>
        </li>
    );

    const column = (v: DevelopView, s: Status, cards: Card[]) => {
        const all = cards.filter((c) => c.status === s).sort((a, b) => s === 'done' ? b.updated - a.updated : (a.type === 'epic' ? 0 : 1) - (b.type === 'epic' ? 0 : 1) || b.updated - a.updated);
        const list = s === 'done' && !ui.moreDone ? all.slice(0, DONE_SHOWN) : all;
        return (
            <section class={`dv-col${ui.column === s ? ' on' : ''}`} aria-label={STATUS_NAMES[s]}>
                <h2>{STATUS_NAMES[s]} <i>{all.length}</i></h2>
                {list.length ? <ul>{list.map((c) => tile(v, c))}</ul> : <p class="ad-none">Inget här.</p>}
                {list.length < all.length && <button class="ad-btn" onClick={() => { ui.moreDone = true; }}>Visa alla {all.length}</button>}
            </section>
        );
    };

    const detail = (v: DevelopView, c: Card) => (
        <div class="dv-shade" onClick={(e: Event) => { if (e.target === e.currentTarget) shut(); }}>
            <aside class="dv-detail" role="dialog" aria-modal="true" aria-label={`#${c.n} ${c.title}`}>
                <header class="dv-dhead">
                    <span class={`dv-type ${c.type}`}>{WORK_TYPE_NAMES[c.type]}</span>
                    <a href={c.url} target="_blank" rel="noopener noreferrer">#{c.n} på GitHub</a>
                    <button class="ad-btn dv-x" onClick={shut} aria-label="Stäng">✕</button>
                </header>
                <h2>{c.title}</h2>
                <p class="dv-sub">{CATEGORY_NAMES[c.category]} · skapad {when(c.at)}{c.of ? ` · del av #${c.of}` : ''}{c.pulls.length ? ` · PR ${c.pulls.map((p) => `#${p}`).join(', ')}` : ''}</p>
                {ui.note && <p class="ad-note" role="status">{ui.note}</p>}
                {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}

                <div class="dv-field"><b>Kolumn</b><div class="ad-row">
                    {STATUSES.map((s) => <button class={`ad-btn${c.status === s ? ' yellow' : ''}`} aria-pressed={c.status === s} disabled={ui.busy || c.status === s} onClick={() => move(c, s)}>{STATUS_NAMES[s]}</button>)}
                </div></div>
                <div class="dv-field"><b>Typ{!c.typeSet && <small> (gissad)</small>}</b><div class="ad-row">
                    {WORK_TYPES.map((t) => <button class={`ad-btn${c.type === t && c.typeSet ? ' yellow' : ''}`} aria-pressed={c.type === t} disabled={ui.busy || (c.type === t && c.typeSet)} onClick={() => setType(c, t)}>{WORK_TYPE_NAMES[t]}</button>)}
                </div></div>
                <label class="dv-field"><b>Tilldelat</b>
                    <select disabled={ui.busy} onChange={(e: Event) => assign(c, (e.target as HTMLSelectElement).value)}>
                        <option value="" selected={!c.to}>Ingen</option>
                        {v.admins.map((a) => <option value={a.pid} selected={c.to?.pid === a.pid}>{a.name}{a.pid === v.me.pid ? ' (du)' : ''}</option>)}
                    </select>
                </label>

                <div class="dv-claudebox">
                    {ui.started ? <p>En Claude-session jobbar med issuet. <a href={ui.started} target="_blank" rel="noopener noreferrer">Följ den här</a></p>
                        : !v.claude ? <p class="dv-sub">Claude är inte kopplat än: se docs/design/develop.md.</p>
                        : c.status === 'done' ? null
                        : ui.asking ? <div class="ad-form dv-ask">
                            <p><b>Vill du skicka #{c.n} till Claude?</b> En ny Claude-session startar, läser issuet och öppnar ett pull request som någon får granska. Det står på issuet att du skickade det.</p>
                            <label>Något Claude ska veta (valfritt)
                                <textarea maxLength={NOTE_MAX} rows={3} value={ui.claudeNote} onInput={(e: Event) => { ui.claudeNote = (e.target as HTMLTextAreaElement).value; }} />
                            </label>
                            <div class="ad-row"><button class="ad-btn yellow" disabled={ui.busy} onClick={() => toClaude(c)}>Ja, starta en session</button><button class="ad-btn" onClick={() => { ui.asking = false; }}>Avbryt</button></div>
                        </div>
                        : <button class="ad-btn dv-send" onClick={() => { ui.asking = true; ui.note = ''; ui.error = ''; }}>Skicka till Claude …</button>}
                </div>

                <div class="dv-body">
                    {!ui.issue ? <p class="dv-sub">Hämtar texten …</p> : <>
                        <p class="ad-text">{ui.issue.body.trim() || 'Ingen text.'}</p>
                        {ui.issue.comments.length > 0 && <ul class="dv-comments">{ui.issue.comments.map((k) => (
                            <li><small><b>{k.by}</b> {when(k.at)}</small><p class="ad-text">{k.text}</p></li>
                        ))}</ul>}
                    </>}
                </div>
            </aside>
        </div>
    );

    return () => {
        const v = ui.view;
        if (!v) return <Gate title="Verkstan" who="För admins." state={ui.gate} load={load} />;
        const cards = shown(v);
        const opened = ui.open ? card(ui.open) : undefined;
        return (
            <main class="ad-page dv-page">
                <header class="ad-head"><h1>Verkstan</h1><span>{v.me.name} · {v.repo}</span><a href="/">Till Älmhult</a><a class="ad-foto" href="/admin/">Ordning i stan</a></header>
                {v.error && <p class="ad-error" role="alert">{v.error}</p>}
                {!opened && ui.note && <p class="ad-note" role="status">{ui.note}</p>}
                {!opened && ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
                <div class="dv-filters">
                    <nav class="ad-tabs" aria-label="Typ">
                        {([['', 'Allt'], ...WORK_TYPES.map((t) => [t, WORK_TYPE_NAMES[t]])] as ['' | WorkType, string][]).map(([t, label]) => (
                            <button class={ui.type === t ? 'on' : ''} aria-pressed={ui.type === t} onClick={() => { ui.type = t; }}>{label}<i>{v.cards.filter((c) => !t || c.type === t).filter((c) => c.status !== 'done').length}</i></button>
                        ))}
                    </nav>
                    <select aria-label="Kategori" onChange={(e: Event) => { ui.category = (e.target as HTMLSelectElement).value as Category; }}>
                        <option value="">Alla kategorier</option>
                        {(Object.keys(CATEGORY_NAMES) as Category[]).map((k) => <option value={k} selected={ui.category === k}>{CATEGORY_NAMES[k]}</option>)}
                    </select>
                    <select aria-label="Tilldelat" onChange={(e: Event) => { ui.who = (e.target as HTMLSelectElement).value; }}>
                        <option value="">Alla</option>
                        <option value="mine" selected={ui.who === 'mine'}>Mina</option>
                        <option value="none" selected={ui.who === 'none'}>Inte tilldelade</option>
                        {v.admins.filter((a) => a.pid !== v.me.pid).map((a) => <option value={a.pid} selected={ui.who === a.pid}>{a.name}</option>)}
                    </select>
                    <input type="search" placeholder="Sök titel eller #nummer" aria-label="Sök" value={ui.text} onInput={(e: Event) => { ui.text = (e.target as HTMLInputElement).value; }} />
                </div>
                <nav class="ad-tabs dv-coltabs" aria-label="Kolumn">
                    {STATUSES.map((s) => <button class={ui.column === s ? 'on' : ''} aria-pressed={ui.column === s} onClick={() => { ui.column = s; }}>{STATUS_NAMES[s]}<i>{cards.filter((c) => c.status === s).length}</i></button>)}
                </nav>
                <div class="dv-board">{STATUSES.map((s) => column(v, s, cards))}</div>
                {opened && detail(v, opened)}
            </main>
        );
    };
});
