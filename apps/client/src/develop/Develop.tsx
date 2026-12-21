// The develop board, the admin page's tab Dev (/admin/#dev, admins only): the project's GitHub issues
// in three columns, by work type and category, assigned to admins and handed to Claude. Design: docs/design/develop.md. Every
// rule is the server's (packages/protocol/src/develop.ts); here it only shows and asks.
import { component } from 'sigx';
import { CATEGORY_NAMES, checklistOf, pathsOf, PULL_EPIC_HOW, type PullCard, DEVELOP_PATH, NEW_ISSUE, textOf, STATUS_NAMES, STATUSES, WORK_TYPE_NAMES, WORK_TYPES, type Card, type Category, type ClaudeStarted, type DevelopView, type IssueView, type Status, type WorkType } from '@elmhood/protocol';
import { call } from '../admin/api.ts';

const EVERY = 30_000;
/** the admin page's address for the tab, and for a card in it: #dev, #dev/12 */
export const DEV_HASH = '#dev';
const cardHash = (n: number) => `${DEV_HASH}/${n}`;
/** Klart shows the newest this many, until asked for more. */
const DONE_SHOWN = 30;
const NOTE_MAX = 600;

const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'short' });
const when = (ms: number) => day.format(ms);
const initials = (name: string) => name.split(/\s+/).map((w) => [...w][0] ?? '').join('').slice(0, 2).toUpperCase();

type Who = '' | 'mine' | 'none' | string;
/** which epic's issues: all, those in none, or one */
type EpicPick = '' | 'none' | number;
const short = (t: string, n = 26) => ([...t].length > n ? `${[...t].slice(0, n - 1).join('').trimEnd()}…` : t);

