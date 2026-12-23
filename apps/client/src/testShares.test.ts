import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { sharesOf, timeOf } from '../testShares.ts';

const files = readdirSync(resolve(process.cwd(), 'src'), { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.test\.tsx?$/.test(f));

it('deals every test file once, in shares about as long, the last one shorter by what its job does first', () => {
    for (const n of [1, 2, 3, 5]) {
        const shares = sharesOf(files, n), time = shares.map((s) => s.reduce((a, f) => a + timeOf(f), 0));
        expect(shares.flat().toSorted()).toEqual(files.toSorted());
        if (n === 3) { expect(time[0]! / time[1]!).toBeCloseTo(1, 1); expect(time[0]! - time[2]!).toBeCloseTo(168, -1); }
    }
    expect(sharesOf([...files].reverse(), 3)).toEqual(sharesOf(files, 3));   // whatever order the disk gives
});
it('CI runs each share, in one job or another', () => {
    const ci = readFileSync(resolve(process.cwd(), '../../.github/workflows/ci.yml'), 'utf8');
    const matrix = /^  test-client:\n[^]*?^ +shard: \[(.*)\]/m.exec(ci)![1]!.split(', '), last = /pnpm test:rest\n +- run: pnpm test:client --shard (\S+)/.exec(ci)![1]!;
    expect([...matrix, last]).toEqual(['1/3', '2/3', '3/3']);
});
