// Tables made when missing, once per Worker isolate. What is remembered between requests is only
// that they are made, never the promise: the runtime settles a promise only in the request that
// made it, so when that request ended early (the visitor left) every later one that waited for it
// failed, for as long as the isolate lived (503 on /api/join, 24 December 2026).

/** A function that runs `make` (statements like CREATE … IF NOT EXISTS, or a function that may run
 *  twice at once) until it has worked once. Requests that come meanwhile each run their own. */
export function onceSchema(make: string[] | ((db: D1Database) => Promise<void>)): (db: D1Database) => Promise<void> {
    let made = false;
    return async (db) => {
        if (made) return;
        if (typeof make === 'function') await make(db);
        else await db.batch(make.map((s) => db.prepare(s)));
        made = true;
    };
}
