// One voice call with one other player: an RTCPeerConnection carrying one audio track each way,
// and the remote voice played through a THREE.PositionalAudio (HRTF panner) at their head.
//
// The player with the lower id always makes the offer (mesh.ts), so there is no offer glare.
// The audio transceiver exists from the start; the mic track is attached with replaceTrack (no
// renegotiation) when the mic opens and detached when it closes (mic.ts).
import { PositionalAudio, type AudioListener } from 'three';
import type { VoiceSignal } from '@elmhood/protocol';
import { VOICE } from '../config.ts';
import { vlog } from './diag.ts';
import { ice, RELAY_ONLY } from './ice.ts';

const LEVEL_SIZE = 2048; // samples per level reading: ~43 ms at 48 kHz, so short syllables are caught at 10 Hz

export class Peer {
    readonly pc: RTCPeerConnection;
    /** When the call was opened (performance.now()), for the call timeout in mesh.ts. */
    readonly startedAt = performance.now();
    /** Whether the call has connected at least once. */
    up = false;
    /** The positional sound, once the remote track arrives (mesh/Voice attach it to the avatar). */
    audio: PositionalAudio | null = null;
    /** Smoothed loudness of the remote voice (RMS, before distance), and when it was last loud. */
    level = 0;
    loudAt = -1e9;
    closed = false;
    /** The received audio track (for the voice report). */
    remoteTrack: MediaStreamTrack | null = null;
    private sender: RTCRtpSender | null = null;
    private el: HTMLAudioElement | null = null;
    private analyser: AnalyserNode | null = null;
    private buf: Float32Array<ArrayBuffer> | null = null;
    private remoteSet = false;
    private pendingIce: RTCIceCandidateInit[] = [];

    constructor(
        readonly id: number,
        readonly initiator: boolean,
        private listener: AudioListener,
        private send: (s: VoiceSignal) => void,
        private track: MediaStreamTrack | null,
        private onState: (p: Peer, s: 'up' | 'failed') => void,
    ) {
        this.pc = new RTCPeerConnection({ iceServers: ice.servers, iceTransportPolicy: RELAY_ONLY ? 'relay' : 'all' });
        this.pc.onicecandidate = (e) => {
            const c = e.candidate;
            if (c) this.send({ k: 'ice', c: { candidate: c.candidate, sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex } });
        };
        this.pc.ontrack = (e) => this.onTrack(e);
        this.pc.oniceconnectionstatechange = () => vlog(`#${id} ice ${this.pc.iceConnectionState}`);
        this.pc.onconnectionstatechange = () => {
            const s = this.pc.connectionState;
            vlog(`#${id} ${s}`);
            if (s === 'connected') { this.up = true; this.onState(this, 'up'); }
            else if (s === 'failed' || (s === 'closed' && !this.closed)) this.onState(this, 'failed');
        };
    }

    /** Caller side: add the audio transceiver and send the offer. */
    async call() {
        const tx = this.pc.addTransceiver('audio', { direction: 'sendrecv' });
        this.sender = tx.sender;
        if (this.track) await this.sender.replaceTrack(this.track);
        const offer = await this.pc.createOffer();
        if (this.closed) return;
        await this.pc.setLocalDescription(offer);
        this.send({ k: 'offer', sdp: this.pc.localDescription!.sdp });
    }

    async onSignal(s: VoiceSignal) {
        if (this.closed) return;
        try {
            switch (s.k) {
                case 'offer': {
                    await this.pc.setRemoteDescription({ type: 'offer', sdp: s.sdp });
                    await this.remoteReady();
                    // answerer: the offer's transceiver is ours too; send on it
                    const tx = this.pc.getTransceivers().find((t) => t.receiver.track?.kind === 'audio');
                    if (tx) {
                        tx.direction = 'sendrecv';
                        this.sender = tx.sender;
                        if (this.track) await this.sender.replaceTrack(this.track);
                    }
                    const answer = await this.pc.createAnswer();
                    if (this.closed) return;
                    await this.pc.setLocalDescription(answer);
                    this.send({ k: 'answer', sdp: this.pc.localDescription!.sdp });
                    break;
                }
                case 'answer':
                    if (this.pc.signalingState !== 'have-local-offer') return;
                    await this.pc.setRemoteDescription({ type: 'answer', sdp: s.sdp });
                    await this.remoteReady();
                    break;
                case 'ice':
                    if (!this.remoteSet) this.pendingIce.push(s.c);
                    else await this.pc.addIceCandidate(s.c);
                    break;
                case 'bye':
                    break; // the mesh closes us
            }
        } catch (e) {
            console.warn(`voice: call with #${this.id}:`, e);
            vlog(`#${this.id} ${s.k} failed: ${(e as Error)?.name ?? e}`);
            this.onState(this, 'failed');
        }
    }

    private async remoteReady() {
        this.remoteSet = true;
        const q = this.pendingIce; this.pendingIce = [];
        for (const c of q) await this.pc.addIceCandidate(c).catch(() => {});
    }

    /** The open mic track to attach (enabled only while talking), or null when the mic is closed. */
    setTrack(t: MediaStreamTrack | null) {
        this.track = t;
        this.sender?.replaceTrack(t).catch(() => {});
    }

    private onTrack(e: RTCTrackEvent) {
        if (this.audio || this.closed) return;
        vlog(`#${this.id} track in${e.track.muted ? ' (muted)' : ''}`);
        this.remoteTrack = e.track;
        const stream = e.streams[0] ?? new MediaStream([e.track]);
        // Chrome feeds a remote WebRTC stream into Web Audio only while a media element also
        // plays it; the element is muted, the sound comes out of the panner
        const el = new Audio();
        el.muted = true;
        el.srcObject = stream;
        el.play().catch(() => {});
        this.el = el;
        const audio = new PositionalAudio(this.listener);
        audio.setMediaStreamSource(stream);
        const p = audio.panner;
        p.panningModel = 'HRTF';
        p.distanceModel = 'inverse';
        p.refDistance = 1;
        p.rolloffFactor = 0; // loudness comes from gain.ts, the panner only places the sound
        audio.gain.gain.value = 0;
        const ctx = this.listener.context;
        this.analyser = ctx.createAnalyser();
        this.analyser.fftSize = LEVEL_SIZE;
        this.buf = new Float32Array(LEVEL_SIZE);
        (audio.source as AudioNode).connect(this.analyser);
        this.audio = audio;
    }

    /** Measures the remote voice level (call ~10 times a second); true while they speak. */
    sampleLevel(now: number): boolean {
        if (!this.analyser || !this.buf) return false;
        this.analyser.getFloatTimeDomainData(this.buf);
        let s = 0;
        for (let i = 0; i < LEVEL_SIZE; i++) s += this.buf[i] * this.buf[i];
        const rms = Math.sqrt(s / LEVEL_SIZE);
        this.level += (rms - this.level) * 0.5;
        if (rms > VOICE.speakLevel) this.loudAt = now;
        return now - this.loudAt < VOICE.speakHold;
    }

    close() {
        if (this.closed) return;
        this.closed = true;
        this.pc.onicecandidate = null; this.pc.ontrack = null; this.pc.onconnectionstatechange = null; this.pc.oniceconnectionstatechange = null;
        this.remoteTrack = null;
        this.pc.close();
        if (this.audio) {
            this.audio.removeFromParent();
            this.audio.disconnect();
            this.audio.gain.disconnect(); // three connects it to the listener for good
            this.audio = null;
        }
        this.analyser?.disconnect(); this.analyser = null;
        if (this.el) { this.el.pause(); this.el.srcObject = null; this.el = null; }
    }
}
