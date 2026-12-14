# ConnectHub

React/Vite frontend in `client/` and Express/MongoDB/Socket.IO API in `server/`.

The frontend follows [Feature-Sliced Design](client/ARCHITECTURE.md). See [sidebar features and API setup](docs/sidebar-features.md) for Friends, Dashboard, Saved, Memories, Groups, Reels, Marketplace and ConnectHub AI. OpenAI requires a server-side key; the remaining features work without it.

## Run locally with Docker

From the project root, with Docker running:

```sh
docker compose up --build -d --wait
```

Open [ConnectHub](http://localhost:5173). The API is at [localhost:3000/api/health](http://localhost:3000/api/health).

The root `docker-compose.yml` runs the frontend development server, API, and a local MongoDB 7 instance. MongoDB data and local uploads persist in Docker volumes. The database is reachable only within Docker; the frontend and API ports bind to this computer's loopback interface.

The stack works without an `.env` for registration, login, profiles, and other database features. For image uploads, optionally supply Cloudinary credentials in `server/.env`; this file is excluded from images. Compose overrides `MONGO_URI` to use the local database. Its default JWT key is for local development; set `JWT_SECRET` in your shell to override it. Use the hosting integrations below for production.

```sh
docker compose logs -f backend
docker compose down
```

`docker compose down` preserves data. Source changes require rebuilding the affected image.

## CI and deployment

[`.github/workflows/connecthub-ci.yml`](.github/workflows/connecthub-ci.yml) runs on pull requests targeting `main` and pushes to `main`, using Node.js 24.

- **ConnectHub frontend** installs locked dependencies, runs lint and any configured tests, and builds the React app.
- **ConnectHub API** installs locked dependencies, runs server tests, and checks health, registration, login, authenticated profile reads, password exclusion, and rejection of unauthenticated profile requests against a temporary MongoDB 7 database.

CI generates its own JWT secret. Production credentials belong in the deployment hosts' environment settings.

Deployment is manual and requires explicit permission from `mdSoyab783`. Pushing code, passing CI, and merging a PR do not authorize a deployment.

- GitHub rulesets require PRs and both CI checks on `main`; only `mdSoyab783` can merge.
- The GitHub `Production` environment requires `mdSoyab783` approval for jobs that reference it. External hosting integrations are independent of this gate.
- `client/vercel.json` disables automatic Git deployments for all branches once that configuration is present in the deployed branch.
- **Render action required:** set the existing ConnectHub service's **Settings → Auto-Deploy → Off** before merging any PR. This host setting has not yet been changed or verified from this session.
- Host account membership, API credentials, and deploy hooks must also remain under the owner's control. Their access was not available for verification.

See [the deployment policy](docs/deployment-policy.md) for the exact controls, remaining setup, and release process. CI does not deploy artifacts or call deployment hooks. Keep the Vercel production API/socket URLs and the Render production credentials in their respective host environment settings.

## Code review

See [the integration review](docs/ci-review.md) for validation results and outstanding issues.
