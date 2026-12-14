# Repository workflow

- Work on a `codex/` feature branch and open a draft pull request targeting `main`.
- Do not push directly to `main`, merge a pull request, enable auto-merge, deploy, promote a deployment, or invoke a deploy hook without an explicit instruction from the owner, `mdSoyab783`, for that action.
- Permission to commit, push a feature branch, create a pull request, or merge is not permission to deploy. Ask for deployment permission separately and identify the commit and target services.
- Keep CI limited to validation. Do not add deployment triggers to push, pull request, successful CI, or PR merge events.
- Keep `client/vercel.json` Git deployments disabled and Render Auto-Deploy Off. See `docs/deployment-policy.md` for the host controls and remaining manual setup.
- Never commit `.env` files, production credentials, deploy hooks, or API tokens.
