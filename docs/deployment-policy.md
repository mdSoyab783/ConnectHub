# Deployment policy

Pushing a branch, opening or merging a pull request, and passing CI do not authorize deployment. Only `mdSoyab783` may authorize a deployment of a specific commit to the named services.

## GitHub controls applied

Two active rulesets protect `main`:

- **main: pull requests and CI required** requires a PR, passing `ConnectHub frontend` and `ConnectHub API` checks from GitHub Actions, an up-to-date branch, and resolved review threads. Direct pushes, force pushes, and deletion are blocked. This ruleset has no bypass actors.
- **main: only mdSoyab783 may merge** restricts updates to `main`, with a PR-only exception for the exact `mdSoyab783` user account. Other users cannot merge to `main`.

The owner can merge their own PR after CI passes. A separate approving PR review is not required because GitHub does not permit authors to approve their own PRs; the owner-only merge rule provides the control. `CODEOWNERS` identifies the owner for review requests.

The existing GitHub environment **Production** now requires approval from `mdSoyab783` and permits only the `main` branch. Self-review is allowed so the sole owner can approve a deployment they initiate. These environment rules apply to Actions jobs that reference this environment. They do **not** disable or gate independent Render/Vercel integrations, dashboard deployments, API calls, CLI deployments, or deploy hooks.

## Host controls

### Render — manual setup still required

Open the [Render Dashboard](https://dashboard.render.com), select the existing ConnectHub service, and set **Settings → Auto-Deploy → Off**. Save the setting and confirm it shows Off **before merging this PR or any further PR**. Do not leave it set to On Commit or After CI Checks Pass: either permits automatic deployment.

Also set PR previews to **Manual** or disable them, so opening a PR does not create a preview deployment. This setup PR uses `[skip render]` in its title and commit message to suppress Render deployments while these host settings are pending; the skip marker is not a substitute for the host controls.

This setting could not be changed or verified from the current session because Render is not connected and browser access was denied. Repository files alone cannot disable auto-deploy for the existing service. If the service is managed by a Render Blueprint, also set its existing service definition's `autoDeployTrigger: off` to avoid a later sync restoring automatic deployment.

### Vercel — repository configuration

`client/vercel.json` sets `git.deploymentEnabled: false`, disabling automatic Git-triggered deployments for all branches when Vercel reads that configuration. This covers preview and production Git deployments. The repository setting becomes part of `main` after the owner merges the PR; keep it disabled for future changes.

This does not prevent manual CLI/API/dashboard deployments or independent deploy hooks. Do not invoke those without owner permission. See [Vercel's Git configuration documentation](https://vercel.com/docs/project-configuration/git-configuration).

### Account access

In both hosts, verify that only the owner's account has deployment rights. Remove or restrict other deployment-capable members, automation credentials, and hooks if present. Host membership and credentials were not available for inspection in this session. GitHub protections cannot enforce who may deploy through the hosting accounts.

## One-time GitHub setup

Run `python3 scripts/setup-production.py` from the project directory with GitHub CLI authenticated as mdSoyab783. Enter the two tokens below at the hidden prompts. The helper looks up the IDs using the existing Vercel team and project and the Render service URL. It checks the targets, asks before overwriting settings, and never starts a deployment. If a write fails, check for partial settings before retrying.

For manual setup, open [repository environments](https://github.com/mdSoyab783/ConnectHub/settings/environments) and select **Production**. Keep the existing reviewer and main-only policy. Store both tokens as **environment secrets**. Do not use repository-wide secrets or paste tokens in chat.

| Setting | Kind | Value |
| --- | --- | --- |
| `RENDER_API_KEY` | Secret | [Render API key](https://dashboard.render.com/u/settings#api-keys) with access to read the service and read and trigger deployments |
| `VERCEL_TOKEN` | Secret | [Vercel token](https://vercel.com/account/tokens) for the project team with project read and deployment access |
| `RENDER_SERVICE_ID` | Variable | Existing ConnectHub service ID starting with `srv-` in its dashboard URL |
| `VERCEL_TEAM_ID` | Variable | Team Settings → General → Team ID |
| `VERCEL_PROJECT_ID` | Variable | Project Settings → General → Project ID |

Keep application configuration on the hosts, including database, JWT, Cloudinary and OpenAI credentials. Check that Render uses this repository on main with the server root and Auto-Deploy Off. Check that Vercel links to this repository with root directory `client`, Git deployments disabled, and production API and socket URLs pointing to Render.

## Release from GitHub

1. Merge the reviewed PR and wait for both ConnectHub CI jobs on main to pass.
2. As mdSoyab783, open [Deploy Production](https://github.com/mdSoyab783/ConnectHub/actions/workflows/deploy-production.yml), choose **Run workflow** on **main**, and start it. The workflow appears after it reaches main.
3. Check the full commit in the run title. Choose **Review deployments**, select **Production**, and approve only if you want this commit released to both hosts. A bypass without a recorded owner approval fails the release check.
4. The workflow checks main and CI again, validates both targets, then deploys the approved SHA to Render. It waits for the matching live API and expects an unauthenticated Reels request to return 401 before requesting Vercel production for that SHA. Check both public sites after completion.

If main moves before the second check, start a fresh run after CI. Re-running an old workflow attempt is intentionally disabled. A failure, timeout or cancellation can leave a host deployment running or the API updated alone. Inspect both host histories before starting another release. There is no automatic rollback.
