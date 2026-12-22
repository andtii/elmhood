// Players on the admin page: the table (who is in town, found, banned, staff) and the panel for one of
// them, with all that staff may do to a player. Every rule is the server's; `mayAct` and
// `mayChangeBan` only decide which buttons there are.
import { component } from 'sigx';
import { FOREVER, mayAct, mayChangeBan, MODERATOR_BAN, THROW_OUT, WHY, type AdminPlayer, type AdminView, type Role } from '@elmhood/protocol';
import { icon } from './icons.tsx';
import { when } from './when.ts';

/** how long to ban for; null: for good */
const SPANS: [minutes: number | null, label: string][] = [[THROW_OUT, 'Släng ut (10 minuter)'], [60, '1 timme'], [24 * 60, '1 dygn'], [3 * 24 * 60, '3 dygn'], [MODERATOR_BAN, '7 dygn'], [30 * 24 * 60, '30 dygn'], [null, 'För gott']];
const FIRST = 25;

type Me = AdminView['me'];
/** does it, says so or what is wrong */
export type Tell = (path: string, body: object, said: string) => void;

export const kindOf = (p: AdminPlayer) => (p.kind === 'guest' ? 'gäst' : 'konto');
const seen = (p: AdminPlayer) => (p.online ? 'inne nu' : when(p.lastSeen * 1000));
const until = (p: AdminPlayer) => ((p.bannedUntil ?? 0) >= FOREVER ? 'för gott' : `${when(p.bannedUntil! * 1000)}`);
const role = (p: AdminPlayer) => (p.owner ? <span class="ad-tag yellow">ägare</span> : p.role ? <span class="ad-tag blue">{p.role}</span> : null);

/** What a table is of: it decides the columns. */
export type TableKind = 'online' | 'found' | 'banned' | 'staff';

export const PlayerTable = component<{ kind: TableKind; list: AdminPlayer[]; none: string; me: Me; picked: string; busy: boolean; pick: (pid: string) => void; tell: Tell }>((ctx) => {
    const ui = ctx.signal({ all: false });
    const p = ctx.props;
    const cells: Record<TableKind, [string, (x: AdminPlayer) => unknown][]> = {
        online: [['Typ', kindOf], ['Roll', (x) => <>{role(x)}{x.bannedUntil ? <span class="ad-tag red">avstängd</span> : null}</>]],
        found: [['Typ', kindOf], ['Roll', role], ['Senast inne', (x) => (x.bannedUntil ? <span class="ad-tag red">avstängd</span> : seen(x))]],
        banned: [['Orsak, som spelaren läser', (x) => x.bannedWhy], ['Till', until]],
        staff: [['Roll', role], ['Senast inne', seen]],
    };
    /** what a phone, with no room for the columns, says under the name */
    const under = (x: AdminPlayer) => p.kind === 'banned' ? <>{x.bannedWhy}<br />Till: {until(x)}</> : p.kind === 'online' ? <>{kindOf(x)} {role(x)}{x.bannedUntil ? <span class="ad-tag red">avstängd</span> : null}</> : <>{seen(x)} {role(x)}{x.bannedUntil ? <span class="ad-tag red">avstängd</span> : null}</>;
    const buttons = (x: AdminPlayer) => {
        if (x.pid === p.me.pid) return <span class="ad-sub-text">du</span>;
        const may = mayAct(p.me, x), word = !may ? 'Visa' : p.kind === 'banned' ? 'Ändra' : p.kind === 'staff' ? 'Ändra roll' : 'Hantera';
        return <>
            {p.kind === 'banned' && may && mayChangeBan(p.me, x, Date.now() / 1000) && <button class="ad-btn" disabled={p.busy} onClick={() => p.tell('/unban', { pid: x.pid }, `${x.name} får komma in igen.`)}>Släpp in</button>}
            <button class={p.picked === x.pid ? 'ad-btn on' : 'ad-btn'} aria-label={`${word}: ${x.name}`} onClick={() => p.pick(x.pid)}>{word}</button>
        </>;
    };
    return () => {
        if (!p.list.length) return <section class="ad-card"><p class="ad-none">{p.none}</p></section>;
        const cols = cells[p.kind], shown = ui.all ? p.list : p.list.slice(0, FIRST);
        return (
            <section class="ad-card ad-table">
                <table>
                    <thead><tr><th scope="col">{p.kind === 'staff' ? 'Namn' : 'Spelare'}</th>{cols.map(([t]) => <th scope="col" class="ad-wide" key={t}>{t}</th>)}<th scope="col"><span class="ad-hidden">Gör något</span></th></tr></thead>
                    <tbody>{shown.map((x) => (
                        <tr key={x.pid}><th scope="row">{x.name}<small>{x.pid}</small><small class="ad-narrow">{under(x)}</small></th>{cols.map(([t, show]) => <td class="ad-wide" key={t}>{show(x)}</td>)}<td class="ad-do"><div>{buttons(x)}</div></td></tr>
                    ))}</tbody>
                </table>
                {shown.length < p.list.length && <div class="ad-rest"><span>Visar {shown.length} av {p.list.length}</span><button class="ad-btn" onClick={() => { ui.all = true; }}>Visa alla</button></div>}
            </section>
        );
    };
});

