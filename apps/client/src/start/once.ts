/** A loader that runs once and shares its promise; after a failure the next call tries again. */
export function once<T>(load: () => Promise<T>): () => Promise<T> {
    let p: Promise<T> | null = null;
    return () => {
        p ??= load().catch((e: unknown) => { p = null; throw e; });
        return p;
    };
}
