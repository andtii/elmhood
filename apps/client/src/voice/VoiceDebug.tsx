// The on-screen voice report, shown with ?voice=debug (production too): the AudioContext, the
// mic, every call (connection and ICE state, the network path, RTP in and out, the voice level in
// Web Audio and its distance gain), nearby players, and the latest call events (diag.ts). Made for
// testing on a phone or tablet, where there is no console: take a screenshot or copy it.
// ?voice=relay shows it too, and makes every call go through the relay (ice.ts).
import { component, signal } from 'sigx';
import { copy } from '../copy.ts';
import { VOICE } from '../config.ts';
import { me } from '../state.ts';
import { myIdNow, remotes } from '../net/net.ts';
import { peers, speaking } from './mesh.ts';
import { micTrack, voiceHud } from './mic.ts';
import { ice, RELAY_ONLY } from './ice.ts';
import { formatCall, summarizeStats, voiceDiag, voiceLog, type StatsSummary } from './diag.ts';
import { fullSound } from './fullSound.ts';

export const VOICE_DEBUG = new URLSearchParams(location.search).get('voice') === 'debug' || RELAY_ONLY;

const EVERY = 1000;

function nearby(): string {
    const out: string[] = [];
    for (const [id, r] of remotes) {
        const s = r.samples[r.samples.length - 1];
        if (!s || r.kind !== 'player') continue;
        const d = Math.hypot(s.e.x - me.position.x, s.e.y - me.position.y, s.e.z - me.position.z);
        if (d <= VOICE.dropRadius * 2) out.push(`#${id} ${d.toFixed(0)}m`);
    }
    return out.join(', ') || 'none';
}

async function report(): Promise<string> {
    const ac = voiceDiag.ac;
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession?.type;
    const t = micTrack(), v = voiceHud;
    const lines = [
        `voice report, me #${myIdNow()}, ${navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 90)}`,
        `audio ${ac ? `${ac.state}, ${ac.sampleRate} Hz` : 'none'}${session ? `, session ${session}` : ''}${fullSound.on ? ', full sound (no echo cancellation)' : ''}`,
        `mic ${v.mic}${v.message ? ` (${v.message})` : ''}; switch ${v.on ? 'on' : 'off'}, talking ${v.talking}, loud ${v.speaking}`
            + (t ? `; track ${t.readyState}${t.enabled ? ' enabled' : ' disabled'}${t.muted ? ' MUTED' : ''}` : ''),
        `ice servers: ${ice.state}${RELAY_ONLY ? ', calls through the relay only' : ''}`,
        `calls ${peers.size} (${v.peers} connected); players within ${VOICE.dropRadius * 2} m: ${nearby()}`,
    ];
    const now = performance.now();
    for (const p of peers.values()) {
        let stats: StatsSummary | null = null;
        try { stats = summarizeStats(await p.pc.getStats() as never); } catch { /* closed meanwhile */ }
        lines.push(...formatCall({
            id: p.id, initiator: p.initiator, conn: p.pc.connectionState, ice: p.pc.iceConnectionState,
            signaling: p.pc.signalingState, ageS: (now - p.startedAt) / 1000, audio: !!p.audio,
            trackMuted: p.remoteTrack ? p.remoteTrack.muted : null, rms: p.ear?.level ?? 0,
            gain: p.audio ? p.audio.gain.gain.value : NaN, speaking: speaking.has(p.id), stats,
        }));
    }
    lines.push('events:', ...voiceLog.map((l) => `  ${l}`));
    return lines.join('\n');
}

export const VoiceDebug = component((ctx) => {
    const st = signal({ text: 'voice report: starting…', copied: '' });
    let busy = false;
    const timer = window.setInterval(() => {
        if (busy) return;
        busy = true;
        report().then((text) => { st.text = text; }, (e) => { st.text = `voice report failed: ${e}`; }).finally(() => { busy = false; });
    }, EVERY);
    ctx.onUnmounted(() => clearInterval(timer));
    const take = async () => {
        st.copied = await copy(st.text) ? 'Kopierat' : 'Gick inte';
        window.setTimeout(() => { st.copied = ''; }, 2000);
    };
    return () => (
        <div class="voice-debug" data-hud-free>
            <button onClick={take}>{st.copied || 'Kopiera rapport'}</button>
            <pre>{st.text}</pre>
        </div>
    );
});
