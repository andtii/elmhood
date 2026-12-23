// Chat with those who stand near (C): a prompt at the bottom centre to start one or to join the
// one somebody here is in (the HUD's zone E), and the panel with its lines (zone D). You walk on
// while it is open; far from the others you have left it. Enter writes while you are in a chat. A
// name in it opens what one can do about that player (Tysta, Blockera, Anmäl: safety/).
import { component } from 'sigx';
import { CHAT_MAX_TEXT } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { hud, me } from '../state.ts';
import { remotes } from '../net/net.ts';
import { sameWorld } from '../adventure/wear.ts';
import { play, playing } from '../games/state.ts';
import { eventsUi } from '../events/store.ts';
import { historyUi } from '../hall/historyUi.ts';
import { mapState } from '../map/store.ts';
import { Icon } from '../hud/icons.tsx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { promptTaken } from '../hud/promptFree.ts';
import { vehicleUi } from '../vehicles/ui.ts';
import { graffiti } from '../graffiti/state.ts';
import { konsert } from '../konsert/state.ts';
import { skiUi } from '../waterski/state.ts';
import { closePanel, gameKey, isOpen } from '../hud/panels.ts';
import { bikeUi } from '../bikes/ui.ts';
import { taxiUi } from '../taxi/ui.ts';
import { seatUi } from '../seats/state.ts';
import { nameList, offerFor, type Spot } from './rules.ts';
import { chat, chatInput, leaveChat, nameOf, openChat, sayChat, takeOffer } from './store.ts';
import { PlayerActions } from '../safety/PlayerActions.tsx';
import { blockedList, isBlockedId, keyFor, setBlocked } from '../safety/store.ts';
import './chat.css';
import { RIDE_ANIM } from '../trains/ride.ts';
import { inviteShown } from '../friends/Friends.tsx';
import { askToJoin, isHeldBack } from '../account/members.ts';

/** Everyone in sight who can chat: not those hiding in a round of kurragömma, nor a load test's players. */
function others(): Spot[] {
    const hiding = new Set<number>();
    for (const g of play.games) if (g.phase === 'counting' || g.phase === 'seeking') for (const p of g.players) hiding.add(p);
    const out: Spot[] = [];
    for (const [id, r] of remotes) {
        const e = r.samples[r.samples.length - 1]?.e;
        if (e && r.kind === 'player' && r.name && !r.test && !hiding.has(id) && e.anim !== RIDE_ANIM && sameWorld(e.adv)) out.push({ id, x: e.x, y: e.y, z: e.z });
    }
    return out;
}

/** What a tap on the offer does, in words. */
const offerText = () => {
    const o = chat.offer;
    if (!o) return '';
    const names = nameList(o.who.map(nameOf));
    return o.kind === 'start' ? `Chatta med ${names}` : `Gå med: ${names} chattar`;
};

