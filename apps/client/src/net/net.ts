// WebSocket client: sends our state at TICK_HZ, keeps a short history of every remote entity
// so they can be drawn ~100 ms in the past (smooth interpolation), extrapolating with velocity
// when packets are late (matters once cars move fast).
import { onFires } from '../grill/fires.ts';
import { wornCostume } from '../adventure/wear.ts';
import { behindCars } from '../buses/behindCars.ts';
import { shining } from '../flashlight/state.ts';
import { myAdvLevel } from '../adventure/store.ts';
import { telling } from '../berget/telling.ts';
import { serverText } from './serverText.ts';
import { mySeatKey, seatRefused } from '../seats/sitting.ts';
import { friendsOnClose, friendsOnWelcome, onInviteError, onNotice } from '../friends/store.ts';
import { safetyOnClose, safetyOnWelcome } from '../safety/store.ts';
import { callOnClose, callOnWelcome, onCallError, onCallState, onRing } from '../friends/calls.ts';
import { JUMP_EVERY, playerAt, PROFILE_PATH, PROTOCOL_VERSION, StateSends, TICK_HZ, type ClientMessage, type GameAction, type ServerMessage, type Peer, type BodiesOutMsg, type OwnMsg, type DenyMsg, type CarsMsg } from '@elmhood/protocol';
import { gamesOnClose, onWelcome, play, setGames, takeBack } from '../games/state.ts';
import { SERVER_URL } from '../config.ts';
import { aboard, hud, me, sendHold, travel } from '../state.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { save } from '../storage.ts';
import { onRoster, clearRoster, rosterOnWelcome, rosterWire } from '../map/store.ts';
import { bikes, onBikes, resetBikes } from '../bikes/store.ts';
import { rideRefused, rideWire } from '../taxi/ui.ts';
import { onChatError, onChatLine, onChats, resetChat, wire } from '../chat/store.ts';
import { golf, golfWire, onGolfCard } from '../discgolf/store.ts';
import { cardsOnWelcome } from '../games/cards.ts';
import { gameWire, onGameRefused } from '../games/gameStore.ts';
import { onMiniCard } from '../minigolf/store.ts';
import { onPoolCard } from '../pool/store.ts';
import { onShufCard } from '../shuffle/store.ts';
import { onBkCard } from '../basket/store.ts';
import { onBowlCard } from '../bowling/store.ts';
import { onBouleCard } from '../boule/store.ts';
import { arcadeLink } from '../arcade/store.ts';
import { courtWire } from '../court/session.ts';
import { pingisWire } from '../pingis/session.ts';
import { badWire } from '../badminton/session.ts';
import { liveWire } from '../basketmatch/session.ts';
import { decodeLook, encodeLook } from '../kuller/lookCode.ts';
import { mustReload, newVersion } from '../version/watch.ts';
import { creator, closeCreator } from '../kuller/creatorState.ts';
import { lookSync } from './lookSync.ts';
import { hear, poseAt as poseOver, type Sample } from './samples.ts';
import { heightAt } from '../world/terrain.ts';
export { INTERP_DELAY } from './samples.ts';
/** Where somebody is drawn at `now` (samples.ts), never sunk into the town's ground. */
export const poseAt: typeof poseOver = (r, now, out) => poseOver(r, now, out, heightAt);
import { DEFAULT_LOOK, lookUnsaved, saveLook, savedLook, setLookUnsaved } from '../kuller/look.ts';
import { voiceHud } from '../voice/mic.ts';
import { talkFlag } from '../voice/talkFlag.ts';
import { callApi, joinAgain, type Joined } from './join.ts';
import { Silence, TICK } from './silence.ts';

/** Other entities in our interest area. `name`, `pid`, `guest` and `look` (the figure code, '' if
 *  unknown) come from the server's Peer for the id (`peers`). `test`: a load test's, nobody to call
 *  or chat with. */
