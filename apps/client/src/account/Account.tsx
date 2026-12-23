// The account panel (zone D, from the menu): make an account or sign in, and then how you sign in,
// your data, signing out and deleting the account.
import { component } from 'sigx';
import { ACCOUNT_PATH, PRIVACY_PATH, type SignInMethod } from '@elmhood/protocol';
import { Icon } from '../hud/icons.tsx';
import { closePanel, isOpen } from '../hud/panels.ts';
import { account, addPasskey, deleteAccount, isAccount, loadAccount, logout, passkeysHere, googleSignIn, removeMethod } from './store.ts';
import { saveProfileName } from '../net/profile.ts';
import { SignIn } from './SignIn.tsx';
import { Perks } from './Perks.tsx';
import { members, WHY } from './members.ts';
import { OTHER_DEVICE, OTHER_HOW, passkeyHelp } from './passkey.ts';
import './account.css';

const KIND: Record<SignInMethod['type'], string> = { email: 'E-post', google: 'Google', passkey: 'Passkey' };

export const AccountPanel = component((ctx) => {
    const ui = ctx.signal({ busy: false, error: '', deleting: false,
        /** changing the name: what it says in the field */
        naming: false, name: '' });
    const run = async (fn: () => Promise<string>) => {
        if (ui.busy) return;
        ui.busy = true;
        ui.error = '';
        account.note = '';
        account.then = '';
        account.refused = '';
        const error = await fn();
        ui.busy = false;
        // asked to confirm who it is: the form says so itself
        ui.error = account.confirm ? '' : error;
    };
    const rename = (e: Event) => {
        e.preventDefault();
        void run(async () => {
            const error = await saveProfileName(ui.name.trim());
            if (!error) { ui.naming = false; await loadAccount(); account.note = `Nu heter du ${account.info?.name}.`; }
            return error;
        });
    };
    return () => {
        const a = account.info;
        if (!isOpen('account') || !a) {
            if (ui.deleting) ui.deleting = false;
            if (ui.naming) ui.naming = false;
            if (members.why) members.why = '';
            return null;
        }
        const has = (t: SignInMethod['type']) => a.methods.some((m) => m.type === t);
        return (
            <section class="panel hud-menu account-panel" aria-label="Konto" onPointerDown={(e: Event) => e.stopPropagation()}>
                <header class="menu-head">
                    <b>{isAccount() ? a.name : members.why ? WHY[members.why] : 'Bli medlem'}</b>
                    <button class="x" aria-label="Stäng" onClick={() => { account.confirm = false; account.then = ''; account.note = ''; account.refused = ''; ui.error = ''; closePanel('account'); }}><Icon name="close" size={18} /></button>
                </header>
                {account.note && <p class="account-note" role="status">{account.note}</p>}
                {ui.error && <p class="sign-error" role="alert">{ui.error}</p>}
                {account.refused && <>
                    {account.refused === 'none' && passkeyHelp() && <p class="account-what">{passkeyHelp()}</p>}
                    <button class="sign-link" disabled={ui.busy} onClick={() => run(() => addPasskey(true))}>{account.refused === 'had' ? OTHER_DEVICE : 'Spara den på en annan enhet i stället'}</button>
                    <small>{OTHER_HOW}</small>
                </>}
                {!isAccount() && <>
                    <p class="account-what">{members.why ? 'Skapa ett konto, det är gratis. ' : ''}Med ett konto kan du:</p>
                    <Perks />
                    <p class="account-what">Gratis. Inget lösenord: en kod på mejlen, en passkey eller Google. Har du redan ett konto loggar du in på samma sätt.</p>
                    <SignIn />
                </>}
                {isAccount() && account.confirm && <>
                    <p class="account-what">{account.then === 'other-device' ? 'Det var ett tag sedan du loggade in. Bekräfta först att det är du, sedan får du koden till den andra enheten.' : account.then === 'passkey' ? 'Det var ett tag sedan du loggade in. Bekräfta först att det är du, sedan skapar du din passkey.' : 'Det var ett tag sedan du loggade in. Bekräfta att det är du, så kan du fortsätta.'}</p>
                    <SignIn confirm />
                    <button class="sign-link" onClick={() => { account.confirm = false; account.then = ''; }}>Avbryt</button>
                </>}
                {/* a tap of its own: Safari makes no passkey without one */}
                {isAccount() && !account.confirm && account.then === 'passkey' && <>
                    <p class="account-what">Tack! Nu kan du skapa din passkey.</p>
                    <button class="sign-go" disabled={ui.busy} onClick={() => run(() => addPasskey())}>Skapa passkey</button>
                    <button class="sign-link" onClick={() => { account.then = ''; }}>Inte nu</button>
                </>}
                {isAccount() && !account.confirm && account.then === 'other-device' && <>
                    <p class="account-what">Tack! {OTHER_HOW}</p>
                    <button class="sign-go" disabled={ui.busy} onClick={() => run(() => addPasskey(true))}>Visa QR-koden</button>
                    <button class="sign-link" onClick={() => { account.then = ''; }}>Inte nu</button>
                </>}
                {isAccount() && !account.confirm && !account.then && <>
                    {passkeysHere() && !has('passkey') && (
                        <button class="sign-go account-offer" disabled={ui.busy} onClick={() => run(() => addPasskey())}>
                            <b>Skapa en passkey</b><span>så loggar du in med Face ID, fingeravtryck eller skärmlås nästa gång</span>
                        </button>
                    )}
                    <div class="menu-rows">
                        {ui.naming ? <form class="account-name" onSubmit={rename}>
                            <input name="name" aria-label="Ditt namn i byn" autoComplete="nickname" spellCheck={false} maxLength={20} required value={ui.name}
                                onInput={(e: Event) => { ui.name = (e.target as HTMLInputElement).value; }} onKeydown={(e: Event) => e.stopPropagation()} />
                            <button class="sign-go" type="submit" disabled={ui.busy}>Byt namn</button>
                            <button class="sign-link" type="button" onClick={() => { ui.naming = false; ui.error = ''; }}>Avbryt</button>
                        </form> : <div class="menu-row account-method">
                            <span><b>Namn</b><small>{a.name}</small></span>
                            <button onClick={() => { ui.name = a.name; ui.naming = true; }}>Ändra</button>
                        </div>}
                        {a.methods.map((m) => (
                            <div class="menu-row account-method">
                                <span><b>{KIND[m.type]}</b>{m.type !== 'google' && <small>{m.label}</small>}</span>
                                {a.methods.some((x) => x.id !== m.id && x.type !== 'passkey') && <button disabled={ui.busy} aria-label={`Ta bort ${KIND[m.type]} ${m.label}`} onClick={() => run(() => removeMethod(m.id))}>Ta bort</button>}
                            </div>
                        ))}
                        {passkeysHere() && has('passkey') && <button class="menu-row" disabled={ui.busy} onClick={() => run(() => addPasskey())}><span>Skapa en passkey på den här enheten</span></button>}
                        {passkeysHere() && has('passkey') && <button class="menu-row account-other" disabled={ui.busy} onClick={() => run(() => addPasskey(true))}><span>{OTHER_DEVICE}<small>{OTHER_HOW}</small></span></button>}
                        {a.can.google && !has('google') && <button class="menu-row" disabled={ui.busy} onClick={() => run(() => googleSignIn(true))}><span>Lägg till Google</span></button>}
                        <button class="menu-row" disabled={ui.busy} onClick={() => run(logout)}><span>Logga ut</span></button>
                    </div>
                    <div class="menu-rows account-data">
                        <a class="menu-row" href={`${ACCOUNT_PATH}/export`} download="elmhood.json"><span>Ladda ner mina uppgifter</span></a>
                        {!ui.deleting && <button class="menu-row" onClick={() => { ui.deleting = true; }}><span>Ta bort kontot</span></button>}
                        {ui.deleting && <div class="account-delete">
                            <p>Ditt konto, ditt namn och din figur försvinner, och går inte att få tillbaka.</p>
                            <button class="sign-go" disabled={ui.busy} onClick={() => run(deleteAccount)}>Ta bort kontot för alltid</button>
                            <button class="sign-link" onClick={() => { ui.deleting = false; }}>Behåll det</button>
                        </div>}
                    </div>
                    <small><a href={PRIVACY_PATH} target="_blank" rel="noopener">Så hanterar vi dina uppgifter</a></small>
                </>}
            </section>
        );
    };
});
