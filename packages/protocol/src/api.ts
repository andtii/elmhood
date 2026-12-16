// What every /api handler does alike: answering in JSON, and refusing what our own page didn't send.

/** A JSON answer nobody keeps. */
export const jsonReply = (body: unknown, status = 200, headers: Record<string, string> = {}): Response => new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});

/**
 * The state-changing /api calls take only a JSON body from our own pages: the Origin must be the
 * request's own host. With SameSite=Lax cookies that is enough against CSRF.
 */
export function sameOrigin(req: Request): boolean {
    const origin = req.headers.get('origin');
    if (!origin) return false;
    try { return new URL(origin).host === new URL(req.url).host; } catch { return false; }
}

export const isJson = (req: Request): boolean => (req.headers.get('content-type') ?? '').startsWith('application/json');

/** For whatever changes something: the refusal when it isn't JSON from our own page, else null. */
export function notOurs(req: Request): Response | null {
    if (!isJson(req)) return jsonReply({ error: 'Fel innehållstyp.' }, 415);
    return sameOrigin(req) ? null : jsonReply({ error: 'Fel ursprung.' }, 403);
}
