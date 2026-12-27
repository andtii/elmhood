// The friends panel (zone D, from the menu's "Vänner"): requests waiting, friends online first with
// where they are and what they do (Gå till, Gå med), players in town to ask, the blocked and the
// muted (Tysta, Blockera, Anmäl under ⋯: safety/); and
// choosing whom to invite to your game (the lobby's "+ Bjud in"). The invitation prompt (zone E).
import { component } from 'sigx';
import { hud, me, teleport, jumpWait } from '../state.ts';
import { roster, mapState, wantRoster } from '../map/store.ts';
import { Icon } from '../hud/icons.tsx';
import { closePanel, isOpen } from '../hud/panels.ts';
import { busy, play, playing } from '../games/state.ts';
import { joinGroup } from '../games/Hub.tsx';
import { canSignIn, isAccount } from '../account/store.ts';
import { askToJoin } from '../account/members.ts';
import { promptTaken } from '../hud/promptFree.ts';
import { currentInvite, dropInvite, friendAct, friends, invite, refreshFriends } from './store.ts';
import { mapSpot } from '../strand/state.ts';
import { friendRows, howFar, knownPids, strangers, type FriendRow } from './rules.ts';
import { answerRing, call, declineRing, ringFriend, ringing } from './calls.ts';
import { groups, openGroup, refreshGroups } from './groups.ts';
import { GroupList, GroupView, MakeGroup } from './Groups.tsx';
import { CALL_MOST } from '@elmhood/protocol';
import { PlayerActions } from '../safety/PlayerActions.tsx';
import { blockedList, mutedList, setBlocked, setMuted, silencedKey } from '../safety/store.ts';
import { isWatched, setWatched } from './watch.ts';
import './friends.css';

function goTo(f: FriendRow) {
    if (f.go !== true) { friends.note = f.go; return; }
    if (busy()) { friends.note = playing() ? 'Inga hopp under kurragömma.' : 'Inga hopp under spelet.'; return; }
    if (jumpWait() > 0) { friends.note = 'Ett hopp i sekunden: försök igen strax.'; return; }
    teleport(f.x, f.z, 0, 'beside');
    closePanel('friends');
}

function FriendLine(p: { f: FriendRow; inviting: boolean }) {
    const f = p.f, online = f.id >= 0;
    const where = !online ? 'inte inne' : f.doing || (Number.isNaN(f.x) ? 'inne nu' : howFar(mapSpot().x, mapSpot().z, f.x, f.z));
    const told = isWatched(f.pid) && !silencedKey(f.pid);
    return (
        <li class={`fr-row${online ? ' on' : ''}`}>
            <span class="fr-dot" aria-hidden="true" />
            <span class="fr-who"><b>{f.name}</b><small>{where}{told ? ' · säger till' : ''}</small></span>
            {p.inviting
                ? online && <button class="fr-act" onClick={() => friends.inviting && invite(f.pid, friends.inviting)}>Bjud in</button>
                : <>
                    {f.join && <button class="fr-act" onClick={() => { closePanel('friends'); joinGroup(f.join!); }}>Gå med</button>}
                    {online && !f.join && <button class="fr-act" disabled={f.go !== true} title={f.go === true ? '' : f.go} onClick={() => goTo(f)}>Gå till</button>}
                    {online && <CallButton f={f} />}
                    <details class="fr-more">
                        <summary aria-label={`Mer om ${f.name}`}>⋯</summary>
                        <div class="fr-menu">
                            {!silencedKey(f.pid) && <button class="sf-act" aria-pressed={told} title={`En rad i spelet när ${f.name} kommer in`}
                                onClick={() => setWatched(f.pid, !told)}>{told ? 'Säg inte till' : 'Säg till när hen kommer'}</button>}
                            <button class="sf-act" onClick={() => friendAct({ act: 'remove', pid: f.pid })}>Ta bort som vän</button>
                            <PlayerActions k={f.pid} name={f.name} />
                        </div>
                    </details>
                </>}
        </li>
    );
}

/** Ring a friend in town: into a new call, or the one we are in ("Lägg till"). */
function CallButton(p: { f: FriendRow }) {
    const f = p.f;
    if (call.members.includes(f.id)) return <span class="fr-incall" title="I samtalet med dig">i samtalet</span>;
    if (call.ringing.includes(f.pid)) return <span class="fr-incall">ringer…</span>;
    const full = call.members.length + call.ringing.length >= CALL_MOST;
    const label = call.id >= 0 ? 'Lägg till' : 'Ring';
    return <button class="fr-act" disabled={full} title={full ? `Högst ${CALL_MOST} i ett samtal` : `${label} ${f.name} i ett samtal`} onClick={() => ringFriend(f.pid)}>{label}</button>;
}

