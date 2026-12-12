// Voice chat: push-to-talk (hold Q; on touch screens the Talk button in TouchControls), a chip
// with the state of the mic (zone F, bottom left), and why voice doesn't work when it doesn't.
// Open mic and mute are in the menu (hud/Menu.tsx).
import { call, leaveCall } from '../friends/calls.ts';
import { friends } from '../friends/store.ts';
import { play } from '../games/state.ts';
import { component } from 'sigx';
import { VOICE } from '../config.ts';
import { TOUCH } from '../device.ts';
import { setHeld, voiceHud } from './mic.ts';
import { Icon } from '../hud/icons.tsx';
import { VOICE_DEBUG, VoiceDebug } from './VoiceDebug.tsx';
import './voice.css';

const KEY = VOICE.talkKey.replace(/^Key/, '');

function typing(e: Event) {
    const el = e.target as HTMLElement | null;
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

/** "Samtal: Ann, Bo · ringer Cia · Lägg på": the group call we are in (friends/calls.ts). */
function CallLine() {
    const others: string[] = [];
    call.members.forEach((id, i) => { if (id !== play.myId) others.push(call.names[i]); });
    const rung = call.ringing.map((pid) => friends.list?.friends.find((f) => f.pid === pid)?.name ?? '').filter(Boolean);
    return (
        <div class="voice-call">
            <span><b>Samtal</b>{others.length ? `: ${others.join(', ')}` : ''}{rung.length ? ` · ringer ${rung.join(', ')}` : ''}</span>
            <button class="voice-hang" onClick={leaveCall}>Lägg på</button>
        </div>
    );
}

export const VoicePanel = component((ctx) => {
    const down = (e: KeyboardEvent) => { if (e.code === VOICE.talkKey && !e.repeat && !typing(e)) setHeld(true); };
    const up = (e: KeyboardEvent) => { if (e.code === VOICE.talkKey) setHeld(false); };
    const blur = () => setHeld(false); // a key released in another window never sends keyup here
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    ctx.onUnmounted(() => {
        window.removeEventListener('keydown', down);
        window.removeEventListener('keyup', up);
        window.removeEventListener('blur', blur);
        setHeld(false);
    });
    const stop = (e: Event) => e.stopPropagation(); // don't start mouse look / the joystick

    return () => {
        const v = voiceHud;
        const inCall = call.id >= 0;
        // on a touch screen the Talk button (touch/TouchControls.tsx) shows the state: only say why
        // voice doesn't work, when it doesn't. Open mic and mute are in the menu (hud/Menu.tsx)
        if (TOUCH) return (v.message || VOICE_DEBUG || inCall) ? (
            <div class="voice touch" onPointerDown={stop}>
                {inCall && <CallLine />}
                {v.message && <div class="voice-msg">{v.message}</div>}
                {VOICE_DEBUG && <VoiceDebug />}
            </div>
        ) : null;
        const state = v.muted ? 'Mikrofonen är av'
            : v.mic === 'asking' ? 'Tillåt mikrofonen…'
                : v.talking ? (v.openMic ? 'Öppen mikrofon: du hörs' : 'Du pratar')
                    : `Håll ${KEY} för att prata`;
        const cls = `voice chip${v.talking ? ' talking' : ''}${v.speaking ? ' loud' : ''}${v.muted ? ' muted' : ''}`;
        return (
            <div class={cls} onPointerDown={stop} title="Öppen mikrofon och av/på finns i menyn">
                <span class="mic"><Icon name={v.muted ? 'micOff' : 'mic'} /></span>
                <span class="voice-state">{state}</span>
                {!inCall && v.peers > 0 && <span class="voice-peers" title="Spelare du hör och som hör dig">· {v.peers} hör dig</span>}
                {inCall && <CallLine />}
                {v.message && <div class="voice-msg">{v.message}</div>}
                {VOICE_DEBUG && <VoiceDebug />}
            </div>
        );
    };
});
