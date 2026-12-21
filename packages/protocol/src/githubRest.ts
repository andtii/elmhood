// GitHub's REST API for one repository: the one way the game's code asks it. Used by the notes on
// the notice board (noteIssues.ts), the develop board (develop.ts) and the wishes' state
// (tools/scripts/wishes.ts). A token with the rights each one needs; never sent anywhere else.

/** GitHub answered with something other than 2xx. */
export class GitHubError extends Error {
    readonly status: number;
    constructor(status: number, message: string) { super(message); this.status = status; }
}

/** `method` `path` (after /repos/<repo>, with its query); `body` sent as JSON. 204 gives null. */
export type GitHubRest = <T>(method: string, path: string, body?: unknown) => Promise<T>;

/** `token` '': unauthenticated, which a public repository answers for reading (60 calls an hour per address). */
export type GitHubRestConfig = { repo: string; token: string; userAgent: string; fetch?: typeof fetch };

export function githubRest(cfg: GitHubRestConfig): GitHubRest {
    const fetcher = cfg.fetch ?? fetch;
    return async <T>(method: string, path: string, body?: unknown): Promise<T> => {
        const r = await fetcher(`https://api.github.com/repos/${cfg.repo}${path}`, {
            method,
            headers: {
                ...(cfg.token ? { authorization: `Bearer ${cfg.token}` } : {}),
                accept: 'application/vnd.github+json',
                'x-github-api-version': '2022-11-28',
                'user-agent': cfg.userAgent,
                ...(body === undefined ? {} : { 'content-type': 'application/json' }),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        if (!r.ok) throw new GitHubError(r.status, `GitHub ${method} ${path.split('?')[0]}: ${r.status} ${(await r.text()).slice(0, 200)}`);
        return (r.status === 204 ? null : await r.json()) as T;
    };
}

/** What `p` gives, or null where GitHub says there is no such thing (404). */
export const orNull = <T>(p: Promise<T>): Promise<T | null> =>
    p.catch((e) => { if (e instanceof GitHubError && e.status === 404) return null; throw e; });
