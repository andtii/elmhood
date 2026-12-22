// A tile that is unloaded leaves the page's memory: sigx held on to it through the tiles that were mounted with it
// (patches/@sigx__runtime-core@1.0.1.patch). When this fails after an update of sigx, the patch is still needed there.
import { component, render, signal } from 'sigx';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { expect, test } from 'vitest';

setFlagsFromString('--expose-gc');
const gc = runInNewContext('gc') as () => void;

test('what a list no longer shows can be collected, while what was mounted with it stays', async () => {
    const shown = signal({ list: ['a', 'b', 'c'] }), held = new Map<string, WeakRef<object>>();
    const Tile = component<{ id: string }>((ctx) => {
        const ground = { vertices: new Float32Array(1e5) };
        held.set(ctx.props.id, new WeakRef(ground));
        ctx.onUnmounted(() => { ground.vertices.fill(0); });
        return () => <p>{ctx.props.id} {ground.vertices.length}</p>;
    });
    const Tiles = component(() => () => <div>{shown.list.map((id) => <Tile key={id} id={id} />)}</div>);
    const root = document.createElement('div');
    render(<Tiles />, root);
    for (const list of [['a', 'c'], ['c', 'd'], ['c']]) { shown.list = list; await new Promise((r) => setTimeout(r)); }
    expect(root.textContent).toContain('c 100000');
    for (let i = 0; i < 5; i++) { gc(); await new Promise((r) => setTimeout(r)); }
    expect([...held].filter(([, r]) => r.deref()).map(([id]) => id)).toEqual(['c']);
});