const Panel = component((ctx) => {
    const ui = ctx.signal({ text: '', menu: -1 });
    let input: HTMLInputElement | null = null, log: HTMLElement | null = null;
    let shown = -1;
    chatInput.focus = () => input?.focus();
    ctx.onUnmounted(() => { chatInput.focus = () => {}; });
    const send = (e?: Event) => {
        e?.preventDefault();
        // Enter on nothing: back to walking
        if (!ui.text.trim()) { input?.blur(); return; }
        sayChat(ui.text);
        ui.text = '';
    };
    /** keys pressed here: one held since before (W, walking up to somebody) types nothing */
    const pressed = new Set<string>();
    const onInputKey = (e: KeyboardEvent) => {
        e.stopPropagation(); // don't walk while typing (a key let go still counts: keyup goes on)
        if (!e.repeat) pressed.add(e.code);
        else if (!pressed.has(e.code)) { e.preventDefault(); return; }
        if (e.key === 'Escape') input?.blur();
        else if (e.key === 'Enter' && !e.isComposing) send(e);
    };
    return () => {
        const mine = chat.mine;
        // those blocked who aren't in our chat: those who are have their name in it anyway
        const here = (mine?.members ?? []).map(keyFor);
        const elsewhere = blockedList().filter((h) => !here.includes(h.key));
        const menu = mine?.members.includes(ui.menu) ? ui.menu : -1;
        const last = chat.lines[chat.lines.length - 1]?.key ?? 0;
        if (last !== shown) { shown = last; setTimeout(() => { if (log) log.scrollTop = log.scrollHeight; }, 0); }
        return (
            <section class="panel chat-panel" aria-label="Chatt" onPointerDown={(e: Event) => e.stopPropagation()}>
                <header class="menu-head">
                    <b>Chatt</b>
                    {mine && <span>{mine.members.length} med</span>}
                    {mine && <button class="chat-leave" onClick={leaveChat}>Lämna</button>}
                    <button class={mine ? 'x chat-x' : 'x'} aria-label="Stäng" title="Stäng (Esc)" onClick={() => closePanel('chat')}><Icon name="close" size={18} /></button>
                </header>
                {mine && mine.members.length > 1 && (
                    <div class="chat-who">{mine.members.filter((id) => id !== play.myId).map((id) => (
                        <button class={`${isBlockedId(id) ? 'muted' : ''}${menu === id ? ' on' : ''}`} aria-expanded={menu === id} title={`Tysta, blockera eller anmäl ${nameOf(id)}`}
                            onClick={() => { ui.menu = menu === id ? -1 : id; }}>
                            {nameOf(id)}{isBlockedId(id) ? ' (blockerad)' : ''}
                        </button>
                    ))}</div>
                )}
                {menu >= 0 && (
                    <div class="chat-who chat-acts"><PlayerActions k={keyFor(menu)} name={nameOf(menu)} done={() => { ui.menu = -1; }} /></div>
                )}
                {elsewhere.length > 0 && (
                    <div class="chat-who chat-hidden"><span>Blockerade:</span>{elsewhere.map((h) => (
                        <button title={`Sluta blockera ${h.name}`} aria-label={`Sluta blockera ${h.name}`} onClick={() => void setBlocked(h.key, h.name, false)}>{h.name} <b>Sluta blockera</b></button>
                    ))}</div>
                )}
                <div class="chat-log" role="log" aria-live="polite" ref={(el: HTMLElement) => { log = el; }}>
                    {!chat.lines.length && <p class="chat-what">Gå fram till någon{TOUCH ? ' och tryck på "Chatta"' : ' och tryck C'}, så kan ni skriva till varandra. Fler som kommer fram kan gå med.</p>}
                    {chat.lines.map((l) => l.from < 0
                        ? <p class="chat-what">{l.text}</p>
                        : <p class={l.from === play.myId ? 'chat-line own' : 'chat-line'}>{l.from !== play.myId && <b>{l.name}</b>}<span>{l.text}</span></p>)}
                </div>
                {chat.note && <div class="chat-note">{chat.note}</div>}
                {mine && isHeldBack() ? (
                    <button class="chat-go" onClick={() => askToJoin('chat')}>Bli medlem för att skriva</button>
                ) : mine ? (
                    <form class="chat-write" onSubmit={send}>
                        <input ref={(el: HTMLInputElement) => { input = el; }} placeholder="Skriv något…" aria-label="Skriv i chatten" maxLength={CHAT_MAX_TEXT} autoComplete="off" enterKeyHint="send"
                            value={ui.text} onInput={(e: Event) => { ui.text = (e.target as HTMLInputElement).value; }} onKeydown={onInputKey} onFocus={() => pressed.clear()} />
                        <button type="submit" aria-label="Skicka" disabled={!ui.text.trim()}><Icon name="send" /></button>
                    </form>
                ) : chat.offer && <button class="chat-go" onClick={takeOffer}>{offerText()}</button>}
            </section>
        );
    };
});

export const Chat = component((ctx) => {
    const ui = ctx.signal({ prompt: false });
    // four times a second: who stands near
    const look = () => {
        const o = !hud.connected || play.myId < 0 || playing() || me.anim === RIDE_ANIM ? null
            : offerFor({ id: play.myId, x: me.position.x, y: me.position.y, z: me.position.z }, others(), chat.list);
        if (JSON.stringify(o) !== JSON.stringify(chat.offer)) chat.offer = o;
        const p = !!o && !promptTaken() && !isOpen('chat') && !inviteShown();
        if (p !== ui.prompt) ui.prompt = p;
    };
    const timer = window.setInterval(look, 250);
    const onKey = (e: KeyboardEvent) => {
        // C is also down while flying
        if (!gameKey(e) || e.code !== 'KeyC' || e.metaKey || e.ctrlKey || e.altKey || hud.flying || mapState.open || eventsUi.open || historyUi.open) return;
        if (chat.mine) { e.preventDefault(); openChat(); }
        else if (chat.offer) { e.preventDefault(); takeOffer(); }
    };
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => { clearInterval(timer); window.removeEventListener('keydown', onKey); });
    return () => (
        <>
            {isOpen('chat') && <Panel />}
            {ui.prompt && chat.offer && (
                <PromptButton cls={(TOUCH && hud.carry) || bikeUi.prompt || (!taxiUi.offer && (taxiUi.prompt || taxiUi.road)) || seatUi.act || vehicleUi.main || skiUi.prompt || graffiti.prompt || konsert.prompt ? 'up' : ''} icon="chat" text={offerText()} k="C" press={takeOffer} />
            )}
        </>
    );
});
