import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GitHubError, githubRest, orNull } from './githubRest.ts';

test('one repository, the token and the headers GitHub wants, JSON in and out', async () => {
    const seen: [string, RequestInit][] = [];
    const answers = [new Response(JSON.stringify({ number: 7 }), { status: 201 }), new Response(null, { status: 204 }), new Response('Not Found', { status: 404 }), new Response('nope', { status: 500 })];
    const gh = githubRest({ repo: 'o/r', token: 'tok', userAgent: 'elmhood-test', fetch: (async (u: string, init: RequestInit) => { seen.push([u, init]); return answers.shift()!; }) as typeof fetch });
    assert.deepEqual(await gh('POST', '/issues', { title: 'x' }), { number: 7 });
    const [url, init] = seen[0];
    assert.equal(url, 'https://api.github.com/repos/o/r/issues');
    const h = init.headers as Record<string, string>;
    assert.equal(h.authorization, 'Bearer tok');
    assert.equal(h.accept, 'application/vnd.github+json');
    assert.equal(h['user-agent'], 'elmhood-test');
    assert.equal(h['content-type'], 'application/json');
    assert.equal(init.body, '{"title":"x"}');
    assert.equal(await gh('DELETE', '/issues/1/labels/a'), null);
    assert.equal((seen[1][1].headers as Record<string, string>)['content-type'], undefined);
    assert.equal(await orNull(gh('GET', '/issues/9?x=1')), null);
    await assert.rejects(orNull(gh('GET', '/issues/9?secret=1')), (e: unknown) => e instanceof GitHubError && e.status === 500 && !e.message.includes('secret'));
});
