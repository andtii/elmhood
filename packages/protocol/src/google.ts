// "Logga in med Google": OpenID Connect with the authorization code flow, PKCE, state and a nonce.
// Only Google's id for the player (`sub`) is kept; the address is read just to see whether an
// account already has it (signin.ts).
import { base64url, fromBase64url } from './jointoken.ts';

export type GoogleConfig = { clientId: string; clientSecret: string; fetch?: typeof fetch };
/** Who Google says it is. `emailSure`: Google itself runs the address (gmail, or a Workspace's own
 *  domain), so whoever signed in owns it now; for any other address Google only checked it once. */
export type GoogleUser = { sub: string; email: string; emailSure: boolean };

const enc = new TextEncoder();

export async function googleUrl(cfg: GoogleConfig, redirectUri: string, state: string, nonce: string, verifier: string): Promise<string> {
    const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(verifier))));
    return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
        client_id: cfg.clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'openid email',
        state, nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account',
    });
}

/** Trades the code Google sent the player back with for who they are; null if anything is off. */
export async function googleUser(cfg: GoogleConfig, redirectUri: string, code: string, nonce: string, verifier: string, nowSec: number): Promise<GoogleUser | null> {
    const r = await (cfg.fetch ?? fetch)('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: cfg.clientId, client_secret: cfg.clientSecret, code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: redirectUri }).toString(),
    });
    if (!r.ok) { console.error(`google: token HTTP ${r.status}`); return null; }
    const token = ((await r.json()) as { id_token?: string }).id_token;
    try {
        // straight from Google over TLS, so the signature needs no check (OpenID Connect Core 3.1.3.7)
        const c = JSON.parse(new TextDecoder().decode(fromBase64url((token ?? '').split('.')[1] ?? ''))) as Record<string, unknown>;
        if (c.iss !== 'https://accounts.google.com' && c.iss !== 'accounts.google.com') return null;
        if (c.aud !== cfg.clientId || c.nonce !== nonce || !(Number(c.exp) > nowSec)) return null;
        if (typeof c.sub !== 'string' || !c.sub) return null;
        const email = typeof c.email === 'string' && c.email_verified === true ? c.email.toLowerCase() : '';
        return { sub: c.sub, email, emailSure: !!email && (email.endsWith('@gmail.com') || typeof c.hd === 'string') };
    } catch { return null; }
}
