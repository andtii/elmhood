import { expect, it } from 'vitest';
import type { Camera, Scene, WebGLRenderer } from 'three';
import { renderView } from './renderView.ts';

for (const first of ['meter', 'view'] as const) {
    for (const close of ['meter', 'view'] as const) {
        it(`measures the visible scene with ${first} first and ${close} closing first`, () => {
            const calls: string[] = [];
            const base = () => { calls.push('draw'); };
            const renderer = { render: base } as unknown as WebGLRenderer;
            const install = (kind: 'meter' | 'view') => renderView(renderer, kind, draw => (s, c) => {
                calls.push(kind);
                draw(s, c);
            });
            const second = first === 'meter' ? 'view' : 'meter';
            const remove = { [first]: install(first), [second]: install(second) };
            renderer.render({} as Scene, {} as Camera);
            expect(calls.splice(0)).toEqual(['meter', 'view', 'draw']);
            remove[close]!();
            renderer.render({} as Scene, {} as Camera);
            expect(calls).toEqual([close === 'view' ? 'meter' : 'view', 'draw']);
            remove[close === 'view' ? 'meter' : 'view']!();
            expect(renderer.render).toBe(base);
        });
    }
}
