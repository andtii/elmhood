// Groups in the Vänner panel (packages/protocol/src/groups.ts): the list with what is unread, making
// one from friends, and a group's kept chat with its members, "Ring gruppen", adding, leaving.
import { component } from 'sigx';
import { CALL_MOST, GROUP_MOST, CHAT_MAX_TEXT, type GroupInfo } from '@elmhood/protocol';
import { hud } from '../state.ts';
import { mapState, roster } from '../map/store.ts';
import { friends } from './store.ts';
import { groups, groupAct, makeGroup, openGroup, readOpen, say, unreadIn } from './groups.ts';
import { call, ringFriend } from './calls.ts';
import { Icon } from '../hud/icons.tsx';

/** Keys typed in a field stay there: W types a w and doesn't walk (as the town chat). */
const keep = (e: KeyboardEvent) => e.stopPropagation();

/** The "Grupper" part of the panel's main view. */
export function GroupList() {
    const list = groups.list ?? [];
    return (
        <>
            <h3>Grupper</h3>
            {list.length === 0 && <p class="fr-what">Gör en grupp med vänner: en egen chatt som finns kvar, och ni kan ringa alla på en gång.</p>}
            <ul class="fr-list">{list.map((g) => {
                const n = unreadIn(g);
                return (
                    <li class="fr-row" key={g.id}>
                        <button class="fr-group" onClick={() => openGroup(g.id)}>
                            <span class="fr-who"><b>{g.name}</b><small>{g.members.length} med</small></span>
                            {n > 0 && <span class="fr-badge" aria-label={`${n} nya`}>{n > 99 ? '99+' : n}</span>}
                        </button>
                    </li>
                );
            })}</ul>
            {(friends.list?.friends.length ?? 0) > 0 && <button class="fr-wide ghost" onClick={() => { groups.making = true; groups.open = null; groups.note = ''; }}>Ny grupp</button>}
        </>
    );
}

/** Making a group: a name and friends to have in it. */
export const MakeGroup = component((ctx) => {
    const ui = ctx.signal({ name: '', picked: [] as string[] });
    return () => {
        const all = friends.list?.friends ?? [];
        const toggle = (pid: string) => { ui.picked = ui.picked.includes(pid) ? ui.picked.filter((p) => p !== pid) : [...ui.picked, pid]; };
        const full = ui.picked.length + 1 >= GROUP_MOST;
        return (
            <>
                <button class="fr-back" onClick={() => { groups.making = false; }}>‹ Vänner</button>
                <h3>Ny grupp</h3>
                <input class="fr-search" placeholder="Gruppens namn" aria-label="Gruppens namn" maxLength={20} value={ui.name}
                    onKeydown={keep} onInput={(e: Event) => { ui.name = (e.target as HTMLInputElement).value; }} />
                <h3>Vilka vänner? {ui.picked.length > 0 && `· ${ui.picked.length}`}</h3>
                <ul class="fr-list">{all.map((f) => (
                    <li class="fr-row" key={f.pid}>
                        <label class="fr-pick">
                            <input type="checkbox" checked={ui.picked.includes(f.pid)} disabled={full && !ui.picked.includes(f.pid)} onChange={() => toggle(f.pid)} />
                            <b>{f.name}</b>
                        </label>
                    </li>
                ))}</ul>
                {groups.note && <p class="fr-note" role="status">{groups.note}</p>}
                <button class="fr-wide" disabled={groups.busy || ui.picked.length === 0 || ui.name.trim().length < 2} onClick={() => makeGroup(ui.name, ui.picked)}>Gör gruppen</button>
            </>
        );
    };
});

/** The members online, as connection ids, with their public ids: whom "Ring gruppen" rings. */
function onlineMembers(g: GroupInfo) {
    return g.members.filter((m) => m.pid !== hud.pid).map((m) => ({ ...m, id: roster.players.find((p) => p.pid === m.pid)?.id ?? -1 }));
}

/** Rings every member online who isn't in our call yet, up to CALL_MOST in all. */
function ringGroup(g: GroupInfo) {
    let room = CALL_MOST - Math.max(1, call.members.length) - call.ringing.length;
    let rung = 0;
    for (const m of onlineMembers(g)) {
        if (room <= 0) break;
        if (m.id < 0 || call.members.includes(m.id) || call.ringing.includes(m.pid)) continue;
        ringFriend(m.pid);
        room--; rung++;
    }
    groups.note = rung === 0 ? 'Ingen mer i gruppen är inne just nu.' : `Ringer ${rung} ${rung === 1 ? 'person' : 'personer'}…`;
}

