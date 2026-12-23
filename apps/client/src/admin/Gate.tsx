// Before a staff page shows anything: signing in with a passkey (or making one), or why not. Used
// by /admin/. `gate` and `text` come from the page's first asking (sign-in: no
// passkey session; no: not staff; '': no answer, `text` says why, or still asking).
import { component } from 'sigx';
import { passkeySignIn } from './api.ts';
import { ON_OTHER } from '../account/passkey.ts';
import { Setup } from './Setup.tsx';

export type GateState = { gate: '' | 'sign-in' | 'no'; text: string };

export const Gate = component<{ title: string; who: string; state: GateState; load: () => Promise<void> }>((ctx) => {
    const ui = ctx.signal({ setup: false, missed: false, busy: false, error: '', note: '' });
    const signIn = async () => {
        if (ui.busy) return;
        ui.busy = true; ui.setup = false; ui.note = '';
        ui.error = await passkeySignIn();
        ui.missed = !!ui.error;
        if (!ui.error) await ctx.props.load();
        ui.busy = false;
    };
    const made = () => { ui.setup = false; ui.missed = false; ui.error = ''; ui.note = 'Klart, din passkey är sparad. Logga nu in med den.'; };
    return () => {
        const { gate, text } = ctx.props.state;
        return (
            <main class="ad-gate">
                <h1>{ctx.props.title}</h1>
                {gate === 'sign-in' && <>
                    <p>{ctx.props.who} Logga in med din passkey.</p>
                    {ui.note && <p class="ad-note" role="status">{ui.note}</p>}
                    {!ui.setup && <button class="ad-btn main" disabled={ui.busy} onClick={() => void signIn()}>Logga in med passkey</button>}
                    {ui.error && <p class="ad-error" role="alert">{ui.error}</p>}
                    {ui.missed && !ui.setup && <>
                        <p>Visades en QR-kod? Då finns ingen passkey på den här enheten. Läs av koden med telefonen som har den, eller skapa en här.</p>
                        <p>Är du moderator eller admin? {ON_OTHER}</p>
                    </>}
                    {ui.setup ? <><Setup done={made} /><button class="ad-btn" onClick={() => { ui.setup = false; }}>Jag har redan en passkey</button></> : <button class="ad-btn" onClick={() => { ui.setup = true; ui.error = ''; ui.note = ''; }}>Ingen passkey än? Skapa en</button>}
                </>}
                {gate === 'no' && <p>{text}</p>}
                {!gate && (text ? <><p>{text}</p><button class="ad-btn" onClick={() => void ctx.props.load()}>Försök igen</button></> : <p>Ett ögonblick …</p>)}
                <p><a href="/">Till Älmhult</a></p>
            </main>
        );
    };
});
