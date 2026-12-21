// The admin page's side of /api/admin (packages/protocol/src/admin.ts), and signing in with a
// passkey. Nothing of the game is imported here: this page opens fast, and on a phone.
import { ACCOUNT_PATH, ADMIN_PATH, type AdminDone, type AdminError } from '@elmhood/protocol';

/** `status` 0: no answer at all. */
export type Got<T> = { data: T; error?: undefined } | { data: null; status: number; error: string; code?: AdminError['code'] };

export async function call<T>(url: string, body?: object): Promise<Got<T>> {
    try {
        const r = await fetch(url, {
            method: body ? 'POST' : 'GET', credentials: 'same-origin',
            ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
        });
        const b = await r.json() as T & Partial<AdminError>;
        return r.ok ? { data: b } : { data: null, status: r.status, error: b.error ?? 'Något gick fel. Försök igen.', code: b.code };
    } catch {
        return { data: null, status: 0, error: 'Når inte servern. Försök igen.' };
    }
}

export const get = <T>(path = '') => call<T>(ADMIN_PATH + path);
export const act = (path: string, body: object) => call<AdminDone>(ADMIN_PATH + path, body);

export const accountGet = <T>() => call<T>(ACCOUNT_PATH);
export const accountPost = <T>(path: string, body: object) => call<T>(ACCOUNT_PATH + path, body);
/** for makePasskey */
export const signAsk = async <T>(path: string, body: object): Promise<{ data: T | null; error?: string; code?: string }> => accountPost<T>(path, body);

/** '' when signed in, else what went wrong. */
export async function passkeySignIn(): Promise<string> {
    const { startAuthentication } = await import('@simplewebauthn/browser');
    const ask = await call<{ flow: string; options: Parameters<typeof startAuthentication>[0]['optionsJSON'] }>(`${ACCOUNT_PATH}/passkey/ask`, {});
    if (!ask.data) return ask.error;
    let response;
    try { response = await startAuthentication({ optionsJSON: ask.data.options }); } catch { return 'Det blev ingen inloggning.'; }
    const r = await call(`${ACCOUNT_PATH}/passkey/login`, { flow: ask.data.flow, response });
    return r.error ?? '';
}
