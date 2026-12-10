// The door signal: three soft beeps before the doors close, made with WebAudio (no sound files).
// Quieter with distance; silent beyond `RANGE` metres or before the page has had a click.
import { ambienceBus } from '../ambience/bus.ts';

const RANGE = 90;

export function doorSignal(distance: number) {
    if (distance > RANGE) return;
    try {
        const { ac, outdoors } = ambienceBus();
        if (ac.state !== 'running') return;
        const t0 = ac.currentTime + 0.02;
        const gain = 0.12 * (1 - distance / RANGE) ** 2;
        for (let i = 0; i < 3; i++) {
            const o = ac.createOscillator(), g = ac.createGain();
            o.type = 'sine';
            o.frequency.value = i === 2 ? 880 : 1175;
            const t = t0 + i * 0.32;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(gain, t + 0.02);
            g.gain.setValueAtTime(gain, t + 0.2);
            g.gain.linearRampToValueAtTime(0, t + 0.26);
            o.connect(g).connect(outdoors);
            o.start(t); o.stop(t + 0.3);
        }
    } catch { /* no audio: fine */ }
}
