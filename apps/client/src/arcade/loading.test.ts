import { expect, it, vi } from 'vitest';

const loaded = vi.hoisted(() => ({ hockey: vi.fn(), rink: vi.fn(), switches: vi.fn(), trains: vi.fn(), depot: vi.fn(), engines: vi.fn(), roll: vi.fn(), lane: vi.fn(), bricks: vi.fn(), kiln: vi.fn(), dart: vi.fn(), room: vi.fn(), rail: vi.fn(), track: vi.fn(), moose: vi.fn(), forest: vi.fn(), physics: vi.fn(), view: vi.fn() }));
vi.mock('./games/sparvaxel.ts', async original => {
    loaded.switches();
    return original();
});
vi.mock('./sparvaxel/models.ts', async original => {
    loaded.trains();
    return original();
});
vi.mock('./games/rullboll.ts', async original => {
    loaded.roll();
    return original();
});
vi.mock('./rullboll/view.ts', () => {
    loaded.lane();
    return { LaneView: class {} };
});
vi.mock('./games/dart.ts', async original => {
    loaded.dart();
    return original();
});
vi.mock('./dart/room.ts', async original => {
    loaded.room();
    return original();
});
vi.mock('./games/vandskivan.ts', async original => {
    loaded.engines();
    return original();
});
vi.mock('./depot/view.ts', () => {
    loaded.depot();
    return { Depot: class {} };
});
vi.mock('./games/ralsrusch.ts', async original => {
    loaded.rail();
    return original();
});
vi.mock('./rail/world.ts', () => {
    loaded.track();
    return { world: vi.fn() };
});
vi.mock('./games/tegelkross.ts', async original => {
    loaded.bricks();
    return original();
});
vi.mock('./tegel/view.ts', async original => {
    loaded.kiln();
    return original();
});
vi.mock('./games/algen.ts', async original => {
    loaded.moose();
    return original();
});
vi.mock('./algen/view.ts', () => {
    loaded.forest();
    return { ForestView: class {} };
});
vi.mock('./games/flipper.ts', async original => {
    loaded.physics();
    return original();
});
vi.mock('./pinball/view.ts', () => {
    loaded.view();
    return { PinballView: class {} };
});

vi.mock('./games/luftpuck.ts', async original => {
    loaded.hockey();
    return original();
});
vi.mock('./luftpuck/view.ts', async original => {
    loaded.rink();
    return original();
});

it('loads only the chosen 3D game on entry, once per engine', async () => {
    const { titleOf, seatsOf } = await import('./scene.ts');
    const { prepareSession } = await import('./session.ts');
    const tables = ['anga', 'mockeln', 'platta'];
    for (const id of tables) expect(titleOf(id)?.tag).toBe('FLIPPER');
    expect(titleOf('algen')?.title).toBe('Älgen');
    expect(titleOf('ralsrusch')?.title).toBe('Rälsrusch');
    expect(titleOf('tegelkross')?.title).toBe('Tegelkross');
    expect(loaded.moose).not.toHaveBeenCalled();
    expect(loaded.forest).not.toHaveBeenCalled();
    for (let i = 0; i < 2; i++) expect(await prepareSession('algen')).toBeTypeOf('function');
    expect(loaded.moose).toHaveBeenCalledTimes(1);
    expect(loaded.forest).toHaveBeenCalledTimes(1);
    expect(loaded.physics).not.toHaveBeenCalled();
    expect(loaded.view).not.toHaveBeenCalled();

    for (const id of tables) {
        expect(await prepareSession(id)).toBeTypeOf('function');
        expect(loaded.physics).toHaveBeenCalledTimes(1);
        expect(loaded.view).toHaveBeenCalledTimes(1);
    }
    expect(loaded.rail).not.toHaveBeenCalled();
    expect(loaded.track).not.toHaveBeenCalled();
    for (let i = 0; i < 2; i++) expect(await prepareSession('ralsrusch')).toBeTypeOf('function');
    expect(loaded.rail).toHaveBeenCalledTimes(1);
    expect(loaded.track).toHaveBeenCalledTimes(1);
    expect(loaded.bricks).not.toHaveBeenCalled();
    expect(loaded.kiln).not.toHaveBeenCalled();
    for (let i = 0; i < 2; i++) expect(await prepareSession('tegelkross')).toBeTypeOf('function');
    expect(loaded.bricks).toHaveBeenCalledTimes(1);
    expect(loaded.kiln).toHaveBeenCalledTimes(1);
    expect(loaded.roll).not.toHaveBeenCalled();
    expect(loaded.lane).not.toHaveBeenCalled();
    for (let i = 0; i < 2; i++) expect(await prepareSession('rullboll')).toBeTypeOf('function');
    expect(loaded.roll).toHaveBeenCalledTimes(1);
    expect(loaded.lane).toHaveBeenCalledTimes(1);
    expect(titleOf('dart')?.tag).toBe('1–4P');
    expect(loaded.dart).not.toHaveBeenCalled();
    expect(loaded.room).not.toHaveBeenCalled();
    for (let i = 0; i < 2; i++) expect(await prepareSession('dart')).toBeTypeOf('function');
    expect(loaded.dart).toHaveBeenCalledTimes(1);
    expect(loaded.room).toHaveBeenCalledTimes(1);
    expect(titleOf('vandskivan')?.title).toBe('Vändskivan');
    expect(loaded.engines).not.toHaveBeenCalled();
    expect(loaded.depot).not.toHaveBeenCalled();
    for (let i = 0; i < 2; i++) expect(await prepareSession('vandskivan')).toBeTypeOf('function');
    expect(loaded.engines).toHaveBeenCalledTimes(1);
    expect(loaded.depot).toHaveBeenCalledTimes(1);
    expect(seatsOf('sparvaxel')).toBe(4);
    expect(loaded.switches).not.toHaveBeenCalled();
    expect(loaded.trains).not.toHaveBeenCalled();
    for (let i = 0; i < 2; i++) expect(await prepareSession('sparvaxel')).toBeTypeOf('function');
    expect(loaded.switches).toHaveBeenCalledTimes(1);
    expect(loaded.trains).toHaveBeenCalledTimes(1);
    expect(seatsOf('luftpuck')).toBe(2);
    expect(loaded.hockey).not.toHaveBeenCalled();
    expect(loaded.rink).not.toHaveBeenCalled();
    for (let i = 0; i < 2; i++) expect(await prepareSession('luftpuck')).toBeTypeOf('function');
    expect(loaded.hockey).toHaveBeenCalledTimes(1);
    expect(loaded.rink).toHaveBeenCalledTimes(1);
});

it('each preview cabinet loads its own playable definition', async () => {
    const { CABINETS } = await import('./games/cabinets.ts');
    for (const [id, cabinet] of Object.entries(CABINETS)) {
        expect((await cabinet.load()).definition(id).id).toBe(id);
    }
});
