import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

function requireCheck(ok, message) {
  if (!ok) throw new Error(message);
}

// Never print response bodies, which can contain project configuration.
async function request(url, token, body) {
  const method = body ? 'POST' : 'GET';
  const response = await fetch(url, {
    method, redirect: 'error', signal: AbortSignal.timeout(30000),
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  requireCheck(response.ok, method + ' ' + url + ' returned HTTP ' + response.status);
  return response.json();
}

export async function verify(env, approved) {
  const github = path => request('https://api.github.com/repos/mdSoyab783/ConnectHub/' + path, env.GH_TOKEN);
  const sha = env.GITHUB_SHA;
  if (approved) {
    const reviews = await github('actions/runs/' + env.GITHUB_RUN_ID + '/approvals');
    requireCheck(reviews.some(review => review.state === 'approved' &&
      review.user.id === 237864401 && review.environments.some(e => e.name === 'Production')),
    'Missing Production approval from mdSoyab783');
  }
  const runs = await github('actions/workflows/connecthub-ci.yml/runs?event=push&branch=main&head_sha=' + sha + '&per_page=1');
  const run = runs.workflow_runs[0];
  requireCheck(run?.conclusion === 'success' && run.head_sha === sha, 'Wait for successful main CI, then start a new release');
  const { jobs } = await github('actions/runs/' + run.id + '/jobs');
  for (const name of ['ConnectHub frontend', 'ConnectHub API']) {
    requireCheck(jobs.some(job => job.name === name && job.conclusion === 'success'), name + ' did not pass');
  }
  const main = await github('git/ref/heads/main');
  requireCheck(main.object.sha === sha, 'main changed. Start a new release.');
  console.log('Verified ' + sha);
}

async function waitFor(host, read, field, success, failures) {
  for (let i = 0; i < 100; i++) {
    const result = await read();
    const status = result[field];
    console.log(host, status);
    if (status === success) return result;
    requireCheck(status && !failures.includes(status), host + ' deployment failed. Check host logs.');
    await sleep(10000);
  }
  throw new Error(host + ' timed out. Check host status before retrying.');
}

export async function deploy(env) {
  for (const name of ['RENDER_API_KEY', 'RENDER_SERVICE_ID', 'VERCEL_TOKEN', 'VERCEL_TEAM_ID', 'VERCEL_PROJECT_ID']) {
    requireCheck(env[name]?.trim(), 'Missing Production setting ' + name);
  }
  const sha = env.GITHUB_SHA;
  const render = (path, body) => request('https://api.render.com/v1/services/' +
    encodeURIComponent(env.RENDER_SERVICE_ID) + path, env.RENDER_API_KEY, body);
  const vercel = (path, body) => request('https://api.vercel.com/' + path +
    (path.includes('?') ? '&' : '?') + 'teamId=' + encodeURIComponent(env.VERCEL_TEAM_ID), env.VERCEL_TOKEN, body);

  const service = await render('');
  requireCheck(service.serviceDetails?.url === 'https://connecthub-ad1z.onrender.com' &&
    service.branch === 'main', 'Check Render service and branch');
  requireCheck(service.autoDeployTrigger ? service.autoDeployTrigger === 'off' : service.autoDeploy === 'no',
    'Turn Render Auto-Deploy Off first');
  const project = await vercel('v9/projects/' + encodeURIComponent(env.VERCEL_PROJECT_ID));
  requireCheck(project.id === env.VERCEL_PROJECT_ID && String(project.link?.repoId) === '1301390903' &&
    project.rootDirectory === 'client', 'Check Vercel project, GitHub link and client root');

  const api = await render('/deploys', { commitId: sha });
  requireCheck(api.id, 'Missing Render deployment ID');
  const live = await waitFor('Render', () => render('/deploys/' + encodeURIComponent(api.id)),
    'status', 'live', ['build_failed', 'update_failed', 'pre_deploy_failed', 'canceled', 'deactivated']);
  requireCheck(live.commit?.id === sha, 'Unexpected Render commit');
  const probe = await fetch(service.serviceDetails.url + '/api/reels', { redirect: 'error', signal: AbortSignal.timeout(30000) });
  requireCheck(probe.status === 401, 'Expected a protected Reels API before releasing frontend');

  const web = await vercel('v13/deployments', {
    name: project.name, project: project.id, target: 'production',
    gitSource: { type: 'github', repoId: 1301390903, ref: 'main', sha },
  });
  requireCheck(web.id, 'Missing Vercel deployment ID');
  const ready = await waitFor('Vercel', () => vercel('v13/deployments/' + encodeURIComponent(web.id) + '?withGitRepoInfo=true'),
    'readyState', 'READY', ['ERROR', 'CANCELED']);
  requireCheck((ready.gitSource?.sha ?? ready.meta?.githubCommitSha) === sha &&
    ready.target === 'production' && !ready.aliasError, 'Verify Vercel commit and production alias');
  console.log('Both hosts reported success for ' + sha);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  if (mode === 'deploy') await deploy(process.env);
  else await verify(process.env, mode === 'approved');
}
