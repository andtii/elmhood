// The way in. Somebody signed in to an account goes straight into town; the title screen is for
// everybody else, and for when that came to nothing (it says why).
import { component } from 'sigx';
import { hud } from '../state.ts';
import { fetchJoin, type Joined } from '../net/join.ts';
import { savedLook } from '../kuller/look.ts';
import { encodeLook } from '../kuller/lookCode.ts';
import { fromGoogle, isAccount, loadAccount } from '../account/store.ts';
import { Title, type TitleProps } from './Title.tsx';
import './gate.css';

/** How long to wait for who this is, and for the way in (ms), before it is the title screen instead. */
const WHO = 4000, IN = 15000;
const within = <T,>(p: Promise<T>, ms: number, or: T) => Promise.race([p, new Promise<T>((ok) => setTimeout(ok, ms, or))]);

export const Gate = component<TitleProps>((ctx) => {
    const ui = ctx.signal({ step: 'who' as 'who' | 'in' | 'title' });
    const enter = async () => {
        if (!(await within(loadAccount().then(isAccount), WHO, false))) { ui.step = 'title'; return; }
        ui.step = 'in';
        // no name: it is the account's, changed only in the account panel
        const look = savedLook();
        const j = await within<Joined>(fetchJoin(undefined, look ? encodeLook(look) : undefined), IN, { kind: 'later', error: '' });
        if (j.kind === 'token') {
            // back from Google: only what went wrong needs saying in the game
            hud.notice = fromGoogle(true);
            ctx.props.onJoin(j.name, j);
            return;
        }
        hud.joinError = j.kind === 'refused' ? j.error : 'Det gick inte att nå spelet just nu. Försök igen om en stund.';
        ui.step = 'title';
    };
    void enter();
    return () => ui.step === 'title'
        ? <Title onJoin={ctx.props.onJoin} />
        : <div class="gate" role="status">{ui.step === 'in' && <p>Kliver på…</p>}</div>;
});
