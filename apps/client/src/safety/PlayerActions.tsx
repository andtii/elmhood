// What one can do about another player, wherever one acts on them (the friends panel's ⋯, a name in
// the chat): Tysta, Blockera / Sluta blockera, Anmäl (store.ts). Buttons only: the place they go in
// lays them out.
import { component } from 'sigx';
import { REASONS, NOTE_MOST, type ReportReason } from '@elmhood/protocol';
import { Icon } from '../hud/icons.tsx';
import { closePanel, isOpen } from '../hud/panels.ts';
import { lasts } from './blocklist.ts';
import { blockedKey, mayReport, mutedKey, openReport, safety, sendReport, setBlocked, setMuted } from './store.ts';
import './safety.css';

/** `k`: the player's public id (or `#<connection>` without accounts); `done`: after a tap (closing a menu). */
export function PlayerActions(p: { k: string; name: string; done?: () => void }) {
    const blocked = blockedKey(p.k), muted = mutedKey(p.k);
    const then = (f: () => unknown) => () => { void f(); p.done?.(); };
    return (
        <>
            {!blocked && <button class="sf-act" onClick={then(() => setMuted(p.k, p.name, !muted))}>{muted ? 'Sluta tysta' : 'Tysta'}</button>}
            <button class="sf-act" onClick={then(() => setBlocked(p.k, p.name, !blocked))}>{blocked ? 'Sluta blockera' : 'Blockera'}</button>
            {mayReport() && lasts(p.k) && <button class="sf-act" onClick={then(() => openReport(p.k, p.name))}>Anmäl</button>}
        </>
    );
}

/** The report form (zone D, PanelId 'report'): why, in a few words, and send. */
export const Report = component((ctx) => {
    const ui = ctx.signal({ reason: '' as ReportReason | '', text: '', sent: false });
    let about = '';
    return () => {
        const r = safety.report;
        if (!isOpen('report') || !r) return null;
        const of = r.pid + (r.about?.text ?? '');
        if (about !== of) { about = of; ui.reason = r.about?.reason ?? ''; ui.text = r.about?.text ?? ''; ui.sent = false; }
        const close = () => { closePanel('report'); safety.report = null; };
        const send = async (e: Event) => {
            e.preventDefault();
            if (ui.reason && await sendReport(ui.reason, ui.text)) ui.sent = true;
        };
        return (
            <section class="panel hud-menu sf-panel" aria-label="Anmäl" onPointerDown={(e: Event) => e.stopPropagation()}>
                <header class="menu-head">
                    <b>Anmäl {r.name}</b>
                    <button class="x" aria-label="Stäng" onClick={close}><Icon name="close" size={18} /></button>
                </header>
                {ui.sent ? <>
                    <p class="sf-what">{safety.note}</p>
                    <p class="sf-what">Vill du slippa {r.name}? Blockera hen under Vänner i menyn eller i chatten.</p>
                    <button class="sf-wide" onClick={close}>Stäng</button>
                </> : (
                    <form class="sf-form" onSubmit={send}>
                        <p class="sf-what">Vad har hänt? En moderator läser det. {r.name} får inte veta vem som anmälde.</p>
                        <div class="sf-reasons" role="radiogroup" aria-label="Varför">
                            {REASONS.map((x) => (
                                <label class={ui.reason === x.value ? 'on' : ''}>
                                    <input type="radio" name="sf-reason" value={x.value} checked={ui.reason === x.value} onChange={() => { ui.reason = x.value; }} />
                                    {x.label}
                                </label>
                            ))}
                        </div>
                        <textarea class="sf-note" rows={3} maxLength={NOTE_MOST} placeholder="Berätta gärna mer (frivilligt)" aria-label="Berätta mer"
                            value={ui.text} onKeydown={(e: KeyboardEvent) => e.stopPropagation()} onInput={(e: Event) => { ui.text = (e.target as HTMLTextAreaElement).value; }} />
                        {safety.note && <p class="sf-note-out" role="status">{safety.note}</p>}
                        <button class="sf-wide" type="submit" disabled={!ui.reason || safety.busy}>Skicka</button>
                    </form>
                )}
            </section>
        );
    };
});
