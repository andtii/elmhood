// The player's account: what /api/account knows (packages/protocol/src/signin.ts does the work), and
// the ways in. Everything here answers with '' or what to tell the player.
import { signal } from 'sigx';
import { ACCOUNT_PATH, type AccountError, type AccountInfo, type CodeSent, type JoinReply, type SignInNew, type SignInReply } from '@elmhood/protocol';
import { hud } from '../hudState.ts';
import { keepHere, save, takeHere } from '../storage.ts';
import { stopPlaying } from '../net/back.ts';
import { savedLook, setLookUnsaved } from '../kuller/look.ts';
import { encodeLook } from '../kuller/lookCode.ts';
import { makePasskey } from './passkey.ts';
import { watched } from '../version/watch.ts';

export const account = signal({
    info: null as AccountInfo | null,
    /** the account panel: show the sign-in form to confirm who it is (the server asked) */
    confirm: false,
    /** what was asked for when the server wanted that: the panel goes on with it after */
    then: '' as '' | 'passkey' | 'other-device',
    note: '',
    /** somebody new has proved who they are, and picks the name their account gets (SignIn.tsx).
     *  `flow`: '' when the browser's cookie has it (back from Google) */
    pick: null as { flow: string; name: string } | null,
    /** no passkey came of it (passkey.ts): how to get one anyway */
    refused: '' as '' | 'none' | 'had',
});

/** Is there any way to sign in on this server? */
export const canSignIn = () => !!account.info && (account.info.can.email || account.info.can.google);
export const isAccount = () => account.info?.kind === 'account';
export { passkeysHere } from './passkey.ts';

/** `status`: 0 when no answer came. */
type Got<T> = { data: T; error: ''; status: number; code?: undefined } | { data: null; error: string; status: number; code?: AccountError['code'] };

async function call<T>(path: string, body?: object): Promise<Got<T>> {
    try {
        const r = await fetch(ACCOUNT_PATH + path, {
            method: body ? 'POST' : 'GET', credentials: 'same-origin',
            ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
        });
        const b = await r.json() as T & Partial<AccountError>;
        if (r.ok) return { data: b, error: '', status: r.status };
        if (b.code === 'reauth') account.confirm = true;
        return { data: null, error: b.error ?? 'Något gick fel. Försök igen.', status: r.status, code: b.code };
    } catch {
        return { data: null, error: 'Når inte servern. Försök igen.', status: 0 };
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
    account.pick = null;
    account.note = j.created ? `Klart! Du har ett konto, ${j.name}.` : `Du är inloggad som ${j.name}.`;
    const other = j.pid !== hud.pid;
    // somebody else: they asked for nothing
    if (other) account.then = '';
    // the account's figure, not one this device hadn't saved yet
    if (other) setLookUnsaved(false);
    hud.name = j.name;
    save('elmhood:name', j.name);
    if (!hud.joined) walkIn?.(j);
    else {
        // in the game, whose file has the connection (net.ts is not loaded with the title screen)
        const net = await watched(() => import('../net/net.ts'))();
        if (other) net.rejoin();
        else net.sendMessage({ type: 'look', token: j.token });
    }
    await loadAccount();
}

/** Mails a code; `email` null: to the account's own address. Where it went, and what to hand in with it. */
export const askCode = (email: string | null, age13: boolean) => call<CodeSent>('/email', email === null ? { self: true } : { email, age13 });

/** Hands in a mailed code. Right, for an address with no account and nobody playing here: `account.pick`
 *  asks for a name (`name`: the one on the ticket). `again`: the code itself wasn't the trouble. */
export async function giveCode(flow: string, code: string, name: string): Promise<{ error: string; again: boolean }> {
    const r = await call<SignInReply | SignInNew>('/code', { flow, code });
    if (r.data && 'pick' in r.data) account.pick = { flow: r.data.pick, name };
    else if (r.data) await signedIn(r.data);
    return { error: r.error, again: r.status !== 400 };
}

/** The name somebody new has picked: they have an account, and are in. */
export async function pickName(name: string): Promise<string> {
    const made = savedLook();
    const r = await call<SignInReply>('/new', { flow: account.pick?.flow ?? '', name, look: made ? encodeLook(made) : undefined });
    if (r.data) await signedIn(r.data);
    // too late: who they are has to be proved again
    else if (r.code === 'again') account.pick = null;
    return r.error;
}

/** The player closed the browser's own dialog: nothing to say about that. */
const changedMind = (e: unknown) => ['NotAllowedError', 'AbortError'].includes((e as Error).name);

export async function passkeySignIn(): Promise<string> {
    const { startAuthentication } = await watched(() => import('@simplewebauthn/browser'))();
    const ask = await call<{ flow: string; options: Parameters<typeof startAuthentication>[0]['optionsJSON'] }>('/passkey/ask', {});
    if (!ask.data) return ask.error;
    let response;
    try { response = await startAuthentication({ optionsJSON: ask.data.options }); } catch (e) { return changedMind(e) ? '' : 'Det gick inte att använda passkeyn här.'; }
    const r = await call<SignInReply>('/passkey/login', { flow: ask.data.flow, response });
    if (r.data) await signedIn(r.data);
    return r.error;
}

/** `elsewhere`: on another device, by a QR code. */
export async function addPasskey(elsewhere = false): Promise<string> {
    const r = await makePasskey(call, elsewhere);
    account.refused = r.refused ?? '';
    if (r.code === 'reauth') account.then = elsewhere ? 'other-device' : 'passkey';
    if (!r.error) {
        account.note = elsewhere ? 'Klart! Nu kan du logga in på den andra enheten med dess passkey.' : 'Klart! Nästa gång kan du logga in med din passkey.';
        await loadAccount();
    }
    return r.error;
}

const TICKET_NAME = 'elmhood:ticket-name';

/** Leaves for Google; the player comes back to ?konto= (fromGoogle). `name`: the one on the ticket. */
export async function googleSignIn(age13: boolean, name = ''): Promise<string> {
    const r = await call<{ url: string }>('/google', { age13 });
    if (!r.data) return r.error;
    if (hud.joined) (await import('../state.ts')).savePosition();   // in the game, whose file has the player
    keepHere(TICKET_NAME, name);
    location.href = r.data.url;
    return '';
}

const BACK: Record<string, string> = {
    ny: 'Klart! Du har ett konto.', ok: 'Du är inloggad.', avbrutet: '',
    'no-account': 'Det finns inget konto där.',
    finns: 'Det finns redan ett konto med den e-postadressen. Logga in med e-post, så kan du lägga till Google sedan.',
    taken: 'Det Google-kontot hör till ett annat konto här.',
    reauth: 'Bekräfta först att det är du: logga in igen, och lägg sedan till Google.',
};
/** What Google's answer was (?konto=), once; '' if the player didn't come from there. `onlyWrong`:
 *  nor if it went well. */
export function fromGoogle(onlyWrong = false): string {
    const url = new URL(location.href), konto = url.searchParams.get('konto');
    if (konto === null) return '';
    url.searchParams.delete('konto');
    history.replaceState(history.state, '', url);
    const name = takeHere(TICKET_NAME);
    if (konto === 'namn') {
        // new here: nothing went wrong, they pick a name
        account.pick = { flow: '', name: name || hud.name };
        return '';
    }
    if (onlyWrong && (konto === 'ny' || konto === 'ok')) return '';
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
    stopPlaying();
    location.reload();
    return '';
}
export const logout = () => leave('/logout');
export const deleteAccount = () => leave('/delete');
