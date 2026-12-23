// On the way into the admin page: making a passkey, for someone who has none. Signed in by a mailed
// code just now, the account gets one. The rule itself is the server's: only a passkey opens the page.
import { component } from 'sigx';
import { CODE_DIGITS, type AccountInfo } from '@elmhood/protocol';
import { makePasskey, ON_OTHER, OTHER_DEVICE, OTHER_HOW, passkeyHelp, type Made } from '../account/passkey.ts';
import { accountGet, accountPost, signAsk } from './api.ts';

export const Setup = component<{ done: () => void }>((ctx) => {
    const ui = ctx.signal({
        info: null as AccountInfo | null,
        step: 'wait' as 'wait' | 'mail' | 'code' | 'make' | 'other',
        email: '', age: false, flow: '', to: '', code: '',
        busy: false, error: '', refused: '' as '' | NonNullable<Made['refused']>,
    });
    const isAccount = () => ui.info?.kind === 'account';
    const load = async () => {
        const r = await accountGet<AccountInfo>();
        ui.info = r.data;
        if (r.error) ui.error = r.error;
    };
    /** staff make one only from a session their passkey opened: with one on another device there is nothing to make here, whatever is mailed */
    const next = () => (!isAccount() ? 'mail' : ui.info!.role && ui.info!.methods.some((m) => m.type === 'passkey') ? 'other' : 'make');
    void load().then(() => { if (ui.info) ui.step = next(); });

    const work = async (fn: () => Promise<void>) => {
        if (ui.busy) return;
        ui.busy = true; ui.error = ''; ui.refused = '';
        await fn();
        ui.busy = false;
    };
    const send = (e: Event) => {
        e.preventDefault();
        void work(async () => {
            const r = await accountPost<{ flow: string; email: string }>('/email', isAccount() ? { self: true } : { email: ui.email, age13: ui.age });
            if (!r.data) { ui.error = r.error; return; }
            ui.flow = r.data.flow; ui.to = r.data.email; ui.code = ''; ui.step = 'code';
        });
    };
    const check = () => void work(async () => {
        const r = await accountPost<object>('/code', { flow: ui.flow, code: ui.code });
        if (!r.data) { ui.error = r.error; return; }
        await load();
        ui.step = next();
    });
    const make = (elsewhere: boolean) => void work(async () => {
        const r = await makePasskey(signAsk, elsewhere);
        if (!r.error) { ctx.props.done(); return; }
        // staff confirm with the passkey they have, nobody else has to wait for anything but a code
        if (r.code === 'reauth') { ui.step = ui.info?.role ? 'other' : 'mail'; return; }
        ui.error = r.error;
        ui.refused = r.refused ?? '';
    });

    return () => (
        <section class="ad-setup" aria-label="Skapa en passkey">
            <b>{ui.step === 'other' ? 'Ny enhet' : 'Skapa en passkey'}</b>
            {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
            {ui.step === 'other' && <p>{ON_OTHER}</p>}
            {ui.step === 'mail' && <form class="ad-form" onSubmit={send}>
                <p>{isAccount() ? 'Bekräfta först att det är du, med en kod till din e-post.' : 'Först en kod till e-postadressen du har i Elmhood.'}</p>
                {!isAccount() && <>
                    <input type="email" name="email" autoComplete="email" required placeholder="Din e-postadress" aria-label="Din e-postadress" value={ui.email} onInput={(e: Event) => { ui.email = (e.target as HTMLInputElement).value; }} />
                    <label class="ad-tick"><input type="checkbox" name="age" required checked={ui.age} onChange={(e: Event) => { ui.age = (e.target as HTMLInputElement).checked; }} /><span>Jag har fyllt 13 år</span></label>
                </>}
                <div class="ad-row"><button class="ad-btn main" type="submit" disabled={ui.busy}>Skicka en kod</button></div>
            </form>}
            {ui.step === 'code' && <form class="ad-form" onSubmit={(e: Event) => { e.preventDefault(); check(); }}>
                <label>Koden vi skickade till {ui.to}
                    <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={CODE_DIGITS + 1} required value={ui.code}
                        onInput={(e: Event) => { ui.code = (e.target as HTMLInputElement).value; if (ui.code.replace(/\D/g, '').length === CODE_DIGITS) check(); }} />
                </label>
                <div class="ad-row"><button class="ad-btn main" type="submit" disabled={ui.busy}>Fortsätt</button><button class="ad-btn" type="button" onClick={() => { ui.step = 'mail'; ui.error = ''; }}>Ny kod</button></div>
            </form>}
            {/* a tap of its own: Safari makes no passkey without one */}
            {ui.step === 'make' && <>
                <p>Den sparas på den här enheten, {ui.info?.name}, och du loggar in med Face ID, fingeravtryck eller skärmlåset.</p>
                <div class="ad-row">
                    <button class="ad-btn main" disabled={ui.busy} onClick={() => make(false)}>Skapa passkey</button>
                    {ui.refused && <button class="ad-btn" disabled={ui.busy} onClick={() => make(true)}>{ui.refused === 'had' ? OTHER_DEVICE : 'Spara på en annan enhet'}</button>}
                </div>
                {ui.refused && <p>{OTHER_HOW}</p>}
                {ui.refused === 'none' && passkeyHelp() && <p>{passkeyHelp()}</p>}
            </>}
        </section>
    );
});
