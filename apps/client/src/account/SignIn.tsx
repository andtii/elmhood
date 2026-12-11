// Signing in: an address and the code mailed to it, or a passkey, or Google. The same form makes an
// account the first time. On the join screen, and in the account panel (Account.tsx).
import { component } from 'sigx';
import { CODE_DIGITS, PRIVACY_PATH } from '@elmhood/protocol';
import { account, askCode, giveCode, googleSignIn, passkeySignIn, passkeysHere } from './store.ts';
import { hud } from '../state.ts';
import './account.css';

/** don't walk while typing */
const quiet = (e: Event) => e.stopPropagation();

/** `confirm`: the account signed in here, once more. */
export const SignIn = component<{ confirm?: boolean }>((ctx) => {
    const ui = ctx.signal({ email: '', age: false, code: '', flow: '', to: '', busy: false, error: '' });
    const run = async (fn: () => Promise<string>) => {
        if (ui.busy) return;
        ui.busy = true;
        ui.error = '';
        const error = await fn();
        ui.busy = false;
        ui.error = error;
    };
    const confirm = () => !!ctx.props.confirm;
    /** an account needs a player of 13; someone who has one has said so */
    const old = () => {
        if (confirm() || ui.age) return true;
        ui.error = 'Kryssa i att du har fyllt 13 år.';
        return false;
    };
    const send = (e?: Event) => {
        e?.preventDefault();
        if (!old()) return;
        void run(async () => {
            const r = await askCode(confirm() ? null : ui.email, ui.age);
            if (r.data) { ui.flow = r.data.flow; ui.to = r.data.email; ui.code = ''; }
            return r.error;
        });
    };
    const check = (e: Event) => {
        e.preventDefault();
        void run(() => giveCode(ui.flow, ui.code));
    };
    const typed = (e: Event) => {
        ui.code = (e.target as HTMLInputElement).value;
        if (ui.code.replace(/\D/g, '').length === CODE_DIGITS) void run(() => giveCode(ui.flow, ui.code));
    };
    return () => {
        const can = account.info?.can;
        if (!can) return null;
        if (ui.flow) return (
            <form class="sign-in" onSubmit={check}>
                <p>Vi har skickat en kod till <b>{ui.to}</b>. Hittar du den inte? Titta i skräpposten.</p>
                <input class="sign-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={CODE_DIGITS + 1} placeholder={'0'.repeat(CODE_DIGITS)} aria-label="Koden"
                    value={ui.code} onInput={typed} onKeydown={quiet} ref={(el: HTMLInputElement) => { if (el && !ui.code) setTimeout(() => el.focus(), 0); }} />
                {ui.error && <p class="sign-error" role="alert">{ui.error}</p>}
                <button class="sign-go" type="submit" disabled={ui.busy}>Fortsätt</button>
                <button class="sign-link" type="button" onClick={() => { ui.flow = ''; ui.error = ''; }}>Skicka en ny kod</button>
            </form>
        );
        // whoever can moderate confirms with their passkey, nothing less
        const only = confirm() && !!account.info!.role;
        const hasMail = !only && (!confirm() || account.info!.methods.some((m) => m.type === 'email'));
        // confirming with a passkey the account doesn't have only leads astray
        const hasKey = !confirm() || account.info!.methods.some((m) => m.type === 'passkey');
        return (
            <form class="sign-in" onSubmit={send}>
                {!confirm() && can.email && <input type="email" name="email" autoComplete="email" placeholder="Din e-postadress" aria-label="Din e-postadress" required
                    value={ui.email} onInput={(e: Event) => { ui.email = (e.target as HTMLInputElement).value; }} onKeydown={quiet} />}
                {!confirm() && <label class="sign-age">
                    <input type="checkbox" name="age" checked={ui.age} onChange={(e: Event) => { ui.age = (e.target as HTMLInputElement).checked; ui.error = ''; }} />
                    <span>Jag har fyllt 13 år</span>
                </label>}
                {ui.error && <p class="sign-error" role="alert">{ui.error}</p>}
                {can.email && hasMail && <button class="sign-go" type="submit" disabled={ui.busy}>{confirm() ? 'Skicka en kod till min e-post' : 'Skicka en kod'}</button>}
                {passkeysHere() && hasKey && <button class="sign-other" type="button" disabled={ui.busy} onClick={() => run(passkeySignIn)}>{confirm() ? 'Bekräfta med passkey' : 'Logga in med sparad passkey'}</button>}
                {passkeysHere() && hasKey && <small>{confirm() ? 'Finns din passkey på en annan enhet? Välj det, så får du en QR-kod att läsa av med den.' : 'Ingen passkey än? Använd e-post först, sedan kan du skapa en.'}</small>}
                {can.google && !only && <button class="sign-other" type="button" disabled={ui.busy} onClick={() => { if (old()) void run(() => googleSignIn(ui.age)); }}>Fortsätt med Google</button>}
                {!confirm() && <small>{hud.joined ? 'Inget lösenord. Har du inget konto får du ett.' : 'Inget konto än? Gå in med ditt namn först, så skapar du det i menyn.'} <a href={PRIVACY_PATH} target="_blank" rel="noopener">Så hanterar vi dina uppgifter</a></small>}
            </form>
        );
    };
});
