// Reads the game server's HTTP paths from each place that has to know them (see gamepaths.test.ts).
// Each list comes back sorted.

export type GamePathSources = { server: string; worker: string; wrangler: string; vite: string };

const sorted = (xs: Iterable<string>) => [...new Set(xs)].sort();
const quoted = (s: string) => [...s.matchAll(/["'](\/[a-z]+(?:\/[a-z]+)*(?:\/\*)?)["']/g)].map((m) => m[1]);

export function gamePaths(src: GamePathSources) {
  return {
    server: sorted([...src.server.matchAll(/path === "(\/[a-z]+)"/g)].map((m) => m[1])),
    worker: sorted(quoted(/GAME_PATHS = new Set\(\[([^\]]*)\]/.exec(src.worker)?.[1] ?? '')),
    /** paths the Worker answers itself (its Durable Object, not the game server): wrangler and Vite list them too */
    workerOwn: sorted([
        ...quoted(/WORKER_PATHS = new Set\(\[([^\]]*)\]/.exec(src.worker)?.[1] ?? ''),
        // the Worker's own routes (/api/*: accounts, answered from D1; /radio/songs/* and /folk/*: from R2)
        ...quoted(/API_ROUTE = (['"][^'"]*['"])/.exec(src.worker)?.[1] ?? ''),
        ...quoted(/SONGS_ROUTE = (['"][^'"]*['"])/.exec(src.worker)?.[1] ?? ''),
        ...quoted(/PRIVACY_ROUTE = (['"][^'"]*['"])/.exec(src.worker)?.[1] ?? ''),
        ...quoted(/FOLK_ROUTE = (['"][^'"]*['"])/.exec(src.worker)?.[1] ?? ''),
        // the develop board's page, only for admins (worker.ts `developPage`)
        ...quoted(/DEVELOP_ROUTES = \[([^\]]*)\]/.exec(src.worker)?.[1] ?? ''),
    ]),
    wrangler: sorted(quoted(/"run_worker_first":\s*\[([^\]]*)\]/.exec(src.wrangler)?.[1] ?? '')),
    vite: sorted([...(/const proxy = \{([\s\S]*?)\n\};/.exec(src.vite)?.[1] ?? '').matchAll(/^\s*'(\/[a-z]+)':/gm)].map((m) => m[1])),
  };
}
