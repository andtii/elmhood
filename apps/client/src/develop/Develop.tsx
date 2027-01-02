// The develop board, Dev on the admin page (admins only), three of its pages: Tavlan (#dev), the project's
// GitHub issues, epics and open pull requests as cards in three columns, by work type and category,
// assigned to admins, dragged between the columns and handed to Claude; Epics (#epics); and Pull
// requests (#pull-requests), the same board with only them. Design: docs/design/develop.md. Every
// rule is the server's (packages/protocol/src/develop.ts); here it only shows and asks.
import { component } from 'sigx';
import { type NoteRequest, CATEGORY_NAMES, checklistOf, pathsOf, PULL_EPIC_HOW, type PullCard, DEVELOP_PATH, NEW_ISSUE, textOf, STATUS_NAMES, STATUSES, WORK_TYPE_NAMES, WORK_TYPES, type Card, type Category, type ClaudeStarted, type DevelopView, type IssueView, type Status, type WorkType } from '@elmhood/protocol';
import { call } from '../admin/api.ts';
import { head, segment } from '../admin/Head.tsx';
import { icon } from '../admin/icons.tsx';
import { cardHash, cardOf, PAGES } from '../admin/pages.ts';
import { poll } from '../net/poll.ts';
import { epicSum, epicSums, type EpicSum } from './epics.ts';
import { boardDrag } from './drag.ts';
import { requestList } from './Requests.tsx';

const EVERY = 30_000;
/** Klart shows the newest this many, until asked for more. */
const DONE_SHOWN = 30;
const NOTE_MAX = 600;

const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'short' });
const when = (ms: number) => day.format(ms);

const TAG: Record<WorkType, string> = { epic: 'purple', story: 'blue', bug: 'red' };
type Who = '' | 'mine' | 'none' | string;
/** what the type filter picks: a work type, or the pull requests */
type Kind = '' | WorkType | 'pull';
/** A card on the board: an issue (an epic too) or an open pull request, which is in Pågår while it is open. */
type Item = { n: number; status: Status; updated: number; card?: Card; pull?: PullCard };
const itemOf = (c: Card): Item => ({ n: c.n, status: c.status, updated: c.updated, card: c });
const pullItem = (p: PullCard): Item => ({ n: p.n, status: 'progress', updated: p.updated ?? 0, pull: p });
/** which epic's issues: all, those in none, or one */
type EpicPick = '' | 'none' | number;

