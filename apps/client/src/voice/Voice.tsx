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
import { mayBeInView } from '../world/asSeen.ts';
import { Ear } from './ear.ts';
import { mouths } from './mouths.ts';
import { vlog, voiceDiag } from './diag.ts';

const EAR = 1.6;        // m above the feet: listener and speakers
const LEVEL_EVERY = 0.1; // s between level meter samples
/** Farther off than this nobody sees a mouth (m); the mouth is seen so long after its sound was read, by its own softness and the picture (ms). */
const MOUTHS = 18, SHOWN = 55;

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
    const local = new Ear(ac);
    let localSrc: MediaStreamAudioSourceNode | null = null;
    micSink.onStream = (s) => {
        localSrc?.disconnect(); localSrc = null;
        if (s) { localSrc = ac.createMediaStreamSource(s); localSrc.connect(local.node); }
    };

    startMesh(listener);
    // dev builds only: lets tools/scripts/voice-check.ts drive two browsers and read the calls
    if (import.meta.env.DEV) Object.assign(window, { __voice: { peers, speaking, hud: voiceHud, me, listener, setMic, toggleMic, teleport, micTrack, talk, switchTalk, mouths } });
    const timer = window.setInterval(selectTick, VOICE.selectEvery);

    const head = new Vector3();
    let acc = 0;
    useTimedFrame('röst', (_, dt) => {
        listener.position.set(me.position.x, me.position.y + EAR, me.position.z);
        listener.quaternion.copy(three.camera!.quaternion);
        const to = talk.to, now = performance.now();
        // what is read now is heard when it has been through to the loudspeaker; a picture takes a moment too
        const late = Math.min(400, Math.max(0, (ac.outputLatency || 0) * 1000 - SHOWN));
        for (const id of mouths.of.keys()) if (!peers.has(id)) mouths.of.delete(id);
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
            // the mouths one can see (no others are listened to)
            const at = g?.position;
            if (p.ear && at && gain > 0 && g.visible && p.ear.heard(now) && Math.hypot(at.x - me.position.x, at.z - me.position.z) < MOUTHS && mayBeInView(at.x, at.y + EAR, at.z, 0.5)) mouths.of.set(p.id, p.ear.mouth(dt, now, late));
            else mouths.of.delete(p.id);
            const gp = a.gain.gain;
            if (Math.abs(gp.value - gain) > 0.002) gp.setTargetAtTime(gain, ac.currentTime, 0.05);
        }
        mouths.mine = localSrc && voiceHud.talking ? local.mouth(dt, now) : null;
        acc += dt;
        if (acc < LEVEL_EVERY) return;
        acc = 0;
        for (const p of peers.values()) {
            if (p.ear?.speaks(now)) speaking.add(p.id); else speaking.delete(p.id);
        }
        const on = !!localSrc && voiceHud.talking && local.speaks(now);
        if (voiceHud.speaking !== on) voiceHud.speaking = on;
    });

    ctx.onUnmounted(() => {
        clearInterval(timer);
        stopUnlock();
        ac.removeEventListener('statechange', onState);
        voiceDiag.ac = null;
        stopMesh();
        mouths.of.clear(); mouths.mine = null;
        shutdownMic();
        micSink.onStream = () => {};
        localSrc?.disconnect();
        listener.removeFromParent();
    });
    return () => <primitive object={listener} />;
});
