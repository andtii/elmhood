/** A loader that runs once and shares its promise; after a failure the next call tries again. */
export function once<T>(load: () => Promise<T>): () => Promise<T> {
    let p: Promise<T> | null = null;
    return () => {
        p ??= load().catch((e: unknown) => { p = null; throw e; });
        return p;
    };
}

/** What to do when the game's file didn't load (`tries` so far, this one included): try again once
 *  (the network), then load the page anew once in this tab (a deploy has replaced the file: the old
 *  name is 404 now, and the new page knows the new one); load.ts says so when that can't be done. */
export function afterFailure(tries: number): 'retry' | 'reload' {
    return tries < 2 ? 'retry' : 'reload';
}