export const remotes = new Map<number, { name: string; pid: string; guest: boolean; test: boolean; kind: string; look: string; samples: Sample[]; lastSeen: number }>();
/** Who every entity we have heard of is, by id. The server sends a Peer once per connection (and
 *  again on a change), so this outlives an entity leaving our area; cleared on a new connection. */
export const peers = new Map<number, Peer>();

let ws: WebSocket | null = null;
let myId = -1;

/** Physics body messages go to whoever listens (physics/props/sync.ts); `null` = disconnected. */
export type BodyListener = (m: BodiesOutMsg | OwnMsg | DenyMsg | null) => void;
let bodyListener: BodyListener | null = null;
/** body messages that came before anyone listened (the server sends each state once) */
const bodyQueue: (BodiesOutMsg | OwnMsg | DenyMsg | null)[] = [];
export function onBodyMessages(fn: BodyListener | null) {
    bodyListener = fn;
    if (fn) for (const m of bodyQueue.splice(0)) fn(m);
}
const toBodies = (m: BodiesOutMsg | OwnMsg | DenyMsg | null) => {
    if (bodyListener) bodyListener(m);
    else if (bodyQueue.length < 500) bodyQueue.push(m);
};
/** Car traffic (traffic/store.ts): segment messages, and `null` when the connection starts over. */
export type CarListener = (m: CarsMsg | null) => void;
let carListener: CarListener | null = null;
const carQueue: (CarsMsg | null)[] = [];
let roadsHash = 0;
let areaHashes = new Map<string, number>();
/** The server's lane graph hash from `welcome` (0: the server has no traffic), for Älmhult ('') or a
 *  town of the region (its key; 0: the server has no cars there). */
export const serverRoads = (area = '') => (area === '' ? roadsHash : areaHashes.get(area) ?? 0);
export function onCarMessages(fn: CarListener | null) {
    carListener = fn;
    if (fn) for (const m of carQueue.splice(0)) fn(m);
}
const toCars = (m: CarsMsg | null) => {
    if (carListener) carListener(m);
    else if (carQueue.length < 5000) carQueue.push(m);
};
/** Our client id from the server (-1 until welcomed). */
export const clientId = () => myId;
/** Send a client message built by a protocol codec (bodies.ts); dropped while offline. */
export function sendMessage(m: ClientMessage) { send(m); }
/** Can messages be sent now? */
export const online = () => ws?.readyState === WebSocket.OPEN && myId >= 0;
let sendTimer: number | undefined;
/** How long to wait before the next try (ms): twice as long each time, from the start again once the server has welcomed
 *  us. (Not when the socket opens: a server that refuses us does so after that.) */
let retry = 1000;

let joining = false;

/**
 * Connects to the game server: a fresh join token first (POST /api/join; `first`: the one the join form got), then
 * `hello` (`name` counts only without accounts). Reconnects by itself, with a new token each time, until another
 * window takes over as the same player (`hud.replaced`) or the server is newer than this page (`newVersion.must`).
 */
/** The profile's figure on this device too: no creator before the game; our own avatar rebuilds. */
function adoptLook(code: string) {
    const l = decodeLook(code);
    if (!l) return;
    saveLook(l);
    if (creator.first) closeCreator(); else creator.version++;
}

