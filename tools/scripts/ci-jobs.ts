// Which of CI's jobs a pull request needs (ci.yml, the job `plan`), chosen before they start: a job that
// would find nothing to do still takes one of the few places the account's jobs share. Changed paths in,
// jobs out (pure, tested). What isn't known runs everything, and so does main.
//
//   node tools/scripts/ci-jobs.ts [--changed origin/main]    two lines for GITHUB_OUTPUT; why, on stderr
import { opt } from './args.ts';
import { PARTS, partOf, stepsFor } from './browser-steps.ts';
import { committedChanges } from './changed.ts';

/** The server's tests in as many jobs (server-tests.ts): one, for most of a job so short is getting ready, and it takes a
 *  place another pull request waits for. More when it becomes one of the longest. */
export const SERVER_SHARDS: readonly string[] = ['1/1'];

/** What the server is neither built from nor reads in its tests: the client, hand-made things in the town (of
 *  the town it reads the data, .json), news and text. The test looks through its sources for more. */
export const NOT_SERVER = /^(apps\/|news\/|docs\/|assets\/|town\/.*\.(tsx?|jpg|png|mp3)$|.*\.md$)/;

export type Jobs = { browser: number[]; server: string[]; why: string[] };

/** The jobs for the files a change touches; null (git couldn't say) and none at all: every one. */
export function jobsFor(files: readonly string[] | null): Jobs {
    const plan = stepsFor(files), forServer = files?.filter((f) => !NOT_SERVER.test(f));
    const server = !files?.length || !!forServer!.length;
    return {
        browser: PARTS.map((_, i) => i + 1).filter((n) => partOf(plan, `${n}`).steps.length),
        server: server ? [...SERVER_SHARDS] : [],
        why: [...plan.why.map((w) => `browser: ${w}`), `server: ${forServer?.length ? `its tests, for ${forServer[0]}${forServer.length > 1 ? ` and ${forServer.length - 1} more` : ''}` : server ? 'its tests' : 'no tests, nothing it is made from has changed'}`],
    };
}

if (import.meta.main) {
    const since = opt('changed'), j = jobsFor(since ? committedChanges(since) : null);
    console.error(j.why.join('\n'));
    console.log(`browser=${JSON.stringify(j.browser)}\nserver=${JSON.stringify(j.server)}`);
}
