// The player's account: what /api/account knows (packages/protocol/src/signin.ts does the work), and
// the ways in. Everything here answers with '' or what to tell the player.
import { signal } from 'sigx';
import { ACCOUNT_PATH, type AccountError, type AccountInfo, type JoinReply, type SignInReply } from '@elmhood/protocol';
import { hud, savePosition } from '../state.ts';
import { save } from '../storage.ts';
import { rejoin, sendMessage } from '../net/net.ts';
import { setLookUnsaved } from '../kuller/look.ts';

export const account = signal({
    info: null as AccountInfo | null,
    /** the account panel: show the sign-in form to confirm who it is (the server asked) */
    confirm: false,
    /** what was asked for when the server wanted that: the panel goes on with it after */
    then: '' as '' | 'passkey',
    note: '',
});

/** Is there any way to sign in on this server? */
export const canSignIn = () => !!account.info && (account.info.can.email || account.info.can.google);
export const isAccount = () => account.info?.kind === 'account';
export const passkeysHere = () => typeof PublicKeyCredential === 'function';

type Got<T> = { data: T; error: ''; code?: undefined } | { data: null; error: string; code?: AccountError['code'] };

async function call<T>(path: string, body?: object): Promise<Got<T>> {
    try {
        const r = await fetch(ACCOUNT_PATH + path, {
            method: body ? 'POST' : 'GET', credentials: 'same-origin',
            ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
        });
        const b = await r.json() as T & Partial<AccountError>;
        if (r.ok) return { data: b, error: '' };
        if (b.code === 'reauth') account.confirm = true;
        return { data: null, error: b.error ?? 'Något gick fel. Försök igen.', code: b.code };
    } catch {
        return { data: null, error: 'Når inte servern. Försök igen.' };
    }
}

export async function loadAccount() {
    const r = await call<AccountInfo>('');
    // an answer that isn't one: no accounts here (a dev server without JOIN_KEY)
    account.info = r.data?.can ? r.data : null;
}

/** Walks in as whoever signed in from the join form (App.tsx). */
let walkIn: ((j: JoinReply) => void) | null = null;
export function onSignedIn(fn: ((j: JoinReply) => void) | null) { walkIn = fn; }

async function signedIn(j: SignInReply) {
    account.confirm = false;
    account.note = j.created ? `Klart! Du har ett konto, ${j.name}.` : `Du är inloggad som ${j.name}.`;
    const other = j.pid !== hud.pid;
    // somebody else: they asked for nothing
    if (other) account.then = '';
    // the account's figure, not one this device hadn't saved yet
    if (other) setLookUnsaved(false);
    hud.name = j.name;
    save('elmhood:name', j.name);
    if (!hud.joined) walkIn?.(j);
    else if (other) rejoin();
    else sendMessage({ type: 'look', token: j.token });
    await loadAccount();
}

/** Mails a code; `email` null: to the account's own address. Where it went, and what to hand in with it. */
export const askCode = (email: string | null, age13: boolean) => call<{ flow: string; email: string }>('/email', email === null ? { self: true } : { email, age13 });

export async function giveCode(flow: string, code: string): Promise<string> {
    const r = await call<SignInReply>('/code', { flow, code });
    if (r.data) await signedIn(r.data);
    return r.error;
}

/** The player closed the browser's own dialog: nothing to say about that. */
const changedMind = (e: unknown) => ['NotAllowedError', 'AbortError'].includes((e as Error).name);

export async function passkeySignIn(): Promise<string> {
    const { startAuthentication } = await import('@simplewebauthn/browser');
    const ask = await call<{ flow: string; options: Parameters<typeof startAuthentication>[0]['optionsJSON'] }>('/passkey/ask', {});
    if (!ask.data) return ask.error;
    let response;
    try { response = await startAuthentication({ optionsJSON: ask.data.options }); } catch (e) { return changedMind(e) ? '' : 'Det gick inte att använda passkeyn här.'; }
    const r = await call<SignInReply>('/passkey/login', { flow: ask.data.flow, response });
    if (r.data) await signedIn(r.data);
    return r.error;
}

/** What to call a passkey made here, in the account's list. */
function deviceName(): string {
    const ua = navigator.userAgent;
    if (/iPhone/.test(ua)) return 'iPhone';
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
    if (/Android/.test(ua)) return 'Android';
    return /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Passkey';
}

export async function addPasskey(): Promise<string> {
    const { startRegistration } = await import('@simplewebauthn/browser');
    const make = await call<{ flow: string; options: Parameters<typeof startRegistration>[0]['optionsJSON'] }>('/passkey/new', { label: deviceName() });
    if (!make.data) {
        if (make.code === 'reauth') account.then = 'passkey';
        return make.error;
    }
    let response;
    try { response = await startRegistration({ optionsJSON: make.data.options }); } catch (e) {
        if ((e as Error).name === 'InvalidStateError') return 'Den här enheten har redan en passkey till kontot.';
        // also what Safari says when it won't ask: silence would look like a button that does nothing
        return changedMind(e) ? 'Det blev ingen passkey. Försök igen.' : 'Det gick inte att spara en passkey här.';
    }
    const r = await call('/passkey/add', { flow: make.data.flow, response });
    if (r.code === 'reauth') account.then = 'passkey';
    if (r.data) account.note = 'Klart! Nästa gång kan du logga in med din passkey.';
    await loadAccount();
    return r.error;
}

/** Leaves for Google; the player comes back to ?konto= (fromGoogle). */
export async function googleSignIn(age13: boolean): Promise<string> {
    const r = await call<{ url: string }>('/google', { age13 });
    if (!r.data) return r.error;
    if (hud.joined) savePosition();
    location.href = r.data.url;
    return '';
}

const BACK: Record<string, string> = {
    ny: 'Klart! Du har ett konto.', ok: 'Du är inloggad.', avbrutet: '',
    'no-account': 'Det finns inget konto där. Skriv ett namn och gå in, så kan du skapa ett i menyn.',
    finns: 'Det finns redan ett konto med den e-postadressen. Logga in med e-post, så kan du lägga till Google sedan.',
    taken: 'Det Google-kontot hör till ett annat konto här.',
    reauth: 'Bekräfta först att det är du: logga in igen, och lägg sedan till Google.',
};
/** What Google's answer was (?konto=), once; '' if the player didn't come from there. */
export function fromGoogle(): string {
    const url = new URL(location.href), konto = url.searchParams.get('konto');
    if (konto === null) return '';
    url.searchParams.delete('konto');
    history.replaceState(history.state, '', url);
    return BACK[konto] ?? 'Det gick inte att logga in med Google. Försök igen.';
}

export async function removeMethod(id: string): Promise<string> {
    const r = await call('/remove', { id });
    await loadAccount();
    return r.error;
}

/** Nobody in particular again: from the start. */
async function leave(path: string): Promise<string> {
    const r = await call(path, {});
    if (!r.data) return r.error;
    save('elmhood:name', null);
    location.reload();
    return '';
}
export const logout = () => leave('/logout');
export const deleteAccount = () => leave('/delete');
