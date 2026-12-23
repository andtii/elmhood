// Listens to one voice, another's or our own: how loud it is, for who is speaking, and the mouth it makes (mouth.ts), both from the one
// analyser it has. Nothing is read but when somebody asks.
import { VOICE } from '../config.ts';
import { Late, Lips, newSound, soundOf, type Mouth } from './mouth.ts';

const SIZE = 2048; // samples per reading: ~43 ms at 48 kHz, so short syllables are caught at 10 Hz
/** A voice heard within this (ms) is one whose sound gets here. */
const LATELY = 20_000;

export class Ear {
    readonly node: AnalyserNode;
    /** Smoothed loudness (RMS), and when it was last loud (performance.now()). */
    level = 0;
    private loudAt = -1e9;
    private readonly wave = new Float32Array(SIZE);
    private spectrum: Float32Array<ArrayBuffer> | null = null;
    private readonly sound = newSound();
    private lips: Lips | null = null;
    private late: Late | null = null;
    constructor(ctx: BaseAudioContext) {
        this.node = ctx.createAnalyser();
        this.node.fftSize = SIZE;
        this.node.smoothingTimeConstant = 0;    // (each moment by itself: the mouth has its own softness)
    }
    /** Measures how loud it is (some 10 times a second); true while somebody speaks. */
    speaks(now: number): boolean {
        this.node.getFloatTimeDomainData(this.wave);
        let s = 0;
        for (let i = 0; i < SIZE; i++) s += this.wave[i]! * this.wave[i]!;
        const rms = Math.sqrt(s / SIZE);
        this.level += (rms - this.level) * 0.5;
        if (rms > VOICE.speakLevel) this.loudAt = now;
        return now - this.loudAt < VOICE.speakHold;
    }
    /** Has it been heard lately at all: else its silence says nothing (no sound comes through). */
    heard(now: number) { return now - this.loudAt < LATELY; }
    /** The mouth now, `dt` s after the last; `late`: ms until what is read here is heard. */
    mouth(dt: number, now: number, late = 0): Mouth {
        this.node.getFloatTimeDomainData(this.wave);
        this.node.getFloatFrequencyData(this.spectrum ??= new Float32Array(this.node.frequencyBinCount));
        const m = (this.lips ??= new Lips()).hear(soundOf(this.wave, this.spectrum, this.node.context.sampleRate, this.sound), dt);
        return (this.late ??= new Late()).of(m, now, late);
    }
}
