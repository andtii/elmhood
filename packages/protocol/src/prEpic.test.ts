import { test } from 'node:test';
import assert from 'node:assert/strict';
import { epicNote, epicOfFiles, fileEpic, hasEpic, namedIssues, pickEpic } from './prEpic.ts';
import { textOf, withEpic } from './developTypes.ts';
import { parentOf, pullsNaming } from './develop.ts';

test('a file goes to the epic of its longest path', () => {
    assert.equal(fileEpic('apps/client/src/trains/plan.ts'), 867);
    assert.equal(fileEpic('apps/client/src/world/rail/build.ts'), 867);
    assert.equal(fileEpic('apps/client/src/world/tileMeshes.ts'), 870);
    assert.equal(fileEpic('tools/pipeline/src/rail.ts'), 867);
    assert.equal(fileEpic('tools/pipeline/src/roads.ts'), 870);
    assert.equal(fileEpic('apps/client/src/radio/Radio.tsx'), 868);
    assert.equal(fileEpic('apps/client/src/bowling/Lane.tsx'), 862);
    assert.equal(fileEpic('apps/client/src/adventure/quests.ts'), 864);
    assert.equal(fileEpic('.github/workflows/ci.yml'), 861);
    assert.equal(fileEpic('docs/design/radio.md'), undefined);
    assert.equal(fileEpic('AGENTS.md'), undefined);
    assert.equal(fileEpic('town/radio/stations/kallaren/songs/15-dg4.md'), 868);
    assert.equal(fileEpic('apps/client/src/Game.tsx'), undefined);
});

test('town tiles: near the station Världen, far out another village', () => {
    assert.equal(fileEpic('town/tiles/+0_+0/buildings/w1/building.tsx'), 870);
    assert.equal(fileEpic('town/tiles/-5_-1/tile.tsx'), 870);
    assert.equal(fileEpic('town/tiles/+20_+38/tile.tsx'), 869);
    assert.equal(fileEpic('town/tiles/-26_+38/tile.tsx'), 869);
});

test('most files win; a tie or nothing gives none', () => {
    assert.equal(epicOfFiles(['apps/client/src/trains/a.ts', 'apps/client/src/trains/b.ts', 'apps/client/src/radio/c.ts', 'README.md']), 867);
    assert.equal(epicOfFiles(['apps/client/src/trains/a.ts', 'apps/client/src/radio/c.ts']), undefined);
    assert.equal(epicOfFiles(['docs/x.md', 'apps/client/src/Game.tsx']), undefined);
});

test('the issues a pull request names, not itself or links', () => {
    assert.deepEqual(namedIssues({ number: 900, title: 'Radion hackar (#838)', body: 'Önskan: #837\nSe #900 och https://x/#12 och &#39;' }), [838, 837]);
    assert.deepEqual(namedIssues({ number: 1, title: 't', body: null }), []);
});

test('the issue\'s epic first, then the files\', only open epics', () => {
    const epics = new Set([867, 868]);
    assert.deepEqual(pickEpic([undefined, 868], ['apps/client/src/trains/a.ts'], epics), { epic: 868, reason: 'issue' });
    assert.deepEqual(pickEpic([999], ['apps/client/src/trains/a.ts'], epics), { epic: 867, reason: 'files' });
    assert.equal(pickEpic([], ['apps/client/src/bowling/a.ts'], epics), undefined);
});

test('the line is the board\'s own: written by withEpic, read by parentOf, the epic\'s card shows the pull request', () => {
    const body = withEpic('Vad och varför\n', 867, epicNote('files'));
    assert.ok(body.startsWith('Del av #867 (satt automatiskt, efter vilka filer'));
    assert.ok(body.endsWith('Vad och varför'));
    assert.equal(parentOf(body), 867);
    assert.ok(hasEpic(body));
    assert.equal(textOf(body), 'Vad och varför');
    // chosen again: the old line, note and all, gives way
    assert.equal(withEpic(body, 868), 'Del av #868\n\nVad och varför');
    assert.ok(!hasEpic('Önskan: #837'));
    assert.ok(!hasEpic('Önskat i #837'));
    assert.deepEqual(pullsNaming(867, [{ number: 5, title: 'x', body, html_url: '', draft: false } as never]), [5]);
});

test('an epic made on the board names its own folders, and they count first', async () => {
    const { newIssueText, pathsOf, textOf } = await import('./developTypes.ts');
    const body = newIssueText('Allt om tunnlar.', ['En tunnel under järnvägen'], null, ['apps/client/src/tunnels/', '../hemligt', 'har mellanslag/']);
    assert.deepEqual(pathsOf(body), ['apps/client/src/tunnels/']);
    assert.equal(textOf(body), 'Allt om tunnlar.');
    assert.deepEqual(pathsOf('Text\n\n### Mappar\n\n- `town/radio/`\n- apps/client/src/music/\n\n---\n_footer_'), ['town/radio/', 'apps/client/src/music/']);
    const own = { 880: ['apps/client/src/tunnels/'], 881: ['apps/client/src/radio/'] };
    assert.equal(fileEpic('apps/client/src/tunnels/Tunnel.tsx', own), 880);
    assert.equal(fileEpic('apps/client/src/radio/Radio.tsx', own), 881);
    assert.deepEqual(pickEpic([], ['apps/client/src/tunnels/a.ts', 'apps/client/src/tunnels/b.ts'], new Set([880]), own), { epic: 880, reason: 'files' });
});
