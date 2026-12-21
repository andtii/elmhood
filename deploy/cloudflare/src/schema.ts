// Tables made when missing, once per Worker isolate: the first request makes them, later ones wait
// for the same promise, and a failure is forgotten so that the next request tries again.

/** A function that runs `statements` (CREATE … IF NOT EXISTS) once per isolate. */
export function onceSchema(statements: string[]): (db: D1Database) => Promise<void> {
    let ready: Promise<void> | null = null;
    return (db) => {
        ready ??= db.batch(statements.map((s) => db.prepare(s))).then(() => undefined).catch((e) => { ready = null; throw e; });
        return ready;
    };
}