export async function connect(name: string, first?: Joined) {
    if (joining) return;
    joining = true;
    let j = first ?? await joinAgain(hud.name, deviceLook());
    // the profile's look is the player's, unless the wardrobe's last save didn't reach it
    const sync = j.kind === 'token' ? lookSync(j.look, deviceLook(), lookUnsaved()) : { kind: 'same' as const };
    if (sync.kind === 'push') {
        const p = await callApi(PROFILE_PATH, 'PUT', { look: sync.look });
        if (p.kind === 'token') { j = p; setLookUnsaved(false); }
        // the wardrobe is for members here: wear the figure the profile has
        else if (p.kind === 'refused' && j.kind === 'token') { setLookUnsaved(false); adoptLook(j.look); }
    } else if (sync.kind === 'adopt') {
        adoptLook(sync.look);
    }
    joining = false;
    // (the game stays up behind it: taking the whole town down crashes)
    if (j.kind === 'refused') { hud.out = j.error; return; }
    if (j.kind === 'later') {
        console.warn(`join: ${j.error}; trying again`);
        tryLater(name);
        return;
    }
    const token = j.kind === 'token' ? j.token : undefined;
    if (j.kind === 'token') {
        hud.pid = j.pid;
        // a moderator may have given us another
        if (j.name && j.name !== hud.name) { hud.name = j.name; save('elmhood:name', j.name); }
    }
    ws = new WebSocket(SERVER_URL);
    ws.onopen = () => {
        hud.connected = true;
        sends.clear();
        send({ type: 'hello', version: PROTOCOL_VERSION, token, name, look: myLook() });
        clearInterval(sendTimer);
        sendTimer = window.setInterval(() => sendState(), 1000 / TICK_HZ);
    };
    ws.onmessage = (ev) => { silence.heard(); onMessage(JSON.parse(ev.data) as ServerMessage); };
    ws.onclose = () => lost(name);
    silence.heard();
    watchLine();
}

/** The line is gone: nobody is seen until we are back. */
function lost(name: string) {
    ws = null;
    friendsOnClose();
    safetyOnClose();
    callOnClose();
    arcadeLink.onLine?.(false);
    hud.connected = false;
    clearInterval(sendTimer);
    remotes.clear();
    peers.clear();
    gamesOnClose();
    setGames([]);
    clearRoster();
    resetChat();
    resetBikes();
    hud.players = 0;
    myId = -1;
    toBodies(null);
    toCars(null);
    // the same player joined in another window: that one plays now, until we take over (takeOver)
    // and a page too old for the server is so until it is loaded again
    if (replaced || newVersion.must) return;
    tryLater(name);
}

let trying: number | undefined;
function tryLater(name: string) {
    clearTimeout(trying);
    trying = window.setTimeout(() => { trying = undefined; void connect(name); }, retry);
    retry = Math.min(retry * 2, 15000);
}

/** Whether the server still says something (silence.ts). It owes us a word once we have said hello, and all the time it knows where we are. */
const silence = new Silence();
let watching = false;
function watchLine() {
    if (watching) return;
    watching = true;
    setInterval(() => { if (ws && silence.tick(myId < 0 || sends.told, performance.now())) letGo(); }, TICK);
    // reason to doubt it: another network, the page seen again
    const doubt = () => { if (ws) silence.doubt(); else if (trying !== undefined) { retry = 250; tryLater(hud.name); } };
    window.addEventListener('online', doubt);
    window.addEventListener('offline', doubt);
    (navigator as { connection?: EventTarget }).connection?.addEventListener?.('change', doubt);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) doubt(); });
}
/** A dead line: a new one at once. (Closing it says so only after a long wait for an answer.) */
function letGo() {
    const old = ws;
    if (!old) return;
    console.warn('server: silent, connecting again');
    old.onopen = old.onmessage = old.onclose = null;
    old.close();
    silence.heard();
    retry = 250;
    lost(hud.name);
}

let replaced = false;
/** Play in this window again after another one took over (it is closed in turn). */
export function takeOver() {
    replaced = false;
    hud.replaced = false;
    retry = 1000;
    connect(hud.name);
}

/** Connect again as whoever the session cookie says we are by now (signed in to another account). */
export function rejoin() {
    retry = 250;
    ws?.close();
}

const myLook = () => encodeLook(savedLook() ?? DEFAULT_LOOK);
/** The look code of the figure made on this device, or undefined before the first one. */
const deviceLook = () => { const l = savedLook(); return l ? encodeLook(l) : undefined; };
/** Our figure as the look code others get (the probe reads it). */
export const myLookCode = myLook;

