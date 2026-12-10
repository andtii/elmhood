import { describe, expect, test } from 'vitest';
import { GESTURE_EVENTS, keepAudioRunning, needsResume } from './unlock.ts';
import { formatCall, summarizeStats, vlog, voiceLog } from './diag.ts';

/** A stand-in AudioContext: resume() only works while a gesture is being handled, like Safari. */
function fakeContext(state = 'suspended') {
    const ac = {
        state, resumes: 0, primed: 0, inGesture: false,
        resume() { this.resumes++; if (this.inGesture) this.state = 'running'; return Promise.resolve(); },
        createBuffer() { return {}; },
        createBufferSource() { const self = this; return { buffer: null, connect() {}, start() { self.primed++; } }; },
        destination: {},
    };
    return ac;
}
function gesture(target: EventTarget, ac: ReturnType<typeof fakeContext>, type: string) {
    ac.inGesture = true;
    target.dispatchEvent(new Event(type));
    ac.inGesture = false;
}

describe('keepAudioRunning', () => {
    test('a finger lifting (touchend / pointerup / click) resumes a suspended context, as on iPad', () => {
        for (const t of ['touchend', 'pointerup', 'click']) {
            const ac = fakeContext(), target = new EventTarget();
            keepAudioRunning(ac as never, target);
            expect(ac.state).toBe('suspended');
            gesture(target, ac, t);
            expect(ac.state).toBe('running');
        }
    });
    test('resumes from Safari\'s interrupted state too, and primes output once', () => {
        const ac = fakeContext('interrupted'), target = new EventTarget();
        keepAudioRunning(ac as never, target);
        gesture(target, ac, 'touchend');
        expect(ac.state).toBe('running');
        ac.state = 'interrupted'; // the page went to the background and came back
        gesture(target, ac, 'click');
        expect(ac.state).toBe('running');
        expect(ac.primed).toBe(1);
    });
    test('listens in the capture phase, so controls that stop propagation still count', () => {
        const ac = fakeContext();
        const seen: { type: string; capture: boolean }[] = [];
        const target = { addEventListener: (type: string, _f: unknown, o: { capture: boolean }) => seen.push({ type, capture: o.capture }), removeEventListener() {} };
        keepAudioRunning(ac as never, target as never);
        expect(seen.map((s) => s.type).sort()).toEqual([...GESTURE_EVENTS].sort());
        expect(seen.every((s) => s.capture)).toBe(true);
        expect(GESTURE_EVENTS).toContain('touchend');
    });
    test('does nothing once running, and stops listening when asked', () => {
        const ac = fakeContext('running'), target = new EventTarget();
        const stop = keepAudioRunning(ac as never, target);
        gesture(target, ac, 'click');
        expect(ac.resumes).toBe(0);
        ac.state = 'suspended';
        stop();
        gesture(target, ac, 'click');
        expect(ac.state).toBe('suspended');
    });
    test('needsResume', () => {
        expect(['suspended', 'interrupted'].map(needsResume)).toEqual([true, true]);
        expect(['running', 'closed'].map(needsResume)).toEqual([false, false]);
    });
});

const report = (entries: Record<string, unknown>[]) => {
    const m = new Map(entries.map((e) => [e.id as string, e]));
    return { forEach: (cb: (s: never) => void) => m.forEach((v) => cb(v as never)), get: (id: string) => m.get(id) };
};

