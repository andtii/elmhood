// Voice chat controls: push-to-talk (hold Q; on touch screens the Talk button in TouchControls),
// open mic, mute, the state of the mic, and why voice doesn't work when it doesn't.
import { component } from 'sigx';
import { VOICE } from '../config.ts';
import { TOUCH } from '../device.ts';
import { setHeld, toggleMute, toggleOpenMic, voiceHud } from './mic.ts';
import { VOICE_DEBUG, VoiceDebug } from './VoiceDebug.tsx';
import './voice.css';

const KEY = VOICE.talkKey.replace(/^Key/, '');

function typing(e: Event) {
    const el = e.target as HTMLElement | null;
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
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
        const state = v.muted ? 'Muted'
            : v.mic === 'asking' ? 'Allow the microphone…'
                : v.talking ? (v.openMic ? 'Open mic: on air' : 'Talking…')
                    : TOUCH ? 'Hold Talk to speak' : `Hold ${KEY} to talk`;
        return (
            <div class={`voice${TOUCH ? ' touch' : ''}`} onPointerDown={stop}>
                <div class="voice-row">
                    <span class={v.talking ? (v.speaking ? 'mic live loud' : 'mic live') : v.muted ? 'mic muted' : 'mic'} title="Microphone">🎙</span>
                    <span class="voice-state">{state}</span>
                    <button class={v.openMic ? 'vbtn on' : 'vbtn'} title="Send all the time, without holding the key" onClick={() => toggleOpenMic()}>Open mic</button>
                    <button class={v.muted ? 'vbtn on' : 'vbtn'} title="Never send (overrides open mic and push-to-talk)" onClick={() => toggleMute()}>{v.muted ? 'Unmute' : 'Mute'}</button>
                    {v.peers > 0 && <span class="voice-peers" title="Players you can hear and who can hear you">🔊 {v.peers}</span>}
                </div>
                {v.message && <div class="voice-msg">{v.message}</div>}
                {VOICE_DEBUG && <VoiceDebug />}
            </div>
        );
    };
});
