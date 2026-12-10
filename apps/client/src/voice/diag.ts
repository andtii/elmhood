// Voice diagnostics: a short log of call events, and the pure helpers behind the on-screen voice
// report (VoiceDebug.tsx, shown with ?voice=debug in any build). It is there to turn "no sound
// on the iPad" into evidence: whether the call connects, over which path, whether RTP arrives,
// whether the AudioContext runs, and what level the voice has once it is in Web Audio.

const LOG_MAX = 14;

/** The voice AudioContext while voice runs (Voice.tsx sets it), for the report. */
export const voiceDiag = { ac: null as AudioContext | null };

/** The latest call events, oldest first ("12:03:04 #7 offer in"). */
export const voiceLog: string[] = [];

/** Add an event to the log (cheap: call events are rare). */
export function vlog(msg: string, now: Date = new Date()) {
    const t = now.toTimeString().slice(0, 8);
    voiceLog.push(`${t} ${msg}`);
    if (voiceLog.length > LOG_MAX) voiceLog.splice(0, voiceLog.length - LOG_MAX);
}

/** What getStats says about one call's audio and its network path. */
export type StatsSummary = {
    /** Selected candidate pair, local/remote candidate type and protocol ("host/srflx udp"; to the relay: "relay/srflx tls"), '' if none yet. */
    path: string;
    /** How the sound goes between the two: '' while there is no path yet. */
    via: '' | 'direct' | 'relay';
    /** Round trip time over the selected pair, ms (NaN if unknown). */
    rttMs: number;
    bytesIn: number;
    bytesOut: number;
    packetsIn: number;
    packetsLost: number;
    /** Audio level of the received track as WebRTC measures it (0..1, NaN if the browser doesn't say). */
    levelIn: number;
};

type Stat = Record<string, unknown> & { type: string; id: string };
type StatsLike = { forEach(cb: (s: Stat) => void): void; get(id: string): unknown };

const num = (v: unknown) => (typeof v === 'number' ? v : NaN);

/** Reduces an RTCStatsReport to what the voice report shows. */
export function summarizeStats(report: StatsLike): StatsSummary {
    const out: StatsSummary = { path: '', via: '', rttMs: NaN, bytesIn: 0, bytesOut: 0, packetsIn: 0, packetsLost: 0, levelIn: NaN };
    let selected: Stat | undefined, fallback: Stat | undefined;
    report.forEach((s) => {
        if (s.type === 'inbound-rtp' && s.kind === 'audio') {
            out.bytesIn += num(s.bytesReceived) || 0;
            out.packetsIn += num(s.packetsReceived) || 0;
            out.packetsLost += num(s.packetsLost) || 0;
            if (Number.isFinite(num(s.audioLevel))) out.levelIn = num(s.audioLevel);
        } else if (s.type === 'outbound-rtp' && s.kind === 'audio') {
            out.bytesOut += num(s.bytesSent) || 0;
        } else if (s.type === 'transport' && typeof s.selectedCandidatePairId === 'string') {
            selected = report.get(s.selectedCandidatePairId) as Stat | undefined; // Chrome, Firefox
        } else if (s.type === 'candidate-pair' && s.state === 'succeeded' && (s.nominated || s.selected)) {
            fallback ??= s; // Safari reports no transport selection
        } else if (s.type === 'track' && s.kind === 'audio' && s.remoteSource && Number.isFinite(num(s.audioLevel))) {
            out.levelIn = num(s.audioLevel); // older Safari keeps the level here
        }
    });
    const pair = selected ?? fallback;
    if (pair) {
        const l = report.get(String(pair.localCandidateId)) as Stat | undefined;
        const r = report.get(String(pair.remoteCandidateId)) as Stat | undefined;
        out.path = `${l?.candidateType ?? '?'}/${r?.candidateType ?? '?'} ${l?.relayProtocol ?? l?.protocol ?? ''}`.trim();
        out.via = l?.candidateType === 'relay' || r?.candidateType === 'relay' ? 'relay' : 'direct';
        out.rttMs = num(pair.currentRoundTripTime) * 1000;
    }
    return out;
}

/** One call as the report shows it. */
export type CallDiag = {
    id: number;
    initiator: boolean;
    conn: string;
    ice: string;
    signaling: string;
    ageS: number;
    /** The remote voice is wired into Web Audio (ontrack happened). */
    audio: boolean;
    /** The received track is muted (no media flowing, as the browser sees it). */
    trackMuted: boolean | null;
    /** RMS level of the remote voice in Web Audio, and the distance gain applied to it. */
    rms: number;
    gain: number;
    speaking: boolean;
    stats: StatsSummary | null;
};

const f2 = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : '-');
const f3 = (v: number) => (Number.isFinite(v) ? v.toFixed(3) : '-');
const kb = (b: number) => (b < 1024 ? `${b}B` : `${(b / 1024).toFixed(1)}k`);

/** The report's lines for one call. */
export function formatCall(c: CallDiag): string[] {
    const s = c.stats;
    const lines = [
        `#${c.id} ${c.initiator ? 'calling' : 'answering'} ${c.ageS.toFixed(0)}s: conn ${c.conn}, ice ${c.ice}, sig ${c.signaling}`,
        `  path ${s?.via ? `${s.via === 'relay' ? 'VIA RELAY' : 'direct'} (${s.path})` : 'none yet'}${s && Number.isFinite(s.rttMs) ? `, rtt ${s.rttMs.toFixed(0)} ms` : ''}`,
        `  in ${s ? `${kb(s.bytesIn)} ${s.packetsIn} pkts, lost ${s.packetsLost}, webrtc level ${f3(s.levelIn)}` : '-'}; out ${s ? kb(s.bytesOut) : '-'}`,
        `  web audio ${c.audio ? `rms ${f3(c.rms)} x gain ${f2(c.gain)}${c.speaking ? ', SPEAKING' : ''}` : 'not wired (no track yet)'}${c.trackMuted ? ', track muted' : ''}`,
    ];
    return lines;
}