describe('summarizeStats', () => {
    test('Chrome: the transport names the selected pair', () => {
        const s = summarizeStats(report([
            { id: 'T', type: 'transport', selectedCandidatePairId: 'P2' },
            { id: 'P1', type: 'candidate-pair', state: 'succeeded', nominated: true, localCandidateId: 'L1', remoteCandidateId: 'R1' },
            { id: 'P2', type: 'candidate-pair', state: 'succeeded', nominated: true, localCandidateId: 'L2', remoteCandidateId: 'R2', currentRoundTripTime: 0.042 },
            { id: 'L1', type: 'local-candidate', candidateType: 'host', protocol: 'udp' },
            { id: 'R1', type: 'remote-candidate', candidateType: 'host' },
            { id: 'L2', type: 'local-candidate', candidateType: 'srflx', protocol: 'udp' },
            { id: 'R2', type: 'remote-candidate', candidateType: 'prflx' },
            { id: 'I', type: 'inbound-rtp', kind: 'audio', bytesReceived: 5000, packetsReceived: 50, packetsLost: 2, audioLevel: 0.12 },
            { id: 'O', type: 'outbound-rtp', kind: 'audio', bytesSent: 7000 },
        ]));
        expect(s).toEqual({ path: 'srflx/prflx udp', via: 'direct', rttMs: 42, bytesIn: 5000, bytesOut: 7000, packetsIn: 50, packetsLost: 2, levelIn: 0.12 });
    });
    test('Safari: no transport selection, the nominated succeeded pair is used', () => {
        const s = summarizeStats(report([
            { id: 'P0', type: 'candidate-pair', state: 'in-progress', localCandidateId: 'L0', remoteCandidateId: 'R0' },
            { id: 'P1', type: 'candidate-pair', state: 'succeeded', nominated: true, localCandidateId: 'L1', remoteCandidateId: 'R1' },
            { id: 'L1', type: 'local-candidate', candidateType: 'host', protocol: 'udp' },
            { id: 'R1', type: 'remote-candidate', candidateType: 'srflx' },
        ]));
        expect(s.path).toBe('host/srflx udp');
        expect(s.bytesIn).toBe(0);
        expect(Number.isNaN(s.levelIn)).toBe(true);
    });
    test('a relay at either end means the call goes through the relay', () => {
        const via = (local: string, remote: string) => summarizeStats(report([
            { id: 'T', type: 'transport', selectedCandidatePairId: 'P' },
            { id: 'P', type: 'candidate-pair', state: 'succeeded', localCandidateId: 'L', remoteCandidateId: 'R' },
            { id: 'L', type: 'local-candidate', candidateType: local, protocol: 'udp', ...(local === 'relay' ? { relayProtocol: 'tls' } : {}) },
            { id: 'R', type: 'remote-candidate', candidateType: remote },
        ]));
        expect([via('relay', 'srflx').via, via('host', 'relay').via, via('relay', 'relay').via, via('srflx', 'srflx').via]).toEqual(['relay', 'relay', 'relay', 'direct']);
        const lines = formatCall({ id: 1, initiator: true, conn: 'connected', ice: 'connected', signaling: 'stable', ageS: 1, audio: true, trackMuted: false, rms: 0, gain: 1, speaking: false, stats: via('relay', 'srflx') });
        expect(lines[1]).toBe('  path VIA RELAY (relay/srflx tls)');
    });
    test('no pair yet', () => {
        expect(summarizeStats(report([])).path).toBe('');
    });
});

describe('voice report', () => {
    test('a call that never got a track says so', () => {
        const lines = formatCall({ id: 3, initiator: false, conn: 'connecting', ice: 'checking', signaling: 'stable', ageS: 4.2, audio: false, trackMuted: null, rms: 0, gain: NaN, speaking: false, stats: null });
        expect(lines[0]).toBe('#3 answering 4s: conn connecting, ice checking, sig stable');
        expect(lines[1]).toBe('  path none yet');
        expect(lines[3]).toBe('  web audio not wired (no track yet)');
    });
    test('a connected call shows the path, bytes and level', () => {
        const lines = formatCall({ id: 9, initiator: true, conn: 'connected', ice: 'connected', signaling: 'stable', ageS: 12, audio: true, trackMuted: false, rms: 0.0812, gain: 1, speaking: true,
            stats: { path: 'host/host udp', via: 'direct', rttMs: 3, bytesIn: 20480, bytesOut: 512, packetsIn: 200, packetsLost: 0, levelIn: 0.2 } });
        expect(lines.join('\n')).toBe([
            '#9 calling 12s: conn connected, ice connected, sig stable',
            '  path direct (host/host udp), rtt 3 ms',
            '  in 20.0k 200 pkts, lost 0, webrtc level 0.200; out 512B',
            '  web audio rms 0.081 x gain 1.00, SPEAKING',
        ].join('\n'));
    });
    test('the event log keeps the latest entries', () => {
        voiceLog.length = 0;
        const t = new Date(2026, 11, 9, 12, 3, 4);
        for (let i = 0; i < 20; i++) vlog(`e${i}`, t);
        expect(voiceLog.length).toBe(14);
        expect(voiceLog[0]).toBe('12:03:04 e6');
        expect(voiceLog[13]).toBe('12:03:04 e19');
    });
});
