import { ambienceBus } from './bus.ts';
import { whiteNoise } from './synth.ts';

/** The rumble of a rolling ball: one looping noise, its loudness and pitch set every frame. */
export class Rumble {
    private src: AudioBufferSourceNode | null = null;
    private f: BiquadFilterNode | null = null;
    private g: GainNode | null = null;
    set(level: number, speed: number) {
        const { ac, master } = ambienceBus();
        if (ac.state !== 'running') return;
        if (!this.src) {
            if (level < 0.003) return;
            this.src = ac.createBufferSource(); this.src.buffer = whiteNoise(ac); this.src.loop = true;
            this.f = ac.createBiquadFilter(); this.f.type = 'lowpass'; this.f.Q.value = 3;
            this.g = ac.createGain(); this.g.gain.value = 0;
            this.src.connect(this.f).connect(this.g).connect(master);
            this.src.start();
        }
        const t = ac.currentTime;
        this.f!.frequency.setTargetAtTime(90 + speed * 28, t, 0.05);
        this.g!.gain.setTargetAtTime(level, t, 0.06);
        if (level < 0.003) this.stop();
    }
    stop() {
        if (!this.src) return;
        const s = this.src, g = this.g!;
        const { ac } = ambienceBus();
        g.gain.setTargetAtTime(0, ac.currentTime, 0.05);
        s.stop(ac.currentTime + 0.3);
        this.src = null; this.f = null; this.g = null;
    }
}
