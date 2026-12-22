import type { WebGLRenderer } from 'three';

type Draw = WebGLRenderer['render'];
type Wrap = (draw: Draw) => Draw;

// The meter must time the picture actually presented even if it was opened
// before entering a game. Either can close first. No hook remains when idle.
const active = new WeakMap<WebGLRenderer, { base: Draw; view?: Wrap; meter?: Wrap }>();
export function renderView(gl: WebGLRenderer, kind: 'view' | 'meter', wrap: Wrap) {
    const hooks = active.get(gl) ?? { base: gl.render };
    active.set(gl, hooks);
    const apply = () => {
        const view = hooks.view?.(hooks.base) ?? hooks.base;
        gl.render = hooks.meter?.(view) ?? view;
        if (!hooks.view && !hooks.meter) active.delete(gl);
    };
    hooks[kind] = wrap;
    apply();
    return () => { delete hooks[kind]; apply(); };
}
