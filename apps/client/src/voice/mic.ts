// The microphone: one switch, on or off (U, the voice chip, the mic button on a touch screen, the
// menu). It starts off on every page load; turning it on opens the mic the first time (the browser
// asks for permission). While the mic is open its track stays attached to every call, but it is
// enabled only while the switch is on: a disabled track sends silence, so no mic audio leaves, and
// turning it on again is heard at once (swapping the track in with replaceTrack took about a second
// to reach the other side). After MIC_IDLE ms off the mic is closed entirely: the track is detached
// from the calls and the browser's recording indicator goes off. On a phone that is at once: a phone
// puts a page that records in a call, with the call's thinner sound (audioSession.ts).
// A mic the system takes while the switch is on is opened anew, or the switch goes off (micWatch.ts).
import { signal } from 'sigx';
import { stopGuest } from '../account/members.ts';
import { afterRecording, beforeRecording, micIdle } from './audioSession.ts';
import { MicWatch } from './micWatch.ts';
import { fullSound, micAudio, setFullSound } from './fullSound.ts';

/** Voice HUD state (VoicePanel.tsx, TouchControls). */
export const voiceHud = signal({
    mic: 'off' as 'off' | 'asking' | 'on' | 'error',
    /** Why voice (or the mic) doesn't work, shown in the panel; '' when fine. */
    message: '',
    /** The switch: the player wants to be heard. */
    on: false,
    talking: false,  // the mic track is enabled: others hear us
    speaking: false, // ...and the level meter hears a voice
    peers: 0,        // calls connected
});

const MIC_IDLE = micIdle(navigator.userAgent, navigator.maxTouchPoints ?? 0);

let stream: MediaStream | null = null;
let track: MediaStreamTrack | null = null;
let asking: Promise<MediaStreamTrack | null> | null = null;
let idleTimer: number | undefined;
/** Set by the mesh and Voice.tsx: the track to attach to every call (null: none), and the stream for the level meter. */
export const micSink = { onTrack: (_t: MediaStreamTrack | null) => {}, onStream: (_s: MediaStream | null) => {} };

/** Why voice can't work in this page at all, or ''. */
export function voiceUnsupported(): string {
    if (typeof RTCPeerConnection === 'undefined') return 'Röstchatten behöver en webbläsare med WebRTC.';
    if (!window.isSecureContext) return 'Röstchatten behöver en säker sida: öppna https://-adressen (eller localhost).';
    if (!navigator.mediaDevices?.getUserMedia) return 'Den här webbläsaren kan inte använda en mikrofon.';
    return '';
}

async function openMic(): Promise<MediaStreamTrack | null> {
    if (track && track.readyState === 'live') return track;
    const why = voiceUnsupported();
    if (why) { voiceHud.mic = 'error'; voiceHud.message = why; return null; }
    voiceHud.mic = 'asking';
    beforeRecording();
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            audio: micAudio(fullSound.on),
            video: false,
        });
        track = stream.getAudioTracks()[0] ?? null;
        if (!track) throw new DOMException('no audio track', 'NotFoundError');
        track.enabled = false;
        watch.watch(track); // unplugged, revoked in the browser, or taken by a call or another app
        voiceHud.mic = 'on'; voiceHud.message = '';
        micSink.onTrack(track);
        micSink.onStream(stream);
        return track;
    } catch (e) {
        const name = (e as DOMException).name;
        voiceHud.mic = 'error';
        voiceHud.message = name === 'NotAllowedError' || name === 'SecurityError'
            ? 'Mikrofonen är blockerad: tillåt den för sidan i webbläsaren (ikonen i adressfältet) och försök igen.'
            : name === 'NotFoundError' || name === 'OverconstrainedError'
                ? 'Ingen mikrofon hittades.'
                : name === 'NotReadableError' ? 'Mikrofonen används av ett annat program.' : `Mikrofonfel: ${name}`;
        stream = null; track = null;
        afterRecording();
        return null;
    }
}

function closeMic() {
    watch.leave();
    for (const t of stream?.getTracks() ?? []) t.stop();
    const had = !!track;
    stream = null; track = null;
    if (had) { micSink.onTrack(null); micSink.onStream(null); afterRecording(); }
    if (voiceHud.mic === 'on') voiceHud.mic = 'off';
    voiceHud.talking = false; voiceHud.speaking = false;
}

const wantTalk = () => voiceHud.on;

/** The system took the mic (micWatch.ts): open it anew if it is wanted, else just close it. */
const watch = new MicWatch(() => document.hidden, () => { closeMic(); if (wantTalk()) void updateTalk(); }, () => {
    closeMic();
    if (!wantTalk()) return;
    voiceHud.on = false; voiceHud.mic = 'error';
    voiceHud.message = 'Mikrofonen tystnade: den används kanske av ett samtal, en annan app eller hörlurarna. Slå på den igen.';
});
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => watch.shown());

/** Re-evaluate whether others hear us (after the switch changed). */
export async function updateTalk() {
    clearTimeout(idleTimer);
    if (wantTalk()) {
        const t = track ?? await (asking ??= openMic().finally(() => { asking = null; }));
        // no mic (refused, none, in use): the switch goes back off, the message says why
        if (!t) { voiceHud.on = false; return; }
        // the switch may have been turned off while the permission prompt was up
        if (!wantTalk()) { updateTalk(); return; }
        t.enabled = true;
        voiceHud.talking = true;
    } else {
        if (track) track.enabled = false;
        voiceHud.talking = false; voiceHud.speaking = false;
        if (track) { if (MIC_IDLE) idleTimer = window.setTimeout(closeMic, MIC_IDLE); else closeMic(); }
    }
}

/** The open mic's track, attached to new calls (null while the mic is closed). */
export const micTrack = () => track;

/** The mic on (heard by those near, and in a call) or off. */
export function setMic(on: boolean) {
    // voice is for members where accounts can be made: a guest is shown how to become one
    if (on && stopGuest('voice')) return;
    if (voiceHud.on !== on) { voiceHud.on = on; if (on) watch.fresh(); updateTalk(); }
}
export function toggleMic() { setMic(!voiceHud.on); }

/** Full sound with the mic on or off (fullSound.ts): an open mic is closed, and opened again with it if the switch is on. */
export function chooseFullSound(on: boolean) {
    setFullSound(on, () => {
        if (!track) return;
        clearTimeout(idleTimer);
        closeMic();
        if (voiceHud.on) void updateTalk();
    });
}

/** Stop everything (leaving the page / unmounting). */
export function shutdownMic() { clearTimeout(idleTimer); closeMic(); }
