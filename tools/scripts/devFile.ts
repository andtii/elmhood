// What `pnpm dev` keeps in files in place of D1 (apps/client/vite.config.ts): each request reads them, answers and
// writes back all of it, so two at once would lose what the other one wrote.
import { readFileSync, writeFileSync } from 'node:fs';

/** Does jobs one at a time, in the order they come; one that throws doesn't stop those after it. */
export function oneAtATime() {
    let last: Promise<unknown> = Promise.resolve();
    return <T>(job: () => Promise<T>): Promise<T> => {
        const mine = last.then(job);
        last = mine.catch(() => {});
        return mine;
    };
}

/** A JSON file: `load` gives what is in it (undefined: no file, or not JSON), `save` writes only what differs from
 *  what was loaded, so a request that changed nothing leaves alone what somebody else has put there meanwhile. */
export function devFile(path: string) {
    let was = '';
    return {
        load: () => { try { was = readFileSync(path, 'utf8'); return JSON.parse(was); } catch { was = ''; return undefined; } },
        save: (rows: unknown) => { const now = JSON.stringify(rows); if (now !== was) { writeFileSync(path, now); was = now; } },
    };
}

/** A list in such a file, each row under its own key: `put` adds a row, in the place of one with its key. Read anew
 *  every time, so two that have the same file open see each other's rows. */
export function devList<T>(path: string, keyOf: (row: T) => string) {
    const file = devFile(path), all = (): T[] => file.load() ?? [];
    return {
        all,
        put: (row: T) => file.save([...all().filter((x) => keyOf(x) !== keyOf(row)), row]),
        remove: (key: string) => file.save(all().filter((x) => keyOf(x) !== key)),
    };
}
