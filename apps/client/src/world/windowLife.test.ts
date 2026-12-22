// The windows of homes nobody has seen (town-kit's window-life.ts): how wide they come, and which panes have a home behind them.
import { describe, expect, it } from 'vitest';
import { BROADEST, BROAD, FacadeStyle, LocalFrame, MeshBuilder, NARROW, SMALL, Wall, bayWidth } from '@elmhood/town-kit';

describe('window-life', () => {
    it('has the widths in about the shares they were seen in, none wider than its bay', () => {
        expect(SMALL.share + NARROW.share + BROAD.share).toBeCloseTo(0.5, 1);
        expect(SMALL.w).toBeLessThan(NARROW.w);
        expect(BROADEST).toBeLessThanOrEqual(bayWidth(FacadeStyle.House) - 0.7 + 1e-6);
    });
    it('tells the shader how big a home\'s pane is, and nothing of a shop\'s', () => {
        const size = (home: boolean) => {
            const m = new MeshBuilder(), f = new LocalFrame(0, 0, 0, 0);
            new Wall(m, f, 0, 0, 1, 0, 0, 1, 6).pane(1, 2.4, 0.9, 2.1, 0.05, 0.5, home);
            const a = m.geometry().getAttribute('facadeA');
            return [a.getZ(0), a.getW(0)].map((v) => Math.round(v * 100) / 100);
        };
        expect(size(true)).toEqual([1.4, 1.2]);
        expect(size(false)).toEqual([0, 0]);
    });
});
