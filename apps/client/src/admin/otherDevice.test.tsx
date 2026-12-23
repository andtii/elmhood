// A passkey for another device: every state somebody can end up in, on the admin page and in the game's account panel, with a made-up server and browser.
import { component, render } from 'sigx';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AccountInfo } from '@elmhood/protocol';

const browser = vi.hoisted(() => ({ make: async (): Promise<object> => ({}), show: async (): Promise<object> => ({}) }));
vi.mock('@simplewebauthn/browser', () => ({ startRegistration: () => browser.make(), startAuthentication: () => browser.show() }));

import { Setup } from './Setup.tsx';
import { Gate } from './Gate.tsx';
import { OtherDevice } from './OtherDevice.tsx';
import { AccountPanel } from '../account/Account.tsx';
import { account, loadAccount } from '../account/store.ts';
import { closePanel, openPanel } from '../hud/panels.ts';
import { hud } from '../hudState.ts';

const info = (role: AccountInfo['role'], passkey: boolean, kind: AccountInfo['kind'] = 'account'): AccountInfo => ({
    kind, role, name: 'Åsa', can: { email: true, google: false, passkey: true },
    methods: kind === 'account' ? [{ id: 'email:a', type: 'email', label: 'a@example.se', created: 0 }, ...(passkey ? [{ id: 'passkey:k', type: 'passkey' as const, label: 'Mac', created: 0 }] : [])] : [],
});
/** the server: who is signed in, whether it wants the passkey first, and what it was asked */
let me: AccountInfo, stale: boolean, asked: [string, Record<string, unknown>][], root: HTMLElement;
const no = (name: string) => () => Promise.reject(Object.assign(new Error(name), { name }));

beforeEach(() => {
    stale = false; asked = []; hud.pid = 'p_1';
    browser.make = browser.show = async () => ({});
    vi.stubGlobal('PublicKeyCredential', Object.assign(function () { /* there */ }, { isUserVerifyingPlatformAuthenticatorAvailable: async () => true }));
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
        const path = url.replace('/api/account', '');
        if (init?.body) asked.push([path, JSON.parse(init.body as string)]);
        if (path === '/passkey/new' && stale) return new Response(JSON.stringify({ error: 'Bekräfta först att det är du.', code: 'reauth' }), { status: 403 });
        if (path === '/passkey/login') stale = false;
        return new Response(JSON.stringify(path === '' ? me : path === '/email' ? { flow: 'm', email: 'a@example.se', several: false } : { flow: 'f', options: {}, name: 'Åsa', pid: 'p_1' }));
    });
    root = document.body.appendChild(document.createElement('div'));
});
afterEach(() => { render(null as never, root); root.remove(); closePanel('account'); vi.unstubAllGlobals(); });

const says = (text: string) => vi.waitFor(() => expect(root.textContent).toContain(text));
const press = async (text: string) => {
    const find = () => [...root.querySelectorAll('button')].find((b) => b.textContent!.includes(text));
    await vi.waitFor(() => expect(find()?.disabled).toBe(false));
    find()!.click();
};
const HELP = 'Din passkey finns på en annan enhet. Öppna Elmhood där';
const places = () => asked.filter(([p]) => p === '/passkey/new').map(([, b]) => [b.here, b.phone]);

it('staff on a new phone, signed in there: told at once where the passkey is, with nothing mailed or made', async () => {
    me = info('admin', true);
    render(<Setup done={() => {}} />, root);
    await says(HELP);
    expect(root.querySelector('button')).toBe(null);
    expect(asked).toEqual([]);
});

it('staff nobody knows yet on that phone: told as soon as the code says who it is', async () => {
    me = info('', false, 'guest');
    render(<Setup done={() => {}} />, root);
    await says('Först en kod');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await says('Koden vi skickade');
    me = info('moderator', true);
    root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await says(HELP);
    expect(asked.some(([p]) => p === '/passkey/new')).toBe(false);
});

it('a player with no role still makes one there', async () => {
    me = info('', false);
    const done = vi.fn();
    render(<Setup done={done} />, root);
    await press('Skapa passkey');
    await vi.waitFor(() => expect(done).toHaveBeenCalled());
    expect(places()).toEqual([[true, false]]);
});

it('a device that has one already: sign in with it, or add another', async () => {
    me = info('', true);
    browser.make = no('InvalidStateError');
    render(<Setup done={() => {}} />, root);
    await press('Skapa passkey');
    await says('har redan en passkey till kontot. Logga in med den.');
    await press('Lägg till en annan enhet');
    await says('Den enheten har redan en passkey');
    expect(places()).toEqual([[true, false], [false, true]]);
});

it('a sign-in on the admin page that found none says where to go', async () => {
    browser.show = no('NotAllowedError');
    const state = { gate: 'sign-in' as const, text: '' };
    render(<Gate title="Ordning" who="För moderatorer." state={state} load={async () => {}} />, root);
    expect(root.textContent).not.toContain(HELP);
    await press('Logga in med passkey');
    await says(HELP);
});

it('the admin page, signed in: the passkey first when it was long ago, then the QR code', async () => {
    stale = true;
    render(<OtherDevice shut={() => {}} />, root);
    await says('Bluetooth');
    await press('Visa QR-koden');
    await press('Bekräfta med passkey');
    await press('Visa QR-koden');
    await says('Klart!');
    expect(places()).toEqual([[false, true], [false, true]]);
});

const Panel = component(() => () => <AccountPanel />);
const openAccount = async () => { await loadAccount(); Object.assign(account, { then: '', note: '', refused: '', confirm: false }); openPanel('account'); render(<Panel />, root); };

it('the account panel has the row only for somebody with a passkey', async () => {
    me = info('', false);
    await openAccount();
    await says('Skapa en passkey');
    expect(root.textContent).not.toContain('Lägg till en annan enhet');
    me = info('', true);
    await loadAccount();
    await says('Lägg till en annan enhet (telefon, surfplatta)');
    await says('QR-kod att läsa av');
});

it('there: confirmed first, then on to the other device, not to one on this', async () => {
    me = info('admin', true);
    stale = true;
    await openAccount();
    await press('Lägg till en annan enhet');
    await says('sedan får du koden till den andra enheten');
    // (whoever stands with the phone reads it here too)
    await says(HELP);
    await press('Bekräfta med passkey');
    await press('Visa QR-koden');
    await says('Klart! Nu kan du logga in på den andra enheten');
    expect(places()).toEqual([[false, true], [false, true]]);
});

it('there: a device that has one already offers another', async () => {
    me = info('', true);
    browser.make = no('InvalidStateError');
    await openAccount();
    await press('Skapa en passkey på den här enheten');
    await says('Logga in med den.');
    expect([...root.querySelectorAll('.sign-link')].map((b) => b.textContent)).toEqual(['Lägg till en annan enhet (telefon, surfplatta)']);
});
