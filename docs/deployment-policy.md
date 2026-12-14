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

## Normal workflow

1. Push changes to a feature branch and open a draft PR.
2. Run CI and review the final diff. Make the PR ready for review when appropriate.
3. The owner authorizes merging after both checks pass. Merge permission is separate from deployment permission.
4. Confirm Render Auto-Deploy is Off and Vercel Git deployments are disabled.
5. The owner explicitly authorizes deployment, naming the commit and frontend/API targets. Use the hosts' manual deployment controls for that approved commit only. No deployment workflow or hook is installed by this change.

CI has no deployment credentials or deployment steps. Production credentials remain on the hosting platforms. Follow [Render's manual deployment documentation](https://render.com/docs/deploys) when the owner approves an API release.