/** One group: its kept chat, members, and what one can do. */
export const GroupView = component((ctx) => {
    const ui = ctx.signal({ text: '', adding: false, menu: false });
    let log: HTMLElement | null = null;
    let shown = 0;
    const send = async (e?: Event) => {
        e?.preventDefault();
        const t = ui.text;
        if (!t.trim() || groups.busy) return;
        if (await say(t)) ui.text = '';
    };
    const onKey = (e: KeyboardEvent) => {
        e.stopPropagation();
        if (e.key === 'Enter' && !e.isComposing) void send(e);
        else if (e.key === 'Escape') (e.target as HTMLInputElement).blur();
    };
    return () => {
        void mapState.version; // the roster is plain: who is in town, redrawn with each one
        const g = groups.list?.find((x) => x.id === groups.open);
        if (!g) return <p class="fr-what">Hämtar…</p>;
        const mine = g.owner === hud.pid;
        const last = groups.lines.at(-1)?.n ?? 0;
        if (last !== shown) { shown = last; readOpen(); setTimeout(() => { if (log) log.scrollTop = log.scrollHeight; }, 0); }
        const online = onlineMembers(g).filter((m) => m.id >= 0).length;
        const addable = (friends.list?.friends ?? []).filter((f) => !g.members.some((m) => m.pid === f.pid));
        return (
            <>
                <button class="fr-back" onClick={() => openGroup(null)}>‹ Vänner</button>
                <p class="fr-gname">{g.name}</p>
                <p class="fr-members">{g.members.map((m, i) => (
                    <span class="fr-member" key={m.pid}>
                        {m.name}{m.pid === g.owner ? ' ★' : ''}
                        {mine && m.pid !== hud.pid && <button class="fr-x" aria-label={`Ta bort ${m.name} ur gruppen`} title="Ta bort ur gruppen" onClick={() => groupAct({ act: 'remove', group: g.id, pid: m.pid })}>×</button>}
                        {i < g.members.length - 1 ? ', ' : ''}
                    </span>
                ))}</p>
                <div class="fr-acts">
                    <button class="fr-act" disabled={online === 0} title={online === 0 ? 'Ingen mer i gruppen är inne just nu' : ''} onClick={() => ringGroup(g)}>Ring gruppen{online > 0 ? ` (${online})` : ''}</button>
                    {g.members.length < GROUP_MOST && addable.length > 0 && <button class="fr-act" onClick={() => { ui.adding = !ui.adding; }}>Lägg till</button>}
                    <button class="fr-act" onClick={() => groupAct({ act: 'remove', group: g.id, pid: hud.pid })}>Lämna</button>
                </div>
                {ui.adding && <ul class="fr-list">{addable.map((f) => (
                    <li class="fr-row" key={f.pid}>
                        <span class="fr-who"><b>{f.name}</b></span>
                        <button class="fr-act" disabled={groups.busy} onClick={async () => { if (await groupAct({ act: 'add', group: g.id, pid: f.pid })) ui.adding = false; }}>Lägg till</button>
                    </li>
                ))}</ul>}
                {groups.note && <p class="fr-note" role="status">{groups.note}</p>}
                <div class="fr-log" ref={(el: HTMLElement) => { log = el; }}>
                    {groups.lines.length === 0 && <p class="fr-what">Inget skrivet än. Det ni skriver finns kvar i 30 dagar (de senaste 200 raderna).</p>}
                    {groups.lines.map((l) => (
                        <p class={l.pid === hud.pid ? 'chat-line own' : 'chat-line'} key={l.n}>
                            {l.pid !== hud.pid && <b>{l.name || 'Någon som slutat'}</b>}<span>{l.text}</span>
                        </p>
                    ))}
                </div>
                <form class="chat-write" onSubmit={send}>
                    <input placeholder="Skriv till gruppen…" aria-label={`Skriv till ${g.name}`} maxLength={CHAT_MAX_TEXT} autoComplete="off" enterKeyHint="send"
                        value={ui.text} onInput={(e: Event) => { ui.text = (e.target as HTMLInputElement).value; }} onKeydown={onKey} />
                    <button type="submit" aria-label="Skicka" disabled={!ui.text.trim() || groups.busy}><Icon name="send" /></button>
                </form>
            </>
        );
    };
});