export const Friends = component((ctx) => {
    const ui = ctx.signal({ q: '', rosterOn: false });
    // the roster while the panel is open: where friends are, and who is in town (as the hub does)
    const timer = window.setInterval(() => {
        const open = isOpen('friends');
        if (open !== ui.rosterOn) {
            ui.rosterOn = open;
            wantRoster('friends', open);
            if (open && isAccount()) { void refreshFriends(); void refreshGroups(); }
            if (!open) { friends.inviting = null; friends.note = ''; if (groups.open !== null || groups.making) openGroup(null); }
        }
    }, 250);
    ctx.onUnmounted(() => window.clearInterval(timer));
    return () => {
        if (!isOpen('friends')) return null;
        const close = () => closePanel('friends');
        const head = (title: string) => (
            <header class="menu-head">
                <b>{title}</b>
                <button class="x" aria-label="Stäng" onClick={close}><Icon name="close" size={18} /></button>
            </header>
        );
        if (!isAccount() || friends.why === 'guest') {
            return (
                <section class="panel hud-menu friends-panel" aria-label="Vänner" onPointerDown={(e: Event) => e.stopPropagation()}>
                    {head('Vänner')}
                    <p class="fr-what">Med ett konto kan du bli vän med andra: se var de är, gå dit och bjuda in dem till spel.</p>
                    {canSignIn() && <button class="fr-wide" onClick={() => askToJoin('friends')}>Bli medlem</button>}
                </section>
            );
        }
        void mapState.version; // the roster is plain: redraw with each one
        const list = friends.list;
        if (list && !friends.inviting && (groups.open !== null || groups.making)) {
            return (
                <section class="panel hud-menu friends-panel" aria-label="Grupper" onPointerDown={(e: Event) => e.stopPropagation()}>
                    {head(groups.making ? 'Ny grupp' : 'Grupp')}
                    {groups.making ? <MakeGroup /> : <GroupView />}
                </section>
            );
        }
        const rows = list ? friendRows(list.friends, roster.players, play.games, play.myId) : [];
        const inviting = friends.inviting;
        const others = list ? strangers(roster.players, { id: play.myId, pid: hud.pid }, knownPids(list), ui.q, mapSpot().x, mapSpot().z) : [];
        return (
            <section class="panel hud-menu friends-panel" aria-label="Vänner" onPointerDown={(e: Event) => e.stopPropagation()}>
                {head(inviting ? 'Bjud in en vän' : 'Vänner')}
                {friends.note && <p class="fr-note" role="status">{friends.note}</p>}
                {!list && <p class="fr-what">{friends.why && friends.why !== 'off' ? friends.why : 'Hämtar…'}</p>}
                {list && !inviting && list.incoming.length > 0 && <>
                    <h3>Vill bli vän med dig</h3>
                    <ul class="fr-list">{list.incoming.map((q) => (
                        <li class="fr-row ask" key={q.pid}>
                            <span class="fr-who"><b>{q.name}</b></span>
                            <button class="fr-act yes" disabled={friends.busy} onClick={() => friendAct({ act: 'answer', pid: q.pid, yes: true })}>Ja</button>
                            <button class="fr-act" disabled={friends.busy} onClick={() => friendAct({ act: 'answer', pid: q.pid, yes: false })}>Nej</button>
                        </li>
                    ))}</ul>
                </>}
                {list && <>
                    <h3>{inviting ? 'Vänner inne nu' : `Dina vänner${rows.length ? ` · ${rows.filter((r) => r.id >= 0).length} inne nu` : ''}`}</h3>
                    {rows.length === 0 && <p class="fr-what">Inga vänner än. Fråga någon här nedanför.</p>}
                    <ul class="fr-list">{(inviting ? rows.filter((r) => r.id >= 0 && !inviting.players.includes(r.id)) : rows).map((f) => <FriendLine f={f} inviting={!!inviting} />)}</ul>
                </>}
                {list && !inviting && groups.list && <GroupList />}
                {list && !inviting && <>
                    <h3>Andra inne nu</h3>
                    <input class="fr-search" type="search" placeholder="Sök ett namn" value={ui.q} aria-label="Sök en spelare"
                        onKeydown={(e: KeyboardEvent) => e.stopPropagation()} onInput={(e: Event) => { ui.q = (e.target as HTMLInputElement).value; }} />
                    <ul class="fr-list">{others.map((p) => (
                        <li class="fr-row" key={p.id}>
                            <span class="fr-who"><b>{p.name}</b><small>{p.guest ? 'gäst · ' : ''}{Number.isNaN(p.x) ? '' : howFar(mapSpot().x, mapSpot().z, p.x, p.z)}</small></span>
                            {!p.guest && <button class="fr-act" disabled={friends.busy} onClick={() => friendAct({ act: 'ask', pid: p.pid })}>Bli vänner</button>}
                            {p.pid && <details class="fr-more">
                                <summary aria-label={`Mer om ${p.name}`}>⋯</summary>
                                <div class="fr-menu"><PlayerActions k={p.pid} name={p.name} /></div>
                            </details>}
                        </li>
                    ))}</ul>
                    {list.outgoing.length > 0 && <>
                        <h3>Du har frågat</h3>
                        <ul class="fr-list">{list.outgoing.map((q) => (
                            <li class="fr-row" key={q.pid}>
                                <span class="fr-who"><b>{q.name}</b><small>väntar på svar</small></span>
                                <button class="fr-act" onClick={() => friendAct({ act: 'remove', pid: q.pid })}>Ångra</button>
                            </li>
                        ))}</ul>
                    </>}
                    {blockedList().length > 0 && <>
                        <h3>Blockerade</h3>
                        <ul class="fr-list">{blockedList().map((q) => (
                            <li class="fr-row" key={q.key}>
                                <span class="fr-who"><b>{q.name}</b></span>
                                <button class="fr-act" onClick={() => setBlocked(q.key, q.name, false)}>Sluta blockera</button>
                            </li>
                        ))}</ul>
                    </>}
                    {mutedList().length > 0 && <>
                        <h3>Tystade</h3>
                        <ul class="fr-list">{mutedList().map((q) => (
                            <li class="fr-row" key={q.key}>
                                <span class="fr-who"><b>{q.name}</b><small>du hör inte hens röst</small></span>
                                <button class="fr-act" onClick={() => setMuted(q.key, q.name, false)}>Sluta tysta</button>
                            </li>
                        ))}</ul>
                    </>}
                </>}
            </section>
        );
    };
});

