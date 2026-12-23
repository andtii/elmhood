// "Lägg till en annan enhet" on the admin page: from a device that is signed in here with its passkey, one for the
// phone that has none (a mailed code gives staff none: docs/design/admin.md).
import { component } from 'sigx';
import { makePasskey, OTHER_DEVICE, OTHER_HOW } from '../account/passkey.ts';
import { passkeySignIn, signAsk } from './api.ts';

export const OtherDevice = component<{ shut: () => void }>((ctx) => {
    /** `confirm`: it was too long since the passkey was shown. Then a tap of its own: Safari makes none without one */
    const ui = ctx.signal({ step: 'make' as 'make' | 'confirm' | 'done', busy: false, error: '' });
    const work = async (fn: () => Promise<void>) => {
        if (ui.busy) return;
        ui.busy = true; ui.error = '';
        await fn();
        ui.busy = false;
    };
    const make = () => void work(async () => {
        const r = await makePasskey(signAsk, true);
        if (r.code === 'reauth') { ui.step = 'confirm'; return; }
        ui.error = r.error;
        if (!r.error) ui.step = 'done';
    });
    const confirm = () => void work(async () => {
        ui.error = await passkeySignIn();
        if (!ui.error) ui.step = 'make';
    });
    return () => (
        <div class="ad-modal"><section class="ad-card ad-again" role="dialog" aria-modal="true" aria-label={OTHER_DEVICE}>
            <h2>{OTHER_DEVICE}</h2>
            <p>{ui.step === 'done' ? 'Klart! Logga in här på den andra enheten, med passkeyn den har nu.' : ui.step === 'confirm' ? 'Det var ett tag sedan du visade din passkey. Bekräfta först att det är du, sedan får du koden.' : OTHER_HOW}</p>
            {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
            <div class="ad-row">
                {ui.step === 'make' && <button class="ad-btn main" disabled={ui.busy} onClick={make}>Visa QR-koden</button>}
                {ui.step === 'confirm' && <button class="ad-btn main" disabled={ui.busy} onClick={confirm}>Bekräfta med passkey</button>}
                <button class="ad-btn" onClick={() => ctx.props.shut()}>{ui.step === 'done' ? 'Stäng' : 'Avbryt'}</button>
            </div>
        </section></div>
    );
});
