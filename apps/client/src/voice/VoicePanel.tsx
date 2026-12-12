// Voice chat: one mic switch, on or off (U, or the chip's button; on touch screens the mic button in
// TouchControls; the menu has it too), a chip with its state (zone F, bottom left), and why voice
// doesn't work when it doesn't.
import { call, leaveCall } from '../friends/calls.ts';
import { friends } from '../friends/store.ts';
import { play } from '../games/state.ts';
import { component } from 'sigx';
import { VOICE } from '../config.ts';
import { TOUCH } from '../device.ts';
import { toggleMic, voiceHud } from './mic.ts';
import { Icon } from '../hud/icons.tsx';
import { VOICE_DEBUG, VoiceDebug } from './VoiceDebug.tsx';
import './voice.css';

export const MIC_KEY = VOICE.micKey.replace(/^Key/, '');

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
    const down = (e: KeyboardEvent) => {
        if (e.repeat || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.code === VOICE.micKey) toggleMic();
    };
    window.addEventListener('keydown', down);
    ctx.onUnmounted(() => window.removeEventListener('keydown', down));
    const stop = (e: Event) => e.stopPropagation(); // don't start mouse look / the joystick

    return () => {
        const v = voiceHud;
        const inCall = call.id >= 0;
        // on a touch screen the mic button (touch/TouchControls.tsx) shows the state: only say why
        // voice doesn't work, when it doesn't
        if (TOUCH) return (v.message || VOICE_DEBUG || inCall) ? (
            <div class="voice touch" onPointerDown={stop}>
                {inCall && <CallLine />}
                {v.message && <div class="voice-msg">{v.message}</div>}
                {VOICE_DEBUG && <VoiceDebug />}
            </div>
        ) : null;
        const label = v.mic === 'asking' ? 'Tillåt mikrofonen…' : v.on ? 'Mikrofon på' : 'Mikrofon av';
        const cls = `voice chip${v.talking ? ' talking' : ''}${v.speaking ? ' loud' : ''}`;
        return (
            <div class={cls} onPointerDown={stop}>
                <button class={v.on ? 'voice-mic on' : 'voice-mic'} aria-pressed={v.on} title={v.on ? `Alla nära dig hör dig. Stäng av mikrofonen (${MIC_KEY})` : `Slå på mikrofonen och prata med dem som står nära (${MIC_KEY})`} onClick={() => toggleMic()}>
                    <Icon name={v.on ? 'mic' : 'micOff'} size={16} /><span>{label}</span><kbd>{MIC_KEY}</kbd>
                </button>
                {!inCall && v.peers > 0 && <span class="voice-peers" title="Spelare du hör och som hör dig">· {v.peers} hör dig</span>}
                {inCall && <CallLine />}
                {v.message && <div class="voice-msg">{v.message}</div>}
                {VOICE_DEBUG && <VoiceDebug />}
            </div>
        );
    };
});
