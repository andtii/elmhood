// The wind in your ears while flying from Vattentornet: noise through a band-pass, louder and
// brighter the faster you go. On the town's sound bus (ambience/bus.ts), so the menu's volume and
// the ducking hold for it; its nodes exist only while you fly.
import { ambienceBus } from '../ambience/bus.ts';

let nodes: { src: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } | null = null;
let level = 0;

function start() {
    const { ac, master } = ambienceBus();
    const n = ac.sampleRate * 2, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    // pink-ish noise: white noise lightly smoothed
    let last = 0;
    for (let i = 0; i < n; i++) { last = last * 0.7 + (Math.random() * 2 - 1) * 0.3; d[i] = last; }
    const src = ac.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass'; filter.Q.value = 0.6; filter.frequency.value = 400;
    const gain = ac.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    nodes = { src, filter, gain };
}

/** Speed through the air (m/s); 0 when not flying. A few times a second. */
export function windFor(speed: number) {
    const want = Math.min(1, speed / 40);
    if (want < 0.01 && !nodes) return;
    if (!nodes) start();
    const { ac } = ambienceBus(), t = ac.currentTime, n = nodes!;
    level = want;
    // at most about the loudest layer of the town's sounds (AGENTS.md section 26): talk stays easy
    n.gain.gain.setTargetAtTime(0.05 * level * level + 0.012 * level, t, 0.25);
    n.filter.frequency.setTargetAtTime(250 + 1400 * level, t, 0.25);
    if (want < 0.01) {
        const old = n;
        nodes = null;
        old.gain.gain.setTargetAtTime(0, t, 0.2);
        setTimeout(() => { old.src.stop(); old.src.disconnect(); old.gain.disconnect(); }, 1500);
    }
}