/** Kurragömma: create, join, start, report a find, leave. */
let lastGameAction = -1e9;
export function sendGame(action: GameAction, game?: number, target?: number, board?: string) {
    // no game starts on a train between the towns (trains/riding.ts): get off first
    if (me.anim === RIDE_ANIM && action !== 'leave') { play.note = 'Inte medan du åker tåg'; return; }
    if (action === 'join' && game !== undefined) takeBack(game);
    if (action !== 'found') { lastGameAction = performance.now(); play.note = ''; }   // (what the server says of this one is what counts)
    send({ type: 'game', action, game, target, board });
}

/** Chat (chat/store.ts): who players are, and what it sends. */
wire.who = (id) => peers.get(id);
bikes.me = () => myId;
bikes.send = send;
wire.send = (action, chat, text) => send({ type: 'chat', action, chat, text });
rosterWire.send = send;
golfWire.send = send;
gameWire.send = send;
courtWire.send = send;
pingisWire.send = send;
badWire.send = send;
liveWire.send = send;

function say(m: ClientMessage) { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); }
function send(m: ClientMessage) {
    if (m.type !== 'hello' && m.type !== 'signal') sendState(true);
    say(m);
}

/** Our entity id on the server (-1 until welcomed; it changes on every reconnect). */
export const myIdNow = () => myId;

/** Voice chat (voice/mesh.ts): signaling to and from other players, relayed by the server. */
export const signaling = {
    send(to: number, data: string) { send({ type: 'signal', to, data }); },
    /** Called with each relayed signal, and with from = -1 when our id changes (drop every call). */
    onSignal: null as null | ((from: number, data: string) => void),
};

/** While a load test runs: the last snapshot's `ask` and when it came. Sent back once, so the server knows how long the way here is. */
let asked: { ask: number; at: number } | null = null;

/** Ours as the server has it, and when it is told again (protocol stateSend.ts). */
const sends = new StateSends();

/** Fifteen times a second; `first`: before a message the server takes by where we are. */
function sendState(first = false) {
    // mid-teleport the jump goes out as one 'teleport' once we land; a rider's train going faster than trains do, where nothing is drawn: our
    // place isn't told, but that we are here is
    if (travel.target || sendHold.on) {
        const was = sends.stale(performance.now());
        if (was) { sends.sent(was, performance.now()); say({ type: 'state', state: was }); }
        return;
    }
    if (sendHold.jump) { sendHold.jump = false; travel.arrived = true; }
    const p = me.position, v = me.velocity;
    const state = {
        ...playerAt(p.x, p.y, p.z, me.yaw, v.x, v.y, v.z, me.anim), talk: talkFlag(voiceHud), seat: mySeatKey() || undefined,
        aboard: aboard.at && { ...aboard.at }, costume: wornCostume() || undefined, adv: myAdvLevel() || undefined, torch: shining() || undefined, ride: telling.ride,
    };
    const type = travel.arrived ? 'teleport' : 'state', now = performance.now();
    if (type === 'state' && !(first ? sends.behind(state) : sends.due(state, now))) return;
    if (travel.arrived) travel.lastJump = now;
    travel.arrived = false;
    const back = type === 'state' && asked ? { seen: asked.ask, had: Math.round((now - asked.at) * 10) / 10 } : {};
    asked = null;
    sends.sent(state, now);
    say({ type, ...back, state });
}

