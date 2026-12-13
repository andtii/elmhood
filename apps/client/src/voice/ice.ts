// The ICE servers calls are made with: STUN, and the TURN relay for players who can't reach each
// other directly (GET /api/turn, packages/protocol/src/turn.ts). Fetched once when voice starts,
// before the first call, and again half way through the credentials' life. A call still goes the
// direct way when there is one: ICE takes the relay only when nothing else connects.
import { STUN_SERVERS, TURN_PATH, type TurnReply } from '@elmhood/protocol';

/** The first call waits for the answer at most this long (ms), then it is made with STUN. */
const WAIT = 5000;
/** ...but a late answer (a busy page, a slow network) still counts, for the calls after it. */
const GIVE_UP = 30_000;
/** After a failed fetch, try again after this (ms). */
const RETRY = 30_000;

export class IceServers {
    /** What to give an RTCPeerConnection now. */
    servers: RTCIceServer[] = STUN_SERVERS;
    /** For the voice report. */
    state: 'not asked' | 'asking' | 'relay' | 'no relay' | 'failed' = 'not asked';
    private relayUntil = 0;
    private nextAt = 0;
    private loading: Promise<void> | null = null;
    /** When the first call stops waiting. */
    private waitUntil = 0;

    constructor(private get: typeof fetch = (...a) => fetch(...a), private now: () => number = Date.now) {}

    /** Whether calls can be made now; asks for the servers when it is time to. */
    ready(): boolean {
        const t = this.now();
        // credentials that have run out (the computer slept): not to be used
        if (this.relayUntil && t >= this.relayUntil) { this.relayUntil = 0; this.servers = STUN_SERVERS; this.state = 'not asked'; this.nextAt = 0; }
        if (!this.loading && t >= this.nextAt) {
            if (this.state === 'not asked') { this.state = 'asking'; this.waitUntil = t + WAIT; }
            this.loading = this.load().finally(() => { this.loading = null; });
        }
        return this.state !== 'asking' || t >= this.waitUntil;
    }

    /** Done when calls can be made. */
    async whenReady(): Promise<void> {
        if (!this.ready()) await Promise.race([this.loading, new Promise((r) => setTimeout(r, WAIT))]);
    }

    /** A connection for a call, with them; with STUN if the browser can't use what we were given.
     *  (Not tried out beforehand: the first connection a page makes holds it up for a while.) */
    connection(only: RTCConfiguration = {}): RTCPeerConnection {
        try { return new RTCPeerConnection({ ...only, iceServers: this.servers }); } catch (e) {
            if (this.servers === STUN_SERVERS) throw e;
            this.servers = STUN_SERVERS; this.relayUntil = 0; this.state = 'failed'; this.nextAt = this.now() + RETRY;
            return new RTCPeerConnection({ ...only, iceServers: this.servers });
        }
    }

    private async load() {
        try {
            const r = await this.get(TURN_PATH, { credentials: 'same-origin', signal: AbortSignal.timeout(GIVE_UP) });
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            const b = (await r.json()) as Partial<TurnReply>;
            const ttl = Number(b.ttl) * 1000;
            if (!Array.isArray(b.iceServers) || !(ttl > 0)) throw new Error('not ICE servers');
            const t = this.now();
            this.nextAt = t + Math.max(ttl / 2, RETRY);
            if (b.relay !== true && this.relayUntil > t) return; // what we have is better, while it lasts
            this.servers = b.iceServers;
            this.relayUntil = b.relay === true ? t + ttl : 0;
            this.state = b.relay === true ? 'relay' : 'no relay';
        } catch {
            // an old server, or no network: the relay we have, else STUN, and ask again later
            this.nextAt = this.now() + RETRY;
            if (!this.relayUntil) this.state = 'failed';
        }
    }
}

export const ice = new IceServers();

/** `?voice=relay`: calls may only go through the relay, to check that it works (with the report). */
export const RELAY_ONLY = typeof location !== 'undefined' && new URLSearchParams(location.search).get('voice') === 'relay';