export const Develop = component<{ page: 'dev' | 'epics' | 'pulls'; lost: () => void }>((ctx) => {
    const ui = ctx.signal({
        view: null as DevelopView | null,
        /** why there is no board: no answer, or signed out meanwhile */
        failed: '',
        /** filters */
        type: '' as Kind, category: '' as '' | Category, who: '' as Who, text: '', epic: '' as EpicPick,
        /** the form for a new issue */
        making: false, newType: 'story' as WorkType, newTitle: '', newText: '', newChecks: '', newEpic: 0, newPaths: '',
        /** on a phone one column at a time */
        column: 'backlog' as Status,
        moreDone: false,
        /** the card opened, its text when it has come, and the Claude prompt */
        open: 0, issue: null as IssueView | null, asking: false, claudeNote: '', started: '',
        /** the epics' texts, for their goals on the page of epics, and when each epic was last changed */
        texts: {} as Record<number, { at: number; body: string }>,
        busy: false, error: '', note: '',
    });

    const load = async () => {
        const r = await call<DevelopView>(DEVELOP_PATH);
        if (r.data) { ui.view = r.data; ui.failed = ''; return; }
        if (r.code === 'sign-in') { ctx.props.lost(); return; }
        if (ui.view) { ui.error = r.error; return; }
        ui.failed = r.error;
    };
    /** the card in the address (#dev/12) opens; any other address shuts the one open */
    const fromHash = () => {
        const n = cardOf(location.hash);
        if (n) { if (n !== ui.open) void openCard(n); } else { ui.open = 0; ui.making = false; }
        if (ctx.props.page === 'epics') void loadTexts();
    };
    /** the epics' goals, to be ticked on their page. Two questions to GitHub each, so not without a key. */
    const loadTexts = async () => {
        const v = ui.view;
        if (!v || v.readOnly) return;
        await Promise.all(epicSums(v).filter((e) => e.epic.status !== 'done' && e.epic.checks && ui.texts[e.epic.n]?.at !== e.epic.updated).map(({ epic }) => loadText(epic)));
    };
    const loadText = async (epic: Card) => {
        const r = await call<IssueView>(`${DEVELOP_PATH}/issue?n=${epic.n}`);
        if (r.data) ui.texts = { ...ui.texts, [epic.n]: { at: epic.updated, body: r.data.body } };
    };
    void load().then(fromHash);
    const poller = poll(async () => { if (ui.view && !ui.busy) { await load(); if (ctx.props.page === 'epics') await loadTexts(); } }, EVERY);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (ui.making) ui.making = false; else if (ui.open) shut(); } };
    // (after the admin page's own, which says which page it is)
    const moved = () => queueMicrotask(fromHash);
    addEventListener('hashchange', moved);
    addEventListener('keydown', key);
    ctx.onUnmounted(() => { poller.stop(); removeEventListener('hashchange', moved); removeEventListener('keydown', key); });

    const card = (n: number) => ui.view?.cards.find((c) => c.n === n);
    const pullOf = (n: number) => ui.view?.pulls.find((p) => p.n === n);
    // a card dragged to another column moves there; pull requests follow GitHub, and nothing moves without the key
    const drag = boardDrag((n) => !!ui.view && !ui.view.readOnly && !ui.busy && !!card(n), (n, to) => {
        const c = card(n);
        if (c && (STATUSES as string[]).includes(to)) move(c, to as Status);
    });
    ctx.onUnmounted(() => drag.stop());
    async function openCard(n: number) {
        ui.open = n; ui.issue = null; ui.asking = false; ui.claudeNote = ''; ui.started = ''; ui.error = ''; ui.note = '';
        if (location.hash !== cardHash(n)) history.replaceState(null, '', cardHash(n));
        if (pullOf(n)) return;
        const r = await call<IssueView>(`${DEVELOP_PATH}/issue?n=${n}`);
        if (ui.open !== n) return;
        if (r.data) ui.issue = r.data; else ui.error = r.error;
    }
    const shut = () => { ui.open = 0; ui.issue = null; ui.asking = false; history.replaceState(null, '', PAGES[ctx.props.page].hash); };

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
    const plan = (c: Card, on: boolean) => void send('/plan', { n: c.n, on }, on ? `#${c.n} är planerad: spelarna ser den på Planeras.` : `#${c.n} är inte planerad längre.`);
    const assign = (c: { n: number }, pid: string) => {
        const who = ui.view!.admins.find((a) => a.pid === pid);
        void send<{ mailed?: boolean }>('/assign', { n: c.n, pid: pid || null }, who ? `#${c.n} är tilldelad ${who.name}.` : `#${c.n} är inte tilldelad någon.`).then((r) => {
            if (r && who && who.pid !== ui.view!.me.pid) ui.note += r.mailed ? ' Hen har fått ett mejl och får se det i spelet.' : ' Hen får se det i spelet nästa gång.';
        });
    };
    const decide = (r: NoteRequest, approve: boolean) => void send<{ n?: number }>('/note', { id: r.id, approve }, approve ? 'Lappen är godkänd och har blivit ett issue.' : 'Lappen är avslagen och borta från listan. Den sitter kvar på tavlan i spelet.').then((x) => {
        if (x?.n) ui.note = `Lappen är godkänd: issue #${x.n}.`;
    });
    const toClaude = (c: Card) => void send<ClaudeStarted>('/claude', { n: c.n, note: ui.claudeNote }, `Claude jobbar nu med #${c.n}.`).then((r) => {
        if (r) { ui.started = r.url; ui.asking = false; }
    });

    /** the type filter: on the page of pull requests always them */
    const kind = (): Kind => (ctx.props.page === 'pulls' ? 'pull' : ui.type);
    /** the cards the filters let through: issues, epics and open pull requests */
    const shown = (v: DevelopView): Item[] => {
        const t = ui.text.trim().toLowerCase(), k = kind();
        const who = (to?: { pid: string }) => !ui.who || (ui.who === 'mine' ? to?.pid === v.me.pid : ui.who === 'none' ? !to : to?.pid === ui.who);
        const text = (n: number, title: string) => !t || title.toLowerCase().includes(t) || `#${n}` === t || String(n) === t;
        const inEpic = (of: number | undefined, self = 0) => ui.epic === '' || (ui.epic === 'none' ? !of || !epicOf(v, of) : of === ui.epic || self === ui.epic);
        const cards = k === 'pull' ? [] : v.cards.filter((c) => (!k || c.type === k) && inEpic(c.of, c.type === 'epic' ? c.n : 0)
            && (!ui.category || c.category === ui.category) && who(c.to) && text(c.n, c.title));
        const pulls = k && k !== 'pull' || ui.category ? [] : v.pulls.filter((p) => inEpic(p.epic) && who(p.to) && text(p.n, p.title));
        return [...cards.map(itemOf), ...pulls.map(pullItem)];
    };
    const epicOf = (v: DevelopView, n: number) => v.cards.find((c) => c.n === n && c.type === 'epic');
    const epics = (v: DevelopView) => epicSums(v).map((e) => e.epic);

    const typeTag = (t: WorkType) => <span class={`ad-tag ${TAG[t]}`}>{WORK_TYPE_NAMES[t]}</span>;
    /** one card: the same for an issue, an epic (with how far it has come) and a pull request */
    const tile = (v: DevelopView, it: Item) => {
        const c = it.card, p = it.pull;
        const of = c?.of ?? p?.epic, epic = of ? epicOf(v, of) : undefined, sum = c?.type === 'epic' ? epicSum(v, c) : undefined;
        const title = c?.title ?? p!.title, to = c?.to ?? p?.to;
        const where = epic ? epic.title : of ? `Del av #${of}` : c ? CATEGORY_NAMES[c.category] : 'Ingen epic';
        const movable = !!c && !v.readOnly;
        return (
            <li key={`${p ? 'p' : 'i'}${it.n}`} data-card={it.n}>
                <button class={`ad-card dv-card${movable ? ' dv-movable' : ''}${sum ? ' dv-epiccard' : ''}`} aria-label={`${p ? 'Pull request' : ''} #${it.n} ${title}`}
                    onPointerDown={(e: PointerEvent) => drag.down(e, it.n)} onClick={() => { if (!drag.dropped()) void openCard(it.n); }}>
                    <span class="dv-top">
                        {c ? typeTag(c.type) : <span class="ad-tag yellow">PR</span>}<span>#{it.n}</span>
                        {p?.draft && <span class="ad-tag">Utkast</span>}{c?.planned && <span class="ad-tag">Planerad</span>}{c?.claude && <span class="ad-tag">Claude</span>}
                        {c && c.pulls.length > 0 && <span class="dv-pr">PR #{c.pulls[0]}</span>}
                    </span>
                    <b>{title}</b>
                    {sum && <span class="dv-sum">{bar(sum.share)}<small>{sum.done}/{sum.total} klara · {sum.said}</small></span>}
                    <span class="dv-meta"><span>{sum ? (c!.checks ? `${c!.checks.total} delmål` : 'Epic') : where}{c?.note ? ', från en lapp' : ''}{p?.issues?.length ? `, för #${p.issues.join(', #')}` : ''}</span><span>{to?.name ?? 'Inte tilldelad'}</span></span>
                </button>
            </li>
        );
    };

    const column = (v: DevelopView, s: Status, items: Item[]) => {
        const all = items.filter((c) => c.status === s).sort((a, b) => b.updated - a.updated);
        const list = s === 'done' && !ui.moreDone ? all.slice(0, DONE_SHOWN) : all;
        return (
            <section class={`dv-col${ui.column === s ? ' on' : ''}`} aria-label={STATUS_NAMES[s]} data-status={s}>
                <h2>{STATUS_NAMES[s]} <i>{all.length}</i></h2>
                {list.length ? <ul>{list.map((c) => tile(v, c))}</ul> : <p class="ad-none">Inget här.</p>}
                {list.length < all.length && <button class="ad-btn" onClick={() => { ui.moreDone = true; }}>Visa alla {all.length}</button>}
            </section>
        );
    };

    const bar = (share: number) => <span class="ad-gauge epic" aria-hidden="true"><span style={`width:${Math.round(share * 100)}%`} /></span>;
    /** the epics above the board, those under way: a press shows only its issues, another one all */
    const epicStrip = (v: DevelopView) => (
        <section class="ad-part" aria-label="Epics"><h2>Epics</h2>
            <ul class="ad-grid three">
                {epicSums(v).filter((e) => e.epic.status !== 'done').map((e) => <li key={e.epic.n}>
                    <button class={ui.epic === e.epic.n ? 'ad-card dv-epic on' : 'ad-card dv-epic'} aria-pressed={String(ui.epic === e.epic.n)} onClick={() => { ui.epic = ui.epic === e.epic.n ? '' : e.epic.n; }}>
                        <span><b>{e.epic.title}</b><span>{e.done}/{e.total}</span></span>{bar(e.share)}<small>{e.said}</small>
                    </button>
                </li>)}
                {!v.readOnly && <li><button class="dv-add" onClick={() => startNew('epic')}>{icon('plus')}Ny epic</button></li>}
            </ul>
        </section>
    );

    const part = (x: Card) => <li><button class="dv-part" onClick={() => void openCard(x.n)}>{typeTag(x.type)}<span>{x.title} <i>#{x.n}</i></span><small>{STATUS_NAMES[x.status]}</small></button></li>;
    const goals = (v: DevelopView, c: Card, body: string) => (
        <ul class="ad-lines">{checklistOf(body).map((k, at) => (
            <li><label class="ad-tick epic"><input type="checkbox" checked={k.done} disabled={ui.busy || v.readOnly} onChange={(e: Event) => tick(c, at, (e.target as HTMLInputElement).checked)} /><span class={k.done ? 'done' : ''}>{k.text}</span></label></li>
        ))}</ul>
    );
    /** an epic on the page of epics: its goals to tick, its issues and pull requests */
    const epicCard = (v: DevelopView, e: EpicSum) => {
        const c = e.epic, text = ui.texts[c.n];
        return (
            <section class="ad-card dv-whole" key={c.n}>
                <header class="ad-cardhead"><h2>{c.title}</h2><button class="ad-link" onClick={() => void openCard(c.n)}>#{c.n}</button></header>
                {text && textOf(text.body) && <p class="ad-sub-text dv-lead">{textOf(text.body)}</p>}
                {bar(e.share)}
                {c.checks && <div><h3>Delmål, {c.checks.done} av {c.checks.total} klara</h3>{text ? goals(v, c, text.body) : <button class="ad-btn" onClick={() => void openCard(c.n)}>Visa delmålen</button>}</div>}
                <div><h3>Issues och pull requests</h3>
                    {e.parts.length + e.pulls.length ? <ul class="ad-lines">{e.parts.map(part)}{e.pulls.map(pull)}</ul> : <p class="ad-sub-text">Inga än.</p>}
                </div>
                {!v.readOnly && c.status !== 'done' && <div class="ad-row"><button class="ad-btn" onClick={() => startNew('story', c.n)}>Ny story</button><button class="ad-btn" onClick={() => startNew('bug', c.n)}>Ny bugg</button></div>}
            </section>
        );
    };
    /** an open pull request in a list, a link to GitHub */
    const pull = (p: PullCard) => <li><a class="dv-part" href={p.url} target="_blank" rel="noopener noreferrer"><span class="ad-tag purple">PR</span><span>{p.title} <i>#{p.n}</i></span><small>{p.draft ? 'Utkast' : 'Öppen'}</small></a></li>;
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
                <header class="dv-dhead"><h2>{ui.newType === 'epic' ? 'Ny epic' : 'Nytt issue'}</h2><button class="ad-x" onClick={() => { ui.making = false; }} aria-label="Stäng">{icon('shut', 20)}</button></header>
                {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
                <form class="ad-form dv-new" onSubmit={(e: Event) => { e.preventDefault(); makeIssue(v); }}>
                    <div class="dv-field"><b>Typ</b><div class="ad-row">
                        {WORK_TYPES.map((t) => <button type="button" class={`ad-btn${ui.newType === t ? ' on' : ''}`} aria-pressed={String(ui.newType === t)} onClick={() => { ui.newType = t; }}>{WORK_TYPE_NAMES[t]}</button>)}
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
                    <div class="ad-row"><button class="ad-btn main" type="submit" disabled={ui.busy}>Skapa {WORK_TYPE_NAMES[ui.newType].toLowerCase()}</button><button class="ad-btn" type="button" onClick={() => { ui.making = false; }}>Avbryt</button></div>
                    <p class="ad-sub-text">Issuet skapas på GitHub ({v.repo}) med etiketten för sin typ.</p>
                </form>
            </aside>
        </div>
    );

    const tick = (c: Card, i: number, done: boolean) => void send('/check', { n: c.n, i, done }, done ? 'Avbockad.' : 'Inte klar längre.').then(async () => {
        const r = await call<IssueView>(`${DEVELOP_PATH}/issue?n=${c.n}`);
        if (!r.data) return;
        if (ui.open === c.n) ui.issue = r.data;
        ui.texts = { ...ui.texts, [c.n]: { at: card(c.n)?.updated ?? c.updated, body: r.data.body } };
    });
    const setEpic = (c: Card, epic: number) => void send('/epic', { n: c.n, epic: epic || null }, epic ? `#${c.n} hör nu till ${epicOf(ui.view!, epic)?.title ?? `#${epic}`}.` : `#${c.n} hör inte till någon epic.`).then(async () => {
        const r = await call<IssueView>(`${DEVELOP_PATH}/issue?n=${c.n}`);
        if (r.data && ui.open === c.n) ui.issue = r.data;
    });

    /** an epic opened: what it is for, its checklist to tick, its issues */
    const epicBody = (v: DevelopView, c: Card, i: IssueView) => {
        const e = epicSum(v, c), folders = pathsOf(i.body);
        return <>
            <p class="ad-text">{textOf(i.body) || 'Ingen beskrivning.'}</p>
            <div><h3>Delmål och definition of done</h3>{checklistOf(i.body).length ? goals(v, c, i.body) : <p class="ad-sub-text">Ingen checklista än: skriv `- [ ] något` på egna rader i issuet på GitHub.</p>}</div>
            {folders.length > 0 && <p class="ad-sub-text">Pull requests i {folders.map((f, k) => <>{k ? ', ' : ''}<code>{f}</code></>)} kopplas hit av sig själva.</p>}
            <div><h3>Issues och pull requests ({e.parts.length + e.pulls.length})</h3>{e.parts.length + e.pulls.length ? <ul class="ad-lines">{e.parts.map(part)}{e.pulls.map(pull)}</ul> : <p class="ad-sub-text">Inga än.</p>}</div>
            {!v.readOnly && <div class="ad-row"><button class="ad-btn" onClick={() => { shut(); startNew('story', c.n); }}>Ny story i epicen</button><button class="ad-btn" onClick={() => { shut(); startNew('bug', c.n); }}>Ny bugg i epicen</button></div>}
        </>;
    };

    /** a pull request opened: its epic, the issues it names, whom it is assigned to; GitHub has the rest */
    const pullDetail = (v: DevelopView, p: PullCard) => {
        const epic = p.epic ? epicOf(v, p.epic) : undefined;
        const named = (p.issues ?? []).map((n) => card(n)).filter((x): x is Card => !!x);
        return (
            <div class="dv-shade" onClick={(e: Event) => { if (e.target === e.currentTarget) shut(); }}>
                <aside class="dv-detail" role="dialog" aria-modal="true" aria-label={`Pull request #${p.n} ${p.title}`}>
                    <header class="dv-dhead">
                        <span class="ad-tag yellow">PR</span>
                        <a href={p.url} target="_blank" rel="noopener noreferrer">#{p.n} på GitHub</a>
                        <button class="ad-x" onClick={shut} aria-label="Stäng">{icon('shut', 20)}</button>
                    </header>
                    <h2>{p.title}</h2>
                    <p class="ad-sub-text">{p.draft ? 'Utkast' : 'Öppen, väntar på granskning'}{p.at ? ` · öppnad ${when(p.at)}` : ''}</p>
                    {ui.note && <p class="ad-note" role="status">{ui.note}</p>}
                    {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
                    <div class="dv-field"><b>Kolumn</b><p class="ad-sub-text">Pågår så länge den är öppen. Den lämnar tavlan när den slås ihop eller stängs på GitHub.</p></div>
                    <label class="dv-field"><b>Tilldelad</b>
                        <select disabled={ui.busy} onChange={(e: Event) => assign(p, (e.target as HTMLSelectElement).value)}>
                            <option value="" selected={!p.to}>Ingen</option>
                            {v.admins.map((a) => <option value={a.pid} selected={p.to?.pid === a.pid}>{a.name}{a.pid === v.me.pid ? ' (du)' : ''}</option>)}
                        </select>
                    </label>
                    <div class="dv-field"><b>Epic</b>
                        {p.epic ? <p><button class="ad-link" onClick={() => void openCard(p.epic!)}>{epic ? epic.title : `#${p.epic}`}</button><small> {p.how ? `(${PULL_EPIC_HOW[p.how]})` : ''}</small></p>
                            : <p class="ad-sub-text">Ingen än. Skriv ”Del av #” och epicens nummer i texten på GitHub, så kopplas den.</p>}
                    </div>
                    {named.length > 0 && <div class="dv-field"><b>Issues den löser</b><ul class="ad-lines">{named.map(part)}</ul></div>}
                </aside>
            </div>
        );
    };

    const detail = (v: DevelopView, c: Card) => (
        <div class="dv-shade" onClick={(e: Event) => { if (e.target === e.currentTarget) shut(); }}>
            <aside class="dv-detail" role="dialog" aria-modal="true" aria-label={`#${c.n} ${c.title}`}>
                <header class="dv-dhead">
                    {typeTag(c.type)}
                    <a href={c.url} target="_blank" rel="noopener noreferrer">#{c.n} på GitHub</a>
                    <button class="ad-x" onClick={shut} aria-label="Stäng">{icon('shut', 20)}</button>
                </header>
                <h2>{c.title}</h2>
                <p class="ad-sub-text">{CATEGORY_NAMES[c.category]} · skapad {when(c.at)}{c.of ? ` · del av #${c.of}` : ''}{c.pulls.length ? ` · PR ${c.pulls.map((p) => `#${p}`).join(', ')}` : ''}</p>
                {ui.note && <p class="ad-note" role="status">{ui.note}</p>}
                {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}

                <div class="dv-field"><b>Kolumn</b><div class="ad-row">
                    {STATUSES.map((s) => <button class={`ad-btn${c.status === s ? ' on' : ''}`} aria-pressed={String(c.status === s)} disabled={ui.busy || v.readOnly || c.status === s} onClick={() => move(c, s)}>{STATUS_NAMES[s]}</button>)}
                </div></div>
                <div class="dv-field"><b>Typ{!c.typeSet && <small> (gissad)</small>}</b><div class="ad-row">
                    {WORK_TYPES.map((t) => <button class={`ad-btn${c.type === t && c.typeSet ? ' on' : ''}`} aria-pressed={String(c.type === t)} disabled={ui.busy || v.readOnly || (c.type === t && c.typeSet)} onClick={() => setType(c, t)}>{WORK_TYPE_NAMES[t]}</button>)}
                </div></div>
                {c.wish && <div class="dv-field"><b>Idéväggen</b><div class="ad-row">
                    {c.planned
                        ? <button class="ad-btn" disabled={ui.busy || v.readOnly} onClick={() => plan(c, false)}>Ta bort från Planeras</button>
                        : <button class="ad-btn" disabled={ui.busy || v.readOnly} onClick={() => plan(c, true)}>Planera</button>}
                    <small>{c.planned ? 'Spelarna ser den på Planeras i Idéverkstan.' : 'Planera den, så ser spelarna den på Planeras i Idéverkstan.'}</small>
                </div></div>}
                <label class="dv-field"><b>Tilldelad</b>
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
                        : !v.claude ? <p class="ad-sub-text">Claude är inte kopplat än: se docs/design/develop.md.</p>
                        : c.status === 'done' ? null
                        : ui.asking ? <div class="ad-form dv-ask">
                            <p><b>Vill du skicka #{c.n} till Claude?</b> En ny Claude-session startar, läser issuet och öppnar ett pull request som någon får granska. Det står på issuet att du skickade det.</p>
                            <label>Något Claude ska veta (valfritt)
                                <textarea maxLength={NOTE_MAX} rows={3} value={ui.claudeNote} onInput={(e: Event) => { ui.claudeNote = (e.target as HTMLTextAreaElement).value; }} />
                            </label>
                            <div class="ad-row"><button class="ad-btn main" disabled={ui.busy} onClick={() => toClaude(c)}>Ja, starta en session</button><button class="ad-btn" onClick={() => { ui.asking = false; }}>Avbryt</button></div>
                        </div>
                        : <button class="ad-btn" onClick={() => { ui.asking = true; ui.note = ''; ui.error = ''; }}>Skicka till Claude …</button>}
                </div>

                <div class="dv-body">
                    {!ui.issue ? <p class="ad-sub-text">Hämtar texten …</p> : c.type === 'epic' ? epicBody(v, c, ui.issue) : <>
                        <p class="ad-text">{ui.issue.body.trim() || 'Ingen text.'}</p>
                        {ui.issue.comments.length > 0 && <ul class="dv-comments">{ui.issue.comments.map((k) => (
                            <li><small><b>{k.by}</b> {when(k.at)}</small><p class="ad-text">{k.text}</p></li>
                        ))}</ul>}
                    </>}
                </div>
            </aside>
        </div>
    );

    const board = (v: DevelopView) => {
        const cards = shown(v), pulls = ctx.props.page === 'pulls';
        const pick = (e: Event) => (e.target as HTMLSelectElement).value;
        return <>
            {!pulls && epicStrip(v)}
            <div class="dv-filters">
                {!pulls && <select aria-label="Typ" onChange={(e: Event) => { ui.type = pick(e) as Kind; }}>
                    <option value="" selected={!ui.type}>Allt</option>
                    {WORK_TYPES.map((t) => <option value={t} selected={ui.type === t}>{WORK_TYPE_NAMES[t]}</option>)}
                    <option value="pull" selected={ui.type === 'pull'}>Pull requests</option>
                </select>}
                {!pulls && <select aria-label="Kategori" onChange={(e: Event) => { ui.category = pick(e) as '' | Category; }}>
                    <option value="" selected={!ui.category}>Alla kategorier</option>
                    {(Object.keys(CATEGORY_NAMES) as Category[]).map((k) => <option value={k} selected={ui.category === k}>{CATEGORY_NAMES[k]}</option>)}
                </select>}
                <select aria-label="Epic" onChange={(e: Event) => { const x = pick(e); ui.epic = x === '' || x === 'none' ? x : Number(x); }}>
                    <option value="" selected={ui.epic === ''}>Alla epics</option>
                    <option value="none" selected={ui.epic === 'none'}>Utan epic</option>
                    {epics(v).map((x) => <option value={String(x.n)} selected={ui.epic === x.n}>{x.title}</option>)}
                </select>
                <select aria-label="Tilldelat" onChange={(e: Event) => { ui.who = pick(e); }}>
                    <option value="" selected={!ui.who}>Alla personer</option>
                    <option value="mine" selected={ui.who === 'mine'}>Mina</option>
                    <option value="none" selected={ui.who === 'none'}>Inte tilldelade</option>
                    {v.admins.filter((a) => a.pid !== v.me.pid).map((a) => <option value={a.pid} selected={ui.who === a.pid}>{a.name}</option>)}
                </select>
                <input type="search" placeholder="Sök titel eller #nummer" aria-label="Sök" value={ui.text} onInput={(e: Event) => { ui.text = (e.target as HTMLInputElement).value; }} />
            </div>
            {segment('Kolumn', STATUSES.map((s) => [s, `${STATUS_NAMES[s]} ${cards.filter((c) => c.status === s).length}`] as const), ui.column, (s) => { ui.column = s; }, 'dv-coltabs')}
            <div class="dv-board">{STATUSES.map((s) => column(v, s, cards))}</div>
        </>;
    };
    const epicPage = (v: DevelopView) => {
        const all = epicSums(v), done = all.filter((e) => e.epic.status === 'done');
        return <>
            <div class="ad-grid two top">{all.filter((e) => e.epic.status !== 'done').map((e) => epicCard(v, e))}</div>
            {!all.length && <section class="ad-card"><p class="ad-none">Inga epics än.</p></section>}
            {done.length > 0 && <details class="ad-card"><summary>Klara epics ({done.length})</summary><ul class="ad-lines">{done.map((e) => part(e.epic))}</ul></details>}
        </>;
    };
    return () => {
        const v = ui.view, page = ctx.props.page;
        const loose = v?.pulls.filter((p) => !p.epic).length ?? 0;
        const sub = page === 'epics' ? 'De stora målen, med sina delmål och issues' : !v ? '' : page === 'dev' ? `Issues, epics och pull requests i ${v.repo}` : `${v.pulls.length} ${v.pulls.length === 1 ? 'öppen' : 'öppna'}${loose ? `, varav ${loose} utan epic` : ''}`;
        const make = page === 'epics' ? 'epic' as const : 'story' as const;
        const top = head({ page, admin: true, sub, beside: v && !v.readOnly && page !== 'pulls' ? <button class="ad-btn main" onClick={() => startNew(make)}>{icon('plus')}{make === 'epic' ? 'Ny epic' : 'Nytt issue'}</button> : undefined });
        if (!v) return <>{top}<p class={ui.failed ? 'ad-error' : 'ad-none'} role={ui.failed ? 'alert' : undefined}>{ui.failed || 'Hämtar från GitHub …'}</p></>;
        const opened = ui.open ? card(ui.open) : undefined, openedPull = ui.open && !opened ? pullOf(ui.open) : undefined;
        return <>
            {top}
            {v.readOnly && <p class="ad-note">Tavlan läser från GitHub, några minuter i efterhand. Att flytta, skapa och ändra issues härifrån går när GitHub-nyckeln är inlagd. Tilldela går redan nu.</p>}
            {v.error && <p class="ad-error" role="alert">{v.error}</p>}
            {!opened && !openedPull && ui.note && <p class="ad-note" role="status">{ui.note}</p>}
            {!opened && !openedPull && !ui.making && ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
            {page === 'dev' && requestList(v, { busy: ui.busy, decide })}
            {page === 'epics' ? epicPage(v) : board(v)}
            {opened && detail(v, opened)}
            {openedPull && pullDetail(v, openedPull)}
            {ui.making && newForm(v)}
        </>;
    };
});