function onMessage(m: ServerMessage) {
    const now = performance.now();
    switch (m.type) {
        case 'welcome': retry = 1000; asked = null; resetBikes(); myId = m.id; play.myId = m.id; onWelcome(); signaling.onSignal?.(-1, ''); roadsHash = m.roads ?? 0; areaHashes = new Map((m.areas ?? []).map((a) => [a.key, a.roads])); toCars(null);
            hud.onlineName = m.name ?? hud.name; if (m.pid) hud.pid = m.pid;
            rosterOnWelcome();
            friendsOnWelcome();
            safetyOnWelcome();
            cardsOnWelcome();
            callOnWelcome();
            arcadeLink.onLine?.(true);
            break;
        case 'bikes': onBikes(m.list); break;
        case 'ride': rideWire.onMsg(m); break;   // may one ride along in a taxi (taxi/along.ts)
        case 'online': hud.players = m.players; break;
        case 'fires': onFires(m.list); break;
        case 'queue': behindCars.rooms = m.rooms; break;
        case 'roster': onRoster(m); break;
        case 'notice': onNotice(m); break;
        case 'call': onCallState(m); break;
        case 'ring': onRing(m); break;
        case 'chats': onChats(m.list); break;
        case 'golf': onGolfCard(m.card); break;
        case 'minigolf': onMiniCard(m.card); break;
        case 'pool': onPoolCard(m.card); break;
        case 'shuffle': onShufCard(m.card); break;
        case 'basket': onBkCard(m.card); break;
        case 'bowling': onBowlCard(m.card); break;
        case 'boule': onBouleCard(m.card); break;
        case 'arcade': // (a seat kept for one who walked off meanwhile, or loaded the page anew)
            if (arcadeLink.onMsg) arcadeLink.onMsg(m); else if (m.seats.length) send({ type: 'arcade', action: 'stand' });
            break;
        case 'match': courtWire.onMsg(m); pingisWire.onMsg(m); badWire.onMsg(m); liveWire.onMsg(m); break;
        case 'chat': onChatLine(m.chat, m.from, m.text); break;
        case 'cars': toCars(m); break;
        case 'error':
            console.warn('server:', m.message);
            if (m.code === 'signal') break; // a voice call that can't be: no game's note, nor any word of a block
            // what a note in the HUD says: in Swedish (the server's own words stay what is matched on)
            const said = serverText(m.message);
            if (m.code === 'chat') onChatError(said);
            if (m.code === 'seat') { if (aboard.at) aboard.refused = true; else seatRefused(); }   // somebody was on our seat first (trains/, seats/)
            if (m.code === 'ride') rideRefused(m.message);   // a friend's taxi (taxi/along.ts): why one doesn't get in
            if (m.code === 'call') onCallError(m.message);
            if (m.code === 'replaced') { replaced = true; hud.replaced = true; }
            if (m.code === 'version') { mustReload(); ws?.close(); }
            if (m.code === 'staff') hud.notice = said;
            if (performance.now() - lastGameAction < 3000) play.note = said;
            if (performance.now() - golfWire.lastSent < 3000) golf.note = said;
            onInviteError(m.message, said);
            onGameRefused(said);
            // a jump too soon after the last: send it again once the server takes one
            if (m.message === 'teleporting too often') setTimeout(() => { travel.arrived = true; }, JUMP_EVERY);
            break;
        case 'bodies': case 'own': case 'deny': toBodies(m); break;
        case 'signal': signaling.onSignal?.(m.from, m.data); break;
        case 'snapshot': {
            // a hidden page's timer comes once a minute, the server's word still every other second
            if (document.hidden && sends.stale(now)) sendState();
            asked = m.ask === undefined ? null : { ask: m.ask, at: now };
            // who is new to us (or changed) comes before where they are
            for (const p of m.peers ?? []) {
                peers.set(p.id, p);
                const r = remotes.get(p.id);
                if (r) { r.name = p.name; r.pid = p.pid; r.guest = p.guest; r.test = p.test === true; r.look = p.look; }
            }
            const seen = new Set<number>();
            for (const e of m.entities) {
                if (e.id === myId) continue;
                seen.add(e.id);
                let r = remotes.get(e.id);
                if (!r) {
                    const p = peers.get(e.id);
                    remotes.set(e.id, (r = { name: p?.name ?? '', pid: p?.pid ?? '', guest: p?.guest ?? true, test: p?.test === true, kind: e.kind, look: p?.look ?? '', samples: [], lastSeen: now }));
                }
                hear(r.samples, e, m.t, now);
                r.lastSeen = now;
            }
            // the snapshot is everything in our interest area: anything missing has left it
            for (const id of remotes.keys()) if (!seen.has(id)) remotes.delete(id);
            setGames(m.games ?? []);
            break;
        }
    }
}
