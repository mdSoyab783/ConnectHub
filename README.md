# ConnectHub

React/Vite frontend in `client/` and Express/MongoDB/Socket.IO API in `server/`.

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

Deployment uses the existing GitHub integrations. Saving the workflow does not configure these host settings:

1. Commit/push the changes and let the workflow run so its check names become available.
2. On Render, use the `server` root directory, `npm ci` build command, `npm start` start command, and production branch `main`. Set **Auto-Deploy → After CI Checks Pass**. See [Render's deployment documentation](https://render.com/docs/deploys).
3. On Vercel, use the `client` root directory, Vite framework, and production branch `main`. Under **Deployment Checks → Add Checks → GitHub**, require **ConnectHub frontend** and **ConnectHub API**. Vercel can build immediately; these checks hold production promotion until they pass. See [Vercel's Deployment Checks documentation](https://vercel.com/docs/deployment-checks).
4. Set `VITE_API_URL=https://connecthub-ad1z.onrender.com/api` and `VITE_SOCKET_URL=https://connecthub-ad1z.onrender.com` in Vercel's production environment. CI's build variables do not configure Vercel's separate build.
5. Keep `MONGO_URI`, `JWT_SECRET`, and `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` on Render. Configure both hosts to use Node.js 24 to match CI.

The workflow does not deploy artifacts or call deployment hooks. Check names must remain consistent with the host settings.

## Code review

See [the integration review](docs/ci-review.md) for validation results and outstanding issues.
