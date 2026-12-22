import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closure, prefetchList, type ChunkInfo } from './prefetch.ts';

const bundle: ChunkInfo[] = [
    { fileName: 'assets/index.js', facadeModuleId: '/app/src/main.tsx', imports: ['assets/sigx.js', 'assets/hudState.js'], css: ['assets/index.css'] },
    { fileName: 'assets/sigx.js', imports: [] },
    { fileName: 'assets/hudState.js', imports: ['assets/sigx.js'] },
    { fileName: 'assets/Game.js', facadeModuleId: '/app/src/Game.tsx', imports: ['assets/sigx.js', 'assets/three.js', 'assets/net.js'], css: ['assets/Game.css'] },
    { fileName: 'assets/three.js', imports: [] },
    { fileName: 'assets/net.js', imports: ['assets/hudState.js', 'assets/proto.js'] },
    { fileName: 'assets/proto.js', imports: [] },
    // lazy within the game: not fetched ahead (it isn't imported statically)
    { fileName: 'assets/rapier.js', facadeModuleId: '/node_modules/rapier/index.js', imports: [] },
    // another page's entry
    { fileName: 'assets/foto.js', facadeModuleId: '/app/src/foto/main.ts', imports: ['assets/proto.js'] },
];

test('closure follows static imports and takes their CSS', () => {
    const m = new Map(bundle.map((c) => [c.fileName, c]));
    assert.deepEqual([...closure(m, ['assets/index.js'])].sort(),
        ['assets/hudState.js', 'assets/index.css', 'assets/index.js', 'assets/sigx.js']);
});

test('the game and what it loads, less what the page has already', () => {
    assert.deepEqual(prefetchList(bundle, 'assets/index.js', ['src/Game.tsx']),
        ['assets/Game.css', 'assets/Game.js', 'assets/net.js', 'assets/proto.js', 'assets/three.js']);
});

test('another page\'s entry sharing a file does not count as loaded', () => {
    assert.ok(prefetchList(bundle, 'assets/index.js', ['src/Game.tsx']).includes('assets/proto.js'));
});

test('no such module: nothing', () => {
    assert.deepEqual(prefetchList(bundle, 'assets/index.js', ['src/Nothing.tsx']), []);
});

test('Windows paths match too', () => {
    const win = bundle.map((c) => (c.fileName === 'assets/Game.js' ? { ...c, facadeModuleId: 'C:\\app\\src\\Game.tsx' } : c));
    assert.equal(prefetchList(win, 'assets/index.js', ['src/Game.tsx']).length, 5);
});

test('a file loaded later within the game, asked for by name, comes with the files it asks for', () => {
    const with_ = bundle.map((c) => (c.fileName === 'assets/rapier.js' ? { ...c, assets: ['assets/rapier.wasm'] } : c));
    assert.deepEqual(prefetchList(with_, 'assets/index.js', ['src/Game.tsx', 'rapier/index.js']),
        ['assets/Game.css', 'assets/Game.js', 'assets/net.js', 'assets/proto.js', 'assets/rapier.js', 'assets/rapier.wasm', 'assets/three.js']);
});
