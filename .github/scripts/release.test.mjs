import assert from 'node:assert/strict';
import test from 'node:test';
import { deploy, verify } from './release.mjs';

const sha = 'a'.repeat(40);
const env = {
  GITHUB_SHA: sha, GITHUB_RUN_ID: '42', GH_TOKEN: 'test',
  RENDER_API_KEY: 'render', RENDER_SERVICE_ID: 'srv-test',
  VERCEL_TOKEN: 'vercel', VERCEL_PROJECT_ID: 'prj_test', VERCEL_TEAM_ID: 'team_test',
};

function simulate(t, overrides = {}) {
  const posts = [];
  const responses = {
    '/repos/mdSoyab783/ConnectHub/actions/runs/42/approvals': [
      { state: 'approved', user: { id: 237864401 }, environments: [{ name: 'Production' }] },
    ],
    '/repos/mdSoyab783/ConnectHub/actions/workflows/connecthub-ci.yml/runs': {
      workflow_runs: [{ id: 7, head_sha: sha, conclusion: 'success' }],
    },
    '/repos/mdSoyab783/ConnectHub/actions/runs/7/jobs': {
      jobs: ['ConnectHub frontend', 'ConnectHub API'].map(name => ({ name, conclusion: 'success' })),
    },
    '/repos/mdSoyab783/ConnectHub/git/ref/heads/main': { object: { sha } },
    '/v1/services/srv-test': {
      branch: 'main', autoDeployTrigger: 'off',
      serviceDetails: { url: 'https://connecthub-ad1z.onrender.com' },
    },
    '/v9/projects/prj_test': {
      id: 'prj_test', name: 'connect', rootDirectory: 'client', link: { repoId: 1301390903 },
    },
    '/v1/services/srv-test/deploys': { id: 'dep-test' },
    '/v1/services/srv-test/deploys/dep-test': { status: 'live', commit: { id: sha } },
    '/v13/deployments': { id: 'dpl_test' },
    '/v13/deployments/dpl_test': { readyState: 'READY', target: 'production', gitSource: { sha } },
    ...overrides,
  };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = new URL(url).pathname;
    if (path === '/api/reels') return new Response(null, { status: 401 });
    assert.ok(path in responses, path);
    if (options.body) posts.push(JSON.parse(options.body));
    return Response.json(responses[path]);
  });
  return posts;
}

test('owner approval releases the same commit to both services in order', async t => {
  const posts = simulate(t);
  await verify(env, true);
  await deploy(env);
  assert.equal(posts.length, 2);
  assert.deepEqual(posts[0], { commitId: sha });
  assert.equal(posts[1].gitSource.sha, sha);
  assert.equal(posts[1].target, 'production');
});

for (const [route, response, reason] of [
  ['actions/runs/42/approvals', [], /approval/],
  ['actions/runs/7/jobs', { jobs: [] }, /did not pass/],
  ['git/ref/heads/main', { object: { sha: 'changed' } }, /main changed/],
]) {
  test('blocks invalid ' + route, async t => {
    simulate(t, { ['/repos/mdSoyab783/ConnectHub/' + route]: response });
    await assert.rejects(verify(env, true), reason);
  });
}

test('missing Vercel token prevents even the API deployment', async t => {
  const posts = simulate(t);
  await assert.rejects(deploy({ ...env, VERCEL_TOKEN: '' }), /VERCEL_TOKEN/);
  assert.equal(posts.length, 0);
});

test('failed API deployment blocks frontend deployment', async t => {
  const posts = simulate(t, { '/v1/services/srv-test/deploys/dep-test': { status: 'build_failed' } });
  await assert.rejects(deploy(env), /Render deployment failed/);
  assert.equal(posts.length, 1);
});
