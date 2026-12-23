import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { linesideFile } from './build-lineside.ts';
import { TOWN } from './paths.ts';

test('the committed file is what the line gives now (else: pnpm build-lineside)', () => {
  assert.equal(readFileSync(join(TOWN, 'lineside.gen.json'), 'utf8'), linesideFile(JSON.parse(readFileSync(join(TOWN, 'line.gen.json'), 'utf8'))));
});
