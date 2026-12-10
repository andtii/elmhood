// A faint engine rumble while a plane is overhead, made with WebAudio (no sound files), part of
// the town's sounds (ambience/bus.ts: their volume, muffled indoors): looped
// brown noise through a low-pass filter. One voice for all planes; its level and brightness
// follow the loudest plane (geo.ts `loudness`).
import { ambienceBus } from '../ambience/bus.ts';

const MAX_GAIN = 0.12;
let ac: AudioContext | null = null, gain: GainNode | null = null, lp: BiquadFilterNode | null = null;
let src: AudioBufferSourceNode | null = null;

function start() {
    const bus = ambienceBus();
    ac = bus.ac;
    const len = ac.sampleRate * 4, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    src = ac.createBufferSource();
    src.buffer = buf; src.loop = true;
    lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 200; lp.Q.value = 0.7;
    gain = ac.createGain(); gain.gain.value = 0;
    src.connect(lp).connect(gain).connect(bus.outdoors);
    src.start();
}

/** Set the rumble: `level` 0..1 (0 = silent). Smoothed over a second or two. */
export function setRumble(level: number) {
    if (level <= 0.002 && !ac) return;          // nothing yet and nothing to play
    try {
        if (!ac) start();
        const t = ac!.currentTime;
        gain!.gain.setTargetAtTime(MAX_GAIN * level, t, 1.2);
        lp!.frequency.setTargetAtTime(160 + 700 * level, t, 1.2);
    } catch { /* no audio: fine */ }
}

export function closeRumble() {
    try { src?.stop(); } catch { /* not started */ }
    gain?.disconnect();
    ac = null; gain = null; lp = null; src = null;
}
