import { expect, it, vi } from 'vitest';
import type { WebGLRenderer } from 'three';
import { fitRenderer } from './three.ts';

it('keeps CSS size separate from the drawing budget and resizes only on change', () => {
    const domElement = document.createElement('canvas');
    const setSize = vi.fn((width: number, height: number) => Object.assign(domElement, { width, height }));
    const renderer = { domElement, setSize } as unknown as WebGLRenderer;
    const element = document.createElement('div');
    expect(fitRenderer(renderer, element)).toBeNull();
    expect(setSize).not.toHaveBeenCalled();
    Object.defineProperties(element, { clientWidth: { value: 4000 }, clientHeight: { value: 3000 } });
    expect(fitRenderer(renderer, element)).toEqual({ w: 4000, h: 3000 });
    expect(domElement.width * domElement.height).toBeLessThanOrEqual(2_700_000);
    expect(domElement.width / domElement.height).toBeCloseTo(4 / 3);
    fitRenderer(renderer, element);
    expect(setSize).toHaveBeenCalledTimes(1);
});