export const Develop = component<{ lost: () => void }>((ctx) => {
    const ui = ctx.signal({
        view: null as DevelopView | null,
        /** why there is no board: no answer, or signed out meanwhile */
        failed: '',
        /** filters */
        type: '' as '' | WorkType, category: '' as '' | Category, who: '' as Who, text: '', epic: '' as EpicPick,
        /** the form for a new issue */
        making: false, newType: 'story' as WorkType, newTitle: '', newText: '', newChecks: '', newEpic: 0, newPaths: '',
        /** on a phone one column at a time */
        column: 'backlog' as Status,
        moreDone: false,
        /** the card opened, its text when it has come, and the Claude prompt */
        open: 0, issue: null as IssueView | null, asking: false, claudeNote: '', started: '',
        busy: false, error: '', note: '',
    });

    const load = async () => {
        const r = await call<DevelopView>(DEVELOP_PATH);
        if (r.data) { ui.view = r.data; ui.failed = ''; return; }
        if (r.code === 'sign-in') { ctx.props.lost(); return; }
        if (ui.view) { ui.error = r.error; return; }
        ui.failed = r.error;
    };
    const fromHash = () => {
        const n = Number(location.hash.startsWith(`${DEV_HASH}/`) ? location.hash.slice(DEV_HASH.length + 1) : NaN);
        if (Number.isInteger(n) && n > 0) void openCard(n);
    };
    void load().then(fromHash);
    const timer = setInterval(() => { if (!document.hidden && ui.view && !ui.busy) void load(); }, EVERY);
    addEventListener('hashchange', fromHash);
    ctx.onUnmounted(() => { clearInterval(timer); removeEventListener('hashchange', fromHash); });

    const card = (n: number) => ui.view?.cards.find((c) => c.n === n);
    async function openCard(n: number) {
        ui.open = n; ui.issue = null; ui.asking = false; ui.claudeNote = ''; ui.started = ''; ui.error = ''; ui.note = '';
        if (location.hash !== cardHash(n)) history.replaceState(null, '', cardHash(n));
        const r = await call<IssueView>(`${DEVELOP_PATH}/issue?n=${n}`);
        if (ui.open !== n) return;
        if (r.data) ui.issue = r.data; else ui.error = r.error;
    }
    const shut = () => { ui.open = 0; ui.issue = null; ui.asking = false; history.replaceState(null, '', DEV_HASH); };

    /** does it, says so, shows the board as it is now */
    const send = async <T,>(path: string, body: object, said: string): Promise<T | null> => {
        if (ui.busy) return null;
        ui.busy = true; ui.error = ''; ui.note = '';
        const r = await call<T>(DEVELOP_PATH + path, body);
        ui.busy = false;
        if ('status' in r) {
            if (r.code === 'sign-in') ctx.props.lost(); else ui.error = r.error;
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
        return v.cards.filter((c) => c.type !== 'epic' && (!ui.type || c.type === ui.type)
            && (ui.epic === '' || (ui.epic === 'none' ? !c.of || !epicOf(v, c.of) : c.of === ui.epic)) && (!ui.category || c.category === ui.category)
            && (!ui.who || (ui.who === 'mine' ? c.to?.pid === v.me.pid : ui.who === 'none' ? !c.to : c.to?.pid === ui.who))
            && (!t || c.title.toLowerCase().includes(t) || `#${c.n}` === t || String(c.n) === t));
    };
    const epicOf = (v: DevelopView, n: number) => v.cards.find((c) => c.n === n && c.type === 'epic');
    const epics = (v: DevelopView) => v.cards.filter((c) => c.type === 'epic').sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || a.n - b.n);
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
                    {c.of && (epicOf(v, c.of) ? <span class="dv-epicchip">{short(epicOf(v, c.of)!.title)}</span> : <span>del av #{c.of}</span>)}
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

    /** the epics above the board: sparkling, with how far they have come; a press shows its issues */
    const epicStrip = (v: DevelopView) => {
        const list = epics(v);
        return (
            <section class="dv-epics" aria-label="Epics">
                <h2>Epics <i>{list.filter((e) => e.status !== 'done').length}</i></h2>
                <ul>
                    {list.map((e) => {
                        const of = v.cards.filter((c) => c.of === e.n);
                        const done = of.filter((c) => c.status === 'done').length;
                        const share = e.checks ? e.checks.done / e.checks.total : of.length ? done / of.length : 0;
                        const prs = v.pulls.filter((p) => p.epic === e.n).length;
                        return (
                            <li key={e.n}>
                                <div class={`dv-epic${ui.epic === e.n ? ' on' : ''}${e.status === 'done' ? ' done' : ''}`}>
                                    <button class="dv-epic-open" onClick={() => void openCard(e.n)}>
                                        <span class="dv-n">#{e.n}</span>
                                        <span class="dv-title">{e.title}</span>
                                        <span class="dv-bar" aria-hidden="true"><span style={{ width: `${Math.round(share * 100)}%` }} /></span>
                                        <span class="dv-meta">{e.checks ? `${e.checks.done}/${e.checks.total} delmål` : 'inga delmål'} · {of.length ? `${done}/${of.length} issues klara` : 'inga issues än'}{prs ? ` · ${prs} PR` : ''}</span>
                                    </button>
                                    <button class="dv-epic-show" aria-pressed={ui.epic === e.n} onClick={() => { ui.epic = ui.epic === e.n ? '' : e.n; }}>{ui.epic === e.n ? 'Visar dess issues' : 'Visa dess issues'}</button>
                                </div>
                            </li>
                        );
                    })}
                    {!v.readOnly && <li><button class="dv-epic dv-epic-new" onClick={() => startNew('epic')}>+ Ny epic</button></li>}
                </ul>
            </section>
        );
    };

    const startNew = (type: WorkType, epic = 0) => {
        ui.making = true; ui.newType = type; ui.newTitle = ''; ui.newText = ''; ui.newChecks = ''; ui.newEpic = epic; ui.newPaths = ''; ui.error = ''; ui.note = '';
    };
    const makeIssue = (v: DevelopView) => {
        const checks = ui.newChecks.split('\n').map((x) => x.trim()).filter(Boolean);
        const epic = ui.newType !== 'epic' && ui.newEpic ? ui.newEpic : null;
        const paths = ui.newType === 'epic' ? ui.newPaths.split('\n').map((x) => x.trim()).filter(Boolean) : [];
        void send<{ n: number }>('/create', { type: ui.newType, title: ui.newTitle, text: ui.newText, checks, epic, paths }, `${WORK_TYPE_NAMES[ui.newType]} skapad.`).then((r) => {
            if (!r) return;
            ui.making = false;
            ui.note = `${WORK_TYPE_NAMES[ui.newType]} #${r.n} är skapad${epic && epicOf(v, epic) ? ` i ${epicOf(v, epic)!.title}` : ''}.`;
        });
    };
    const newForm = (v: DevelopView) => (
        <div class="dv-shade" onClick={(e: Event) => { if (e.target === e.currentTarget) ui.making = false; }}>
            <aside class="dv-detail" role="dialog" aria-modal="true" aria-label="Nytt issue">
                <header class="dv-dhead"><h2>Nytt issue</h2><button class="ad-btn dv-x" onClick={() => { ui.making = false; }} aria-label="Stäng">✕</button></header>
                {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
                <form class="ad-form dv-new" onSubmit={(e: Event) => { e.preventDefault(); makeIssue(v); }}>
                    <div class="dv-field"><b>Typ</b><div class="ad-row">
                        {WORK_TYPES.map((t) => <button type="button" class={`ad-btn${ui.newType === t ? ' yellow' : ''}`} aria-pressed={ui.newType === t} onClick={() => { ui.newType = t; }}>{WORK_TYPE_NAMES[t]}</button>)}
                    </div></div>
                    <label>Titel
                        <input required minLength={3} maxLength={NEW_ISSUE.title} value={ui.newTitle} onInput={(e: Event) => { ui.newTitle = (e.target as HTMLInputElement).value; }} />
                    </label>
                    <label>{ui.newType === 'epic' ? 'Beskrivning: vad epicen ska uppnå' : ui.newType === 'bug' ? 'Vad händer, och vad borde hända?' : 'Beskrivning'}
                        <textarea rows={5} maxLength={NEW_ISSUE.text} value={ui.newText} onInput={(e: Event) => { ui.newText = (e.target as HTMLTextAreaElement).value; }} />
                    </label>
                    <label>{ui.newType === 'epic' ? 'Delmål och definition of done, en per rad' : 'Klart när (valfritt), en per rad'}
                        <textarea rows={ui.newType === 'epic' ? 6 : 3} value={ui.newChecks} onInput={(e: Event) => { ui.newChecks = (e.target as HTMLTextAreaElement).value; }} />
                    </label>
                    {ui.newType === 'epic' && <label>Mappar i repot (valfritt), en per rad: pull requests som mest ändrar filer där kopplas till epicen av sig själva
                        <textarea rows={3} placeholder={'apps/client/src/radio/\ntown/radio/'} value={ui.newPaths} onInput={(e: Event) => { ui.newPaths = (e.target as HTMLTextAreaElement).value; }} />
                    </label>}
                    {ui.newType !== 'epic' && <label>Epic
                        <select onChange={(e: Event) => { ui.newEpic = Number((e.target as HTMLSelectElement).value); }}>
                            <option value="0" selected={!ui.newEpic}>Ingen</option>
                            {epics(v).filter((x) => x.status !== 'done').map((x) => <option value={String(x.n)} selected={ui.newEpic === x.n}>{x.title}</option>)}
                        </select>
                    </label>}
                    <div class="ad-row"><button class="ad-btn yellow" type="submit" disabled={ui.busy}>Skapa {WORK_TYPE_NAMES[ui.newType].toLowerCase()}</button><button class="ad-btn" type="button" onClick={() => { ui.making = false; }}>Avbryt</button></div>
                    <p class="dv-sub">Issuet skapas på GitHub ({v.repo}) med etiketten för sin typ.</p>
                </form>
            </aside>
        </div>
    );

    const tick = (c: Card, i: number, done: boolean) => void send('/check', { n: c.n, i, done }, done ? 'Avbockad.' : 'Inte klar längre.').then(async () => {
        const r = await call<IssueView>(`${DEVELOP_PATH}/issue?n=${c.n}`);
        if (r.data && ui.open === c.n) ui.issue = r.data;
    });
    const setEpic = (c: Card, epic: number) => void send('/epic', { n: c.n, epic: epic || null }, epic ? `#${c.n} hör nu till ${epicOf(ui.view!, epic)?.title ?? `#${epic}`}.` : `#${c.n} hör inte till någon epic.`).then(async () => {
        const r = await call<IssueView>(`${DEVELOP_PATH}/issue?n=${c.n}`);
        if (r.data && ui.open === c.n) ui.issue = r.data;
    });

    /** an epic opened: what it is for, its checklist to tick, its issues */
    /** open pull requests, each a link to GitHub, with how its epic was found */
    const prList = (list: PullCard[], none: string) => list.length ? (
        <ul class="dv-parts dv-prs">{list.map((p) => (
            <li><a class="dv-part" href={p.url} target="_blank" rel="noopener noreferrer"><span class="dv-pr">PR</span> #{p.n} {p.title}{p.draft || p.how ? <small>{[p.draft ? 'utkast' : '', p.how ? PULL_EPIC_HOW[p.how] : ''].filter(Boolean).join(' · ')}</small> : null}</a></li>
        ))}</ul>
    ) : <p class="dv-sub">{none}</p>;
    const epicBody = (v: DevelopView, c: Card, i: IssueView) => {
        const list = checklistOf(i.body), parts = v.cards.filter((x) => x.of === c.n), folders = pathsOf(i.body);
        return <>
            <p class="ad-text">{textOf(i.body) || 'Ingen beskrivning.'}</p>
            <div class="dv-checks"><b>Delmål och definition of done</b>
                {list.length ? <ul>{list.map((k, at) => (
                    <li><label class="dv-tick"><input type="checkbox" checked={k.done} disabled={ui.busy || v.readOnly} onChange={(e: Event) => tick(c, at, (e.target as HTMLInputElement).checked)} /><span class={k.done ? 'done' : ''}>{k.text}</span></label></li>
                ))}</ul> : <p class="dv-sub">Ingen checklista än: skriv `- [ ] något` på egna rader i issuet på GitHub.</p>}
            </div>
            {folders.length > 0 && <p class="dv-sub">Pull requests i {folders.map((f, k) => <>{k ? ', ' : ''}<code>{f}</code></>)} kopplas hit av sig själva.</p>}
            <div class="dv-checks"><b>Issues i epicen ({parts.length})</b>
                {parts.length ? <ul class="dv-parts">{parts.map((x) => (
                    <li><button class="dv-part" onClick={() => void openCard(x.n)}><span class={`dv-type ${x.type}`}>{WORK_TYPE_NAMES[x.type]}</span> #{x.n} {x.title} <small>{STATUS_NAMES[x.status]}</small></button></li>
                ))}</ul> : <p class="dv-sub">Inga än.</p>}
                <div class="dv-checks"><b>Pull requests ({v.pulls.filter((p) => p.epic === c.n).length})</b>
                    {prList(v.pulls.filter((p) => p.epic === c.n), 'Inga öppna.')}
                </div>
                {!v.readOnly && <div class="ad-row"><button class="ad-btn" onClick={() => { shut(); startNew('story', c.n); }}>+ Story i epicen</button><button class="ad-btn" onClick={() => { shut(); startNew('bug', c.n); }}>+ Bugg i epicen</button></div>}
            </div>
        </>;
    };

    const detail = (v: DevelopView, c: Card) => (
        <div class="dv-shade" onClick={(e: Event) => { if (e.target === e.currentTarget) shut(); }}>
            <aside class={`dv-detail${c.type === 'epic' ? ' is-epic' : ''}`} role="dialog" aria-modal="true" aria-label={`#${c.n} ${c.title}`}>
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
                    {STATUSES.map((s) => <button class={`ad-btn${c.status === s ? ' yellow' : ''}`} aria-pressed={c.status === s} disabled={ui.busy || v.readOnly || c.status === s} onClick={() => move(c, s)}>{STATUS_NAMES[s]}</button>)}
                </div></div>
                <div class="dv-field"><b>Typ{!c.typeSet && <small> (gissad)</small>}</b><div class="ad-row">
                    {WORK_TYPES.map((t) => <button class={`ad-btn${c.type === t && c.typeSet ? ' yellow' : ''}`} aria-pressed={c.type === t} disabled={ui.busy || v.readOnly || (c.type === t && c.typeSet)} onClick={() => setType(c, t)}>{WORK_TYPE_NAMES[t]}</button>)}
                </div></div>
                <label class="dv-field"><b>Tilldelat</b>
                    <select disabled={ui.busy} onChange={(e: Event) => assign(c, (e.target as HTMLSelectElement).value)}>
                        <option value="" selected={!c.to}>Ingen</option>
                        {v.admins.map((a) => <option value={a.pid} selected={c.to?.pid === a.pid}>{a.name}{a.pid === v.me.pid ? ' (du)' : ''}</option>)}
                    </select>
                </label>

                {c.type !== 'epic' && <label class="dv-field"><b>Epic</b>
                    <select disabled={ui.busy || v.readOnly} onChange={(e: Event) => setEpic(c, Number((e.target as HTMLSelectElement).value))}>
                        <option value="0" selected={!c.of || !epicOf(v, c.of)}>Ingen</option>
                        {epics(v).filter((x) => x.status !== 'done' || x.n === c.of).map((x) => <option value={String(x.n)} selected={c.of === x.n}>{x.title}</option>)}
                    </select>
                </label>}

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
                    {!ui.issue ? <p class="dv-sub">Hämtar texten …</p> : c.type === 'epic' ? epicBody(v, c, ui.issue) : <>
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
        if (!v) return <p class={ui.failed ? 'ad-error' : 'ad-none'} role={ui.failed ? 'alert' : undefined}>{ui.failed || 'Hämtar tavlan…'}</p>;
        const cards = shown(v);
        const opened = ui.open ? card(ui.open) : undefined;
        return (
            <section class="dv-dev" aria-label="Dev">
                <div class="dv-tools"><span>{v.repo}</span>{!v.readOnly && <button class="ad-btn yellow" onClick={() => startNew('story')}>+ Nytt issue</button>}</div>
                {v.readOnly && <p class="ad-note dv-readonly">Tavlan läser från GitHub, några minuter i efterhand. Att flytta, skapa och ändra issues härifrån går när GitHub-nyckeln är inlagd. Tilldela går redan nu.</p>}
                {v.error && <p class="ad-error" role="alert">{v.error}</p>}
                {!opened && ui.note && <p class="ad-note" role="status">{ui.note}</p>}
                {!opened && !ui.making && ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
                {epicStrip(v)}
                <div class="dv-filters">
                    <nav class="ad-tabs" aria-label="Typ">
                        {([['', 'Allt'], ...WORK_TYPES.filter((t) => t !== 'epic').map((t) => [t, WORK_TYPE_NAMES[t]])] as ['' | WorkType, string][]).map(([t, label]) => (
                            <button class={ui.type === t ? 'on' : ''} aria-pressed={ui.type === t} onClick={() => { ui.type = t; }}>{label}<i>{v.cards.filter((c) => c.type !== 'epic' && (!t || c.type === t)).filter((c) => c.status !== 'done').length}</i></button>
                        ))}
                    </nav>
                    <select aria-label="Kategori" onChange={(e: Event) => { ui.category = (e.target as HTMLSelectElement).value as Category; }}>
                        <option value="">Alla kategorier</option>
                        {(Object.keys(CATEGORY_NAMES) as Category[]).map((k) => <option value={k} selected={ui.category === k}>{CATEGORY_NAMES[k]}</option>)}
                    </select>
                    <select aria-label="Epic" onChange={(e: Event) => { const x = (e.target as HTMLSelectElement).value; ui.epic = x === '' || x === 'none' ? x : Number(x); }}>
                        <option value="" selected={ui.epic === ''}>Alla epics</option>
                        <option value="none" selected={ui.epic === 'none'}>Utan epic</option>
                        {epics(v).map((x) => <option value={String(x.n)} selected={ui.epic === x.n}>{x.title}</option>)}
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
                {v.pulls.some((p) => !p.epic) && <details class="dv-loose">
                    <summary>Pull requests utan epic ({v.pulls.filter((p) => !p.epic).length})</summary>
                    {prList(v.pulls.filter((p) => !p.epic), '')}
                </details>}
                {opened && detail(v, opened)}
                {ui.making && newForm(v)}
            </section>
        );
    };
});