/** "Ann bjuder in dig till discgolf · Gå med · Nej tack" (zone E), while an invitation stands. */
export const FriendInvite = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    const timer = window.setInterval(() => { ui.tick++; }, 1000);
    ctx.onUnmounted(() => window.clearInterval(timer));
    return () => {
        void ui.tick;
        const r = ringing();
        if (r && !promptTaken()) {
            const more = r.size > 1 ? ` (${r.size} i samtalet)` : '';
            return (
                <div class="lk-join fr-invite fr-ring" role="status">
                    <span><b>{r.senderName}</b> ringer dig{more}</span>
                    <button class="lk-btn" onClick={answerRing}>Svara</button>
                    <button class="lk-btn ghost" onClick={declineRing}>Nej tack</button>
                </div>
            );
        }
        const v = currentInvite();
        if (!v || promptTaken()) return null;
        const what = v.g.kind === 'discgolf' ? 'discgolf' : v.g.kind === 'minigolf' ? 'bangolf' : v.g.kind === 'pool' ? 'biljard' : v.g.kind === 'shuffleboard' ? 'shuffleboard' : v.g.kind === 'bowling' ? 'bowling' : v.g.kind === 'boule' ? 'boule' : v.g.kind === 'pingis' ? 'pingis' : v.g.kind === 'basket' ? 'basket' : 'kurragömma';
        return (
            <div class="lk-join fr-invite" role="status">
                <span><b>{v.name}</b> bjuder in dig till {what}</span>
                <button class="lk-btn" onClick={() => { dropInvite(v.from); joinGroup(v.g); }}>Gå med</button>
                <button class="lk-btn ghost" onClick={() => dropInvite(v.from)}>Nej tack</button>
            </div>
        );
    };
});

/** Whether the invitation prompt shows (other prompts in zone E step aside). */
export const inviteShown = () => (!!currentInvite() || !!ringing()) && !promptTaken();
