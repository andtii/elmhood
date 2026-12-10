// GET /api/turn: the ICE servers for voice calls (WebRTC): the STUN servers everyone may use, and
// Cloudflare's TURN relay with credentials of the player's own, for two players who can't reach
// each other directly. Shared by the Worker (deploy/cloudflare/src/worker.ts) and the dev
// middleware (apps/client/vite.config.ts). The TURN key's token never leaves the server: the page
// gets credentials made from it that end by themselves.
// Cloudflare's API: https://developers.cloudflare.com/realtime/turn/generate-credentials/

export const TURN_PATH = '/api/turn';

/** One entry of RTCPeerConnection's iceServers. */
export type IceServer = { urls: string | string[]; username?: string; credential?: string };

/** STUN: finds a direct way between two players. Free, no credentials. */
export const STUN_SERVERS: IceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }];

/** The reply: what to give every RTCPeerConnection, and for how many seconds. `relay`: a TURN
 *  relay is among them. Without one, `ttl` says when it is worth asking again. */
export type TurnReply = { iceServers: IceServer[]; relay: boolean; ttl: number };

/** How long credentials are good for (s). */
export const TURN_TTL = 86400;
/** No key here: ask again after this (s). */
const OFF_TTL = 3600;
/** Cloudflare didn't give any: ask again after this (s). */
const RETRY_TTL = 60;
const API_TIMEOUT_MS = 5000;

export type TurnConfig = {
    /** secrets TURN_KEY_ID and TURN_KEY_API_TOKEN; without both there is no relay */
    keyId?: string;
    token?: string;
    /** false when the caller asks too often */
    allow?: () => Promise<boolean>;
    /** who may use the relay (it costs money): false gives the caller STUN only */
    isPlayer?: () => Promise<boolean>;
    fetch?: typeof fetch;
};

const reply = (body: TurnReply | { error: string }, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});
const stunOnly = (ttl: number) => reply({ iceServers: STUN_SERVERS, relay: false, ttl });

/**
 * The relay in Cloudflare's answer, or null. Of its URLs two are kept: UDP, and TLS on port 443
 * for networks that let nothing else out. The others (TCP, ports 80 and 5349) reach nothing those
 * two don't, and each is one more relay address per call to try and to signal.
 */
export function relayFrom(answer: unknown): IceServer | null {
    const list = (answer as { iceServers?: unknown } | null)?.iceServers;
    for (const s of (Array.isArray(list) ? list : [list]) as (Partial<IceServer> | null | undefined)[]) {
        if (!s || typeof s !== 'object' || typeof s.username !== 'string' || typeof s.credential !== 'string') continue;
        const urls = (Array.isArray(s.urls) ? s.urls : [s.urls]).filter((u): u is string => typeof u === 'string' && /^turns?:/.test(u));
        const best = urls.filter((u) => /^turn:[^?]+:3478\?transport=udp$/.test(u) || /^turns:[^?]+:443\?transport=tcp$/.test(u));
        if (urls.length) return { urls: best.length ? best : urls, username: s.username, credential: s.credential };
    }
    return null;
}

/** The whole of GET /api/turn. Anything wrong with the relay gives STUN only: voice then works as
 *  far as it can without. */
export async function handleTurn(req: Request, cfg: TurnConfig): Promise<Response> {
    if (req.method !== 'GET') return reply({ error: 'Fel metod.' }, 405, { allow: 'GET' });
    const keyId = cfg.keyId?.trim(), token = cfg.token?.trim();
    if (!keyId || !token) return stunOnly(OFF_TTL);
    if (cfg.allow && !(await cfg.allow())) return reply({ error: 'För många förfrågningar. Vänta en stund.' }, 429, { 'retry-after': '60' });
    try {
        if (cfg.isPlayer && !(await cfg.isPlayer())) return stunOnly(RETRY_TTL);
        const r = await (cfg.fetch ?? fetch)(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`, {
            method: 'POST',
            headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
            body: JSON.stringify({ ttl: TURN_TTL }),
            signal: AbortSignal.timeout(API_TIMEOUT_MS),
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const relay = relayFrom(await r.json());
        if (!relay) throw new Error('no relay in the answer');
        return reply({ iceServers: [...STUN_SERVERS, relay], relay: true, ttl: TURN_TTL });
    } catch (e) {
        console.error(`${TURN_PATH}: no TURN credentials: ${(e as Error).message}`);
        return stunOnly(RETRY_TTL);
    }
}
