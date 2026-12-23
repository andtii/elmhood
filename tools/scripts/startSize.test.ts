import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ChunkInfo } from './prefetch.ts';
import { grown, startFiles, type StartSize, weighed } from './startSize.ts';

const chunks: ChunkInfo[] = [
    { fileName: 'index.js', facadeModuleId: '/src/main.tsx', imports: ['sigx.js'], css: ['index.css'] },
    { fileName: 'sigx.js', imports: [] },
    // (imported by the title and the game: it stands for no module)
    { fileName: 'preview.js', facadeModuleId: null, modules: ['C:\\src\\kuller\\figure.ts', 'C:\\src\\kuller\\Preview.ts'], imports: ['three.js', 'sigx.js'] },
    { fileName: 'three.js', imports: [] },
    { fileName: 'game.js', facadeModuleId: '/src/Game.tsx', imports: ['three.js', 'net.js'], css: ['game.css'] },
    { fileName: 'net.js', imports: [] },
    { fileName: 'rapier.js', facadeModuleId: '/rapier.mjs', imports: [], assets: ['rapier.wasm'] },
    { fileName: 'later.js', facadeModuleId: '/src/later.ts', imports: [] },
];

test('what the title needs, and what the game adds to it', () => {
    assert.deepEqual(startFiles(chunks, 'index.js', ['src/kuller/Preview.ts'], ['src/Game.tsx', 'rapier.mjs']), {
        title: ['index.css', 'index.js', 'preview.js', 'sigx.js', 'three.js'],
        game: ['game.css', 'game.js', 'net.js', 'rapier.js', 'rapier.wasm'],
    });
});

test('a module that is not found is not passed over', () => {
    assert.throws(() => startFiles(chunks, 'index.js', ['src/kuller/Gone.ts'], ['src/Game.tsx']), /Gone\.ts is in no file/);
    assert.throws(() => startFiles(chunks, 'index.js', [], ['src/main.tsx']), /main\.tsx is in no file/);
});

test('a tenth more passes, over that says which, by how much and what to do', () => {
    const was = { title: 300, game: 2000 }, largest = { title: 'three.js 100', game: 'rapier.wasm 1100' };
    assert.deepEqual(grown({ title: 330, game: 2200 }, was, largest), []);
    assert.deepEqual(grown({ title: 100, game: 100 }, was, largest), []);
    const [line, ...more] = grown({ title: 300, game: 2201 }, was, largest);
    assert.equal(more.length, 0);
    assert.match(line!, /^2201 kB are fetched after it, before one can stand.* 2000 of .*rapier\.wasm 1100/);
});

test('every build says both numbers and how much there is room for', () => {
    assert.equal(weighed({ title: 294, game: 2068 }, { title: 286, game: 2068 }),
        'fetched before the title shows: 294 kB of at most 314 (286 written down); then before one stands: 2068 kB of at most 2274 (2068 written down)');
});

test('what is written down is two sizes', () => {
    const s = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../apps/client/start-size.json'), 'utf8')) as StartSize;
    assert.deepEqual(Object.keys(s), ['title', 'game']);
    assert.ok(s.title > 100 && s.title < 1000 && s.game > 1000 && s.game < 5000);
});
