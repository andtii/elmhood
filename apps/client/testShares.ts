// The client's tests in shares of about the same time, for CI's jobs side by side (`vitest run --shard 1/3`; ci.yml). vitest deals them
// by a hash of their names, and a few files take most of the time. The last share is run after all that isn't the client's
// (the job `test`), so it is the smaller by that. Every file is in one share, listed here or not.
import { relative } from 'node:path';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

/** What the slowest take on CI (s, in the middle of a dozen runs in December 2026): looked up again when the shares part. */
const SLOW: Record<string, number> = {
    'minigolf/sommar/holes': 92, 'minigolf/sim': 59, 'world/ground/everyTile': 30, 'minigolf/holes/holes': 29, 'berget/sim': 23, 'berget/mountain': 21,
    'berget/life': 16, 'arcade/games/games': 13, 'places/routine': 13, 'berget/tricks': 12, 'taxi/streets': 12, 'world/gardens/gardens': 12, 'berget/race': 12,
    'world/props/lampsAside': 11, 'world/gardens/ways': 11, 'berget/view/evening': 10, 'world/looks': 10, 'world/ground/solidGround': 10, 'world/standStillHand': 9,
    'world/standing': 8, 'world/ground/mouths': 7, 'world/samePlane': 7, 'world/rail/along': 6, 'flyg/flight': 5, 'bikes/wheels': 5, 'trains/cars': 5, 'discgolf/chains': 4,
};
/** Any other, and what each costs to start; what the last share's job has done first, in the time of the four that run at once (s). */
const OTHER = 0.25, START = 0.8, FIRST = 4 * 42;

/** About how long a test file takes (s): `file` from src/. */
export const timeOf = (file: string) => START + (SLOW[file.replace(/\.test\.tsx?$/, '')] ?? OTHER);

/** The files (from src/) in `n` shares: the longest first, each to the share with the least to do. */
export function sharesOf(files: readonly string[], n: number): string[][] {
    const shares = Array.from({ length: n }, (_, i) => ({ files: [] as string[], time: n > 1 && i === n - 1 ? FIRST : 0 }));
    for (const f of [...files].sort((a, b) => timeOf(b) - timeOf(a) || (a < b ? -1 : 1))) {
        const s = shares.reduce((a, b) => (b.time < a.time ? b : a));
        s.files.push(f); s.time += timeOf(f);
    }
    return shares.map((s) => s.files);
}

/** Deals the files so, and runs a share's longest first, so none is left alone at the end. */
export class Shares extends BaseSequencer {
    private name = (s: TestSpecification) => relative(`${this.ctx.config.root}/src`, s.moduleId).replaceAll('\\', '/');
    override async shard(files: TestSpecification[]) {
        const { index, count } = this.ctx.config.shard!, mine = new Set(sharesOf(files.map(this.name), count)[index - 1]);
        return files.filter((s) => mine.has(this.name(s)));
    }
    override async sort(files: TestSpecification[]) {
        return (await super.sort(files)).sort((a, b) => timeOf(this.name(b)) - timeOf(this.name(a)));
    }
}
