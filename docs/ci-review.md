# CI integration review — December 14, 2026

## Changes

- Added the supplied CI workflow after decoding the pasted Markdown/HTML escapes.
- Load `.env` before route imports, so Cloudinary sees the configured environment.
- Wait for MongoDB before listening for HTTP requests, preventing a successful health response before the initial database connection.
- Added a server startup regression test. It stubs environment loading, database connection, and listening; it does not use production credentials or a real database.
- Corrected effect dependencies in profile, user posts, comments, and online friends. Memoized `updateUser` so profile loading does not loop when it updates the auth context. Online friends now handles a missing user and ignores responses after the user changes.
- Used the existing first-name value in the post composer placeholder.

## Validation

- Initial frontend lint passed with four warnings. The later FSD and responsive implementation resolves these; current lint has zero warnings/errors.
- Frontend production build passed using the workflow's API and socket URLs.
- Server startup regression test passed (`cd server && npm test`).
- Workflow YAML and embedded Bash syntax passed parsing checks. Both lockfile root dependency manifests match their package manifests.
- Initial local checks used Node.js v25.9.0. Follow-up Docker validation used Node.js v24.24.0 on Linux: clean frontend `npm ci`, backend `npm ci --omit=dev`, frontend lint/build, and server startup tests all passed. The GitHub-hosted workflow itself has not been run.
- Docker API smoke checks passed against the local MongoDB 7 service: health, registration, login, profile read, password exclusion, missing/invalid token rejection, and wrong-password rejection. Frontend HTTP and CORS checks passed as well. This validates the same API paths as CI, but does not execute GitHub Actions or its service-container configuration.
- Render/Vercel settings have been documented, not changed. No commit, push, or deployment was performed.

## Access-control follow-up

The earlier socket, chat membership, and notification-ownership findings were addressed during the sidebar feature implementation:

- Socket handshakes verify JWT identity, conversation room joins check membership, typing identity comes from the authenticated socket, and client-supplied messages are no longer relayed.
- Chat read/write/seen/reaction/forward actions check membership in the source conversation. Target-conversation checks remain in place for forwarding.
- Notification read updates are scoped to the authenticated recipient. Message notifications now use real message/conversation references.
- Private posts are excluded from unauthorized feed/profile/detail/comment reads, likes, and saved collections.

The MongoDB integration suite covers separate owner/member/outsider accounts and authenticated/unauthenticated socket connections. See [the current feature validation notes](sidebar-features.md). This is targeted regression coverage, not a complete security audit.

## Docker follow-up

- Moved Compose from `client/docker-compose.yml` to the project root so the build contexts resolve correctly.
- Aligned both images with Node.js 24 and added `.dockerignore` files so local `node_modules`, builds, uploads, and `.env` credentials are not copied into images.
- Added local MongoDB, persistent volumes, health checks, and startup dependencies. The stack can start without a local `.env`; Compose explicitly uses the local database and a development JWT key. Optional Cloudinary credentials can come from `server/.env` at runtime.
- Both application containers run as the non-root `node` user. API and frontend ports bind to loopback; MongoDB is not published to the host.
- The Docker stack was built and left running for local use. See the README for start/stop commands.
- Clean installation audits reported **12 backend vulnerabilities (2 moderate, 7 high, 3 critical)** and **11 high frontend vulnerabilities**. These dependency findings remain unresolved and need dependency updates with validation; no automatic dependency upgrades were applied as part of the Docker configuration fix.