export type PanelProps = {
    player: AdminPlayer; me: Me; busy: boolean; error: string;
    /** how many times reported in the last year, as far as the page knows */
    reported: number;
    /** beside the table where there is room, else over the page */
    beside: boolean;
    tell: Tell; shut: () => void;
};
/** One player. Give it the player's pid as `key`: another player starts with an empty form. */
export const PlayerPanel = component<PanelProps>((ctx) => {
    const ui = ctx.signal({ minutes: THROW_OUT as number | null, why: '', ask: '' as '' | 'rename' | 'role' });
    const p = ctx.props;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') p.shut(); };
    addEventListener('keydown', key);
    ctx.onUnmounted(() => removeEventListener('keydown', key));

    const ban = (x: AdminPlayer) => (
        <form class="ad-form" onSubmit={(e: Event) => { e.preventDefault(); p.tell('/ban', { pid: x.pid, minutes: ui.minutes, why: ui.why }, `${x.name} är avstängd.`); }}>
            <h3>{x.bannedUntil ? 'Ändra avstängningen' : 'Stäng av'}</h3>
            <label>Hur länge?
                <select name="minutes" value={String(ui.minutes)} onChange={(e: Event) => { const v = (e.target as HTMLSelectElement).value; ui.minutes = v === 'null' ? null : Number(v); }}>
                    {SPANS.filter(([m]) => p.me.role === 'admin' || (m !== null && m <= MODERATOR_BAN)).map(([m, label]) => <option value={String(m)} selected={m === ui.minutes}>{label}</option>)}
                </select>
            </label>
            <label>Orsak, som spelaren får läsa
                <input name="why" required minLength={WHY.min} maxLength={WHY.max} value={ui.why} onInput={(e: Event) => { ui.why = (e.target as HTMLInputElement).value; }} />
            </label>
            <button class="ad-btn red" type="submit" disabled={p.busy}>Stäng av {x.name}</button>
        </form>
    );
    const rename = (x: AdminPlayer) => (
        <div class="ad-form">
            <h3>Ta bort namnet</h3>
            <p>{x.name} får heta ”Namnlös” och ett nummer, och kan sedan välja vad som helst utom det här namnet.</p>
            <div class="ad-row"><button class="ad-btn red" disabled={p.busy} onClick={() => p.tell('/rename', { pid: x.pid }, `${x.name} har fått ett nytt namn.`)}>Ta bort namnet</button><button class="ad-btn" onClick={() => { ui.ask = ''; }}>Avbryt</button></div>
        </div>
    );
    const roles = (x: AdminPlayer) => {
        const to = (r: Role, label: string, said: string) => x.role === r ? null
            : <button class={r ? 'ad-btn red' : 'ad-btn'} disabled={p.busy} onClick={() => p.tell('/role', { pid: x.pid, role: r }, said)}>{label}</button>;
        return (
            <div class="ad-form">
                <h3>Ändra roll</h3>
                <p>En moderator stänger av spelare i högst sju dygn, tar bort namn och tar ner lappar. En admin gör allt det, och stänger av för gott, ger och tar roller och ser loggen.</p>
                <div class="ad-row">
                    {to('moderator', 'Gör till moderator', `${x.name} är moderator.`)}
                    {to('admin', 'Gör till admin', `${x.name} är admin.`)}
                    {to('', 'Ta bort rollen', `${x.name} har ingen roll längre.`)}
                    <button class="ad-btn" onClick={() => { ui.ask = ''; }}>Avbryt</button>
                </div>
            </div>
        );
    };

    return () => {
        const x = p.player, may = mayAct(p.me, x), change = may && mayChangeBan(p.me, x, Date.now() / 1000);
        const fact = (k: string, v: unknown) => <div><dt>{k}</dt><dd>{v}</dd></div>;
        return (
            <div class={p.beside ? 'ad-over beside' : 'ad-over'} onClick={(e: Event) => { if (e.target === e.currentTarget) p.shut(); }}>
                <aside class="ad-card ad-panel" aria-label={x.name}>
                    <header><h2>{x.name}</h2><button class="ad-x" aria-label="Stäng" onClick={() => p.shut()}>{icon('shut', 20)}</button></header>
                    <p class="ad-sub-text">{kindOf(x)}, {x.online ? 'inne nu' : `sågs ${seen(x)}`}</p>
                    {p.error && <p class="ad-error" role="alert">{p.error}</p>}
                    <dl class="ad-facts">
                        {fact('Spelar-id', x.pid)}
                        {fact('Roll', x.owner ? 'ägare' : x.role || 'ingen')}
                        {fact('Anmäld', p.reported ? `${p.reported} ${p.reported === 1 ? 'gång' : 'gånger'}` : 'nej')}
                        {x.bannedUntil ? fact('Avstängd till', until(x)) : null}
                        {x.bannedUntil ? fact('Orsak', x.bannedWhy) : null}
                    </dl>
                    {!may && <p class="ad-sub-text">{x.pid === p.me.pid ? 'Det är du.' : 'Du kan inte ändra något för den här spelaren.'}</p>}
                    {may && (ui.ask === 'rename' ? rename(x) : ui.ask === 'role' ? roles(x) : <>
                        {change && x.bannedUntil ? <button class="ad-btn" disabled={p.busy} onClick={() => p.tell('/unban', { pid: x.pid }, `${x.name} får komma in igen.`)}>Släpp in {x.name}</button> : null}
                        {change ? ban(x) : <p class="ad-sub-text">Någon annan har stängt av spelaren. Bara en admin kan ändra det.</p>}
                        <div class="ad-row ad-more-acts">
                            <button class="ad-btn" onClick={() => { ui.ask = 'rename'; }}>Ta bort namnet</button>
                            {p.me.role === 'admin' && (x.kind === 'account' || x.role) && <button class="ad-btn" onClick={() => { ui.ask = 'role'; }}>Ändra roll</button>}
                        </div>
                    </>)}
                </aside>
            </div>
        );
    };
});
