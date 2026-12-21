import { expect, it, vi } from 'vitest';

const loaded = vi.hoisted(() => ({ physics: vi.fn(), view: vi.fn() }));
vi.mock('./games/flipper.ts', async original => {
    loaded.physics();
    return original();
});
vi.mock('./pinball/view.ts', () => {
    loaded.view();
    return { PinballView: class {} };
});

it('loads the shared pinball engine and renderer only when opening a table', async () => {
    const { titleOf } = await import('./scene.ts');
    const { prepareSession } = await import('./session.ts');
    const tables = ['anga', 'mockeln', 'platta'];
    for (const id of tables) expect(titleOf(id)?.tag).toBe('FLIPPER');
    await prepareSession('algen');
    expect(loaded.physics).not.toHaveBeenCalled();
    expect(loaded.view).not.toHaveBeenCalled();

    for (const id of tables) {
        expect(await prepareSession(id)).toBeTypeOf('function');
        expect(loaded.physics).toHaveBeenCalledTimes(1);
        expect(loaded.view).toHaveBeenCalledTimes(1);
    }
});
