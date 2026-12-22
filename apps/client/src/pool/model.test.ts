import { expect, it, vi } from 'vitest';
import { BallSet } from './model.ts';

it('keeps stationary balls, clears a pot once and draws a respotted ball', () => {
    const paint = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
        fillRect() {}, beginPath() {}, arc() {}, fill() {}, ellipse() {}, save() {},
        translate() {}, scale() {}, fillText() {}, restore() {},
    } as unknown as CanvasRenderingContext2D);
    const balls = new BallSet();
    paint.mockRestore();
    try {
        const positions = balls.mesh.geometry.getAttribute('position');
        const frame = (x: number | null) => {
            balls.set(0, 0, -.5);
            if (x !== null) balls.set(15, x, .1);
            return balls.commit();
        };
        expect(frame(.1)).toBe(true);
        const initial = positions.array.slice();
        expect(frame(.1)).toBe(false);
        expect(frame(.2)).toBe(true);
        expect(positions.array).not.toEqual(initial);
        expect(frame(null)).toBe(true);
        expect(positions.array.at(-1)).toBe(0);
        expect(frame(null)).toBe(false);
        expect(frame(.2)).toBe(true);
        expect(positions.array.at(-1)).not.toBe(0);
    } finally { balls.dispose(); }
});
