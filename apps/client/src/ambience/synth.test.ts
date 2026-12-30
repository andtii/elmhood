import { beforeEach, describe, expect, it, vi } from 'vitest';

type Call = [string, ...unknown[]];
const calls: Call[] = [];
const ac = {
    state: 'running', currentTime: 10, sampleRate: 1000,
    createBuffer: (_: number, n: number) => ({ duration: n / 1000, getChannelData: () => new Float32Array(n) }),
    createGain: () => node(), createBiquadFilter: () => node(), createOscillator: () => node(), createBufferSource: () => node(), createStereoPanner: () => { calls.push(['pan']); return { ...node(), pan: param() }; },
};
const param = () => ({
    value: 0,
    setValueAtTime: (v: number, t: number) => calls.push(['set', v, t]),
    linearRampToValueAtTime: (v: number, t: number) => calls.push(['ramp', v, t]),
    exponentialRampToValueAtTime: (v: number, t: number) => calls.push(['ramp', v, t]),
});
const node = () => ({
    gain: param(), frequency: param(), Q: param(), type: '', buffer: null as { duration: number } | null,
    connect(to: unknown) { if (typeof to === 'string') calls.push(['to', to]); return to; },
    start(t: number) { calls.push(['start', t]); },
    stop(t: number) { calls.push(['stop', t, this.buffer?.duration]); },
});
vi.mock('./bus.ts', () => ({ ambienceBus: () => ({ ac, master: 'master', outdoors: 'outdoors' }) }));
const { burst, out, synth } = await import('./synth.ts');
const of = (name: string) => calls.filter((c) => c[0] === name);

describe('sounds made on the spot', () => {
    beforeEach(() => { calls.length = 0; ac.state = 'running'; });
    const { tone, hiss } = synth({ tone: 0.008, hiss: 0.004 });

    it('a tone rises as fast as its game says, starts when it is told and ends by itself', () => {
        tone(440, 0.5, 0.2, 'sine', 1);
        expect(of('start')).toEqual([['start', 11]]);
        expect(of('ramp')).toEqual([['ramp', 0.2, 11.008], ['ramp', 0.0001, 11.5]]);
        expect(of('stop')[0][1]).toBeCloseTo(11.55);
    });

    it('the longest cheer (2.2 s) has noise to its end', () => {
        hiss(2.2, 0.5, 900);
        const [, end, noise] = of('stop')[0] as [string, number, number];
        expect(noise).toBeGreaterThanOrEqual(end - 10);
    });

    it('goes to the bus, muffled in a hall only when it is outdoors', () => {
        out(1);
        out(1, true);
        expect(of('to')).toEqual([['to', 'master'], ['to', 'outdoors']]);
    });

    it('from one side goes through a panner to the same bus', () => {
        out(1, true, -0.5);
        expect(calls).toEqual([['pan'], ['to', 'outdoors']]);
    });

    it('makes nothing while the browser holds the sound back', () => {
        ac.state = 'suspended';
        tone(440, 0.5, 0.2); hiss(0.1, 0.2, 900); burst(900, 1, 0.2, 0.1, 0.3);
        expect(calls).toEqual([]);
    });
});
