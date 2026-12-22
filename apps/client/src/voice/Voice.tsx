// Voice chat in the scene: the audio listener (at the local player's head, facing where the
// camera looks), each remote voice placed at the speaker's head, loudness by distance (gain.ts),
// and the speaking indicators. Calls themselves are managed by mesh.ts.
//
// The listener sits at the player, not at the camera: in third person the camera is 4.5 m behind,
// which would make someone talking right in front of you sound 5+ m away.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import { AudioListener, Vector3 } from 'three';
import { VOICE } from '../config.ts';
import { me, teleport } from '../state.ts';
import { avatarGroups } from '../net/RemotePlayers.tsx';
import { voiceGain } from './gain.ts';
import { peers, selectTick, speaking, startMesh, stopMesh } from './mesh.ts';
import { CALL_GAIN } from '@elmhood/protocol';
import { group, switchTalk, talk } from './talk.ts';
import { silencedId } from '../safety/store.ts';
import { micSink, micTrack, setMic, shutdownMic, toggleMic, voiceHud, voiceUnsupported } from './mic.ts';
import { keepAudioRunning } from './unlock.ts';
import { vlog, voiceDiag } from './diag.ts';

const EAR = 1.6;        // m above the feet: listener and speakers
const LEVEL_EVERY = 0.1; // s between level meter samples

export const Voice = component((ctx) => {
    const three = useThree();
    const why = typeof RTCPeerConnection === 'undefined' ? voiceUnsupported() : '';
    if (why) { voiceHud.message = why; return () => null; }

    const listener = new AudioListener();
    listener.name = 'voice-listener';
    const ac = listener.context;
    // autoplay rules: the context may start suspended (and iOS interrupts it); gestures resume it
    const stopUnlock = keepAudioRunning(ac);
    const onState = () => vlog(`audio ${ac.state}`);
    ac.addEventListener('statechange', onState);
    voiceDiag.ac = ac;
    vlog(`audio ${ac.state}`);

    // our own level meter, for the speaking indicator and the HUD
    const local = ac.createAnalyser();
    local.fftSize = 2048;
    const buf = new Float32Array(local.fftSize);
    let localSrc: MediaStreamAudioSourceNode | null = null, localLoudAt = -1e9;
    micSink.onStream = (s) => {
        localSrc?.disconnect(); localSrc = null;
        if (s) { localSrc = ac.createMediaStreamSource(s); localSrc.connect(local); }
    };

    startMesh(listener);
    // dev builds only: lets tools/scripts/voice-check.ts drive two browsers and read the calls
    if (import.meta.env.DEV) Object.assign(window, { __voice: { peers, speaking, hud: voiceHud, me, listener, setMic, toggleMic, teleport, micTrack, talk, switchTalk } });
    const timer = window.setInterval(selectTick, VOICE.selectEvery);

    const head = new Vector3();
    let acc = 0;
    useTimedFrame('röst', (_, dt) => {
        listener.position.set(me.position.x, me.position.y + EAR, me.position.z);
        listener.quaternion.copy(three.camera!.quaternion);
        const to = talk.to;
        for (const p of peers.values()) {
            const a = p.audio;
            if (!a) continue;
            const g = avatarGroups.get(p.id);
            // a call: from where they stand if near, else just ahead; a game: always just ahead, so nobody hears
            // where in the kurragömma somebody hides
            const ahead = to === 'game' || (to === 'call' && !g);
            if (ahead) {
                if (a.parent !== three.scene) three.scene?.add(a);
                a.position.set(0, 0, -1).applyQuaternion(listener.quaternion).add(listener.position);
            } else if (g && a.parent !== g) { g.add(a); a.position.set(0, EAR, 0); }
            let gain = 0;
            if (to !== 'near') gain = group.has(p.id) ? CALL_GAIN : 0; // as loud wherever they are
            else if (g && a.parent === g) {
                head.copy(g.position); head.y += EAR;
                gain = voiceGain(head.distanceTo(listener.position), VOICE);
            }
            if (silencedId(p.id)) gain = 0; // muted or blocked (safety/): not played
            const gp = a.gain.gain;
            if (Math.abs(gp.value - gain) > 0.002) gp.setTargetAtTime(gain, ac.currentTime, 0.05);
        }
        acc += dt;
        if (acc < LEVEL_EVERY) return;
        acc = 0;
        const now = performance.now();
        for (const p of peers.values()) {
            if (p.sampleLevel(now)) speaking.add(p.id); else speaking.delete(p.id);
        }
        let on = false;
        if (localSrc && voiceHud.talking) {
            local.getFloatTimeDomainData(buf);
            let s = 0;
            for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
            if (Math.sqrt(s / buf.length) > VOICE.speakLevel) localLoudAt = now;
            on = now - localLoudAt < VOICE.speakHold;
        }
        if (voiceHud.speaking !== on) voiceHud.speaking = on;
    });

    ctx.onUnmounted(() => {
        clearInterval(timer);
        stopUnlock();
        ac.removeEventListener('statechange', onState);
        voiceDiag.ac = null;
        stopMesh();
        shutdownMic();
        micSink.onStream = () => {};
        localSrc?.disconnect();
        listener.removeFromParent();
    });
    return () => <primitive object={listener} />;
});
