// WebSocket client: sends our state at TICK_HZ, keeps a short history of every remote entity
// so they can be drawn ~100 ms in the past (smooth interpolation), extrapolating with velocity
// when packets are late (matters once cars move fast).
import { PROTOCOL_VERSION, TICK_HZ, type ClientMessage, type Entity, type GameAction, type ServerMessage, type BodiesOutMsg, type OwnMsg, type DenyMsg, type CarsMsg } from '@elmhood/protocol';
import { play, setGames } from '../games/state.ts';
import { SERVER_URL } from '../config.ts';
import { hud, me, travel, JUMP_EVERY } from '../state.ts';
import { mapState, onRoster, clearRoster } from '../map/store.ts';
import { encodeLook } from '../kuller/lookCode.ts';
import { DEFAULT_LOOK, savedLook } from '../kuller/look.ts';
import { voiceHud } from '../voice/mic.ts';
import { talkFlag } from '../voice/talkFlag.ts';

export const INTERP_DELAY = 100; // ms

type Sample = { t: number; e: Entity };
/** `look` is the figure code the player sent ('' from clients without one). */
export const remotes = new Map<number, { name: string; kind: string; look: string; samples: Sample[]; lastSeen: number }>();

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
/** The server's lane graph hash from `welcome` (0: the server has no traffic). */
export const serverRoads = () => roadsHash;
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
let retry = 1000;

export function connect(name: string) {
    ws = new WebSocket(SERVER_URL);
    ws.onopen = () => {
        retry = 1000;
        hud.connected = true;
        send({ type: 'hello', name, version: PROTOCOL_VERSION, look: myLook() });
        clearInterval(sendTimer);
        sendTimer = window.setInterval(sendState, 1000 / TICK_HZ);
    };
    ws.onmessage = (ev) => onMessage(JSON.parse(ev.data) as ServerMessage);
    ws.onclose = () => {
        hud.connected = false;
        clearInterval(sendTimer);
        remotes.clear();
        setGames([]);
        clearRoster();
        hud.players = 0;
        myId = -1;
        toBodies(null);
        toCars(null);
        setTimeout(() => connect(name), retry);
        retry = Math.min(retry * 2, 15000);
    };
}

const myLook = () => encodeLook(savedLook() ?? DEFAULT_LOOK);

/** Kurragömma: create, join, start, report a find, leave. */
let lastGameAction = -1e9;
export function sendGame(action: GameAction, game?: number, target?: number) {
    if (action !== 'found') lastGameAction = performance.now();
    send({ type: 'game', action, game, target });
}

/** Tell the others our figure changed (after the creator closes). */
export function sendLook() { send({ type: 'look', look: myLook() }); }

function send(m: ClientMessage) { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); }

/** Our entity id on the server (-1 until welcomed; it changes on every reconnect). */
export const myIdNow = () => myId;

/** Voice chat (voice/mesh.ts): signaling to and from other players, relayed by the server. */
export const signaling = {
    send(to: number, data: string) { send({ type: 'signal', to, data }); },
    /** Called with each relayed signal, and with from = -1 when our id changes (drop every call). */
    onSignal: null as null | ((from: number, data: string) => void),
};

const r2 = (v: number) => Math.round(v * 100) / 100;
function sendState() {
    if (travel.target) return; // mid-teleport: the jump goes out as one 'teleport' once we land
    const p = me.position, v = me.velocity;
    const type = travel.arrived ? 'teleport' : 'state';
    if (travel.arrived) travel.lastJump = performance.now();
    travel.arrived = false;
    send({ type, state: {
        kind: 'player', x: r2(p.x), y: r2(p.y), z: r2(p.z), yaw: r2(me.yaw),
        vx: r2(v.x), vy: r2(v.y), vz: r2(v.z), anim: me.anim, talk: talkFlag(voiceHud),
    } });
}

function onMessage(m: ServerMessage) {
    const now = performance.now();
    switch (m.type) {
        case 'welcome': myId = m.id; play.myId = m.id; signaling.onSignal?.(-1, ''); roadsHash = m.roads ?? 0; toCars(null);
            if (mapState.open) send({ type: 'map', open: true }); // a new connection: the map is still open
            break;
        case 'roster': onRoster(m); break;
        case 'cars': toCars(m); break;
        case 'error':
            console.warn('server:', m.message);
            if (performance.now() - lastGameAction < 3000) play.note = m.message;
            // a jump too soon after the last: send it again once the server takes one
            if (m.message === 'teleporting too often') setTimeout(() => { travel.arrived = true; }, JUMP_EVERY);
            break;
        case 'bodies': case 'own': case 'deny': toBodies(m); break;
        case 'signal': signaling.onSignal?.(m.from, m.data); break;
        case 'snapshot': {
            const seen = new Set<number>();
            for (const e of m.entities) {
                if (e.id === myId) continue;
                seen.add(e.id);
                let r = remotes.get(e.id);
                if (!r) remotes.set(e.id, (r = { name: e.name, kind: e.kind, look: e.look ?? '', samples: [], lastSeen: now }));
                else r.look = e.look ?? '';
                r.samples.push({ t: now, e });
                if (r.samples.length > 20) r.samples.shift();
                r.lastSeen = now;
            }
            // the snapshot is everything in our interest area: anything missing has left it
            for (const id of remotes.keys()) if (!seen.has(id)) remotes.delete(id);
            hud.players = remotes.size + 1;
            setGames(m.games ?? []);
            break;
        }
    }
}

/** Interpolated pose of a remote entity at render time. */
export function poseAt(r: { samples: Sample[] }, now: number, out: { x: number; y: number; z: number; yaw: number; anim: string }) {
    const t = now - INTERP_DELAY;
    const s = r.samples;
    let i = s.length - 1;
    while (i > 0 && s[i - 1].t > t) i--;
    const b = s[i], a = s[Math.max(0, i - 1)];
    if (t >= b.t || a === b) { // late: extrapolate from the newest sample (capped)
        const dt = Math.min((t - b.t) / 1000, 0.25);
        out.x = b.e.x + b.e.vx * Math.max(dt, 0); out.y = b.e.y + b.e.vy * Math.max(dt, 0); out.z = b.e.z + b.e.vz * Math.max(dt, 0);
        out.yaw = b.e.yaw; out.anim = b.e.anim; return out;
    }
    const u = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
    out.x = a.e.x + (b.e.x - a.e.x) * u; out.y = a.e.y + (b.e.y - a.e.y) * u; out.z = a.e.z + (b.e.z - a.e.z) * u;
    let dy = b.e.yaw - a.e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    out.yaw = a.e.yaw + dy * u; out.anim = b.e.anim;
    return out;
}
