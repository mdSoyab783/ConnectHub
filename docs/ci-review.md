# CI integration review — December 14, 2026

## Changes

- Added the supplied CI workflow after decoding the pasted Markdown/HTML escapes.
- Load `.env` before route imports, so Cloudinary sees the configured environment.
- Wait for MongoDB before listening for HTTP requests, preventing a successful health response before the initial database connection.
- Added a server startup regression test. It stubs environment loading, database connection, and listening; it does not use production credentials or a real database.
- Corrected effect dependencies in profile, user posts, comments, and online friends. Memoized `updateUser` so profile loading does not loop when it updates the auth context. Online friends now handles a missing user and ignores responses after the user changes.
- Used the existing first-name value in the post composer placeholder.

## Validation

- Frontend lint passed with four remaining warnings: two unused mobile-menu props in `client/src/components/layout/Navbar.jsx` and two Fast Refresh export warnings in the context modules.
- Frontend production build passed using the workflow's API and socket URLs.
- Server startup regression test passed (`cd server && npm test`).
- Workflow YAML and embedded Bash syntax passed parsing checks. Both lockfile root dependency manifests match their package manifests.
- Initial local checks used Node.js v25.9.0. Follow-up Docker validation used Node.js v24.24.0 on Linux: clean frontend `npm ci`, backend `npm ci --omit=dev`, frontend lint/build, and server startup tests all passed. The GitHub-hosted workflow itself has not been run.
- Docker API smoke checks passed against the local MongoDB 7 service: health, registration, login, profile read, password exclusion, missing/invalid token rejection, and wrong-password rejection. Frontend HTTP and CORS checks passed as well. This validates the same API paths as CI, but does not execute GitHub Actions or its service-container configuration.
- Render/Vercel settings have been documented, not changed. No commit, push, or deployment was performed.

## Outstanding access-control issues

These findings come from code inspection and remain unfixed. The CI smoke checks do not validate them:

1. **Socket authentication and room access:** `server/server.js` accepts arbitrary user IDs in `join` and arbitrary room IDs in `joinConversation`, without verifying a JWT or conversation membership. A client can impersonate online users or subscribe to another conversation if it obtains its ID. The `sendMessage` socket handler also relays client-supplied messages. Socket handshakes need authentication; room membership and identity need server-side checks, coordinated with `client/src/context/SocketContext.jsx`.
2. **Chat API membership:** `sendMessage`, `getMessages`, and `markMessagesSeen` in `server/controllers/messageController.js` do not verify that the authenticated user belongs to the requested conversation. Reactions also lack a conversation membership check, and forwarding checks the target conversation but not access to the original message. Add membership checks before reads/writes and regression tests with two unrelated conversations.
3. **Notification ownership:** `markAsRead` in `server/controllers/notificationController.js` updates by notification ID alone. Scope the update to both `_id` and `recipient: req.user._id`, and test that one user cannot modify another user's notification.

These should be addressed before relying on private messaging in production. Passing CI currently confirms the tested build and authentication paths, not a complete security review.

## Docker follow-up

- Moved Compose from `client/docker-compose.yml` to the project root so the build contexts resolve correctly.
- Aligned both images with Node.js 24 and added `.dockerignore` files so local `node_modules`, builds, uploads, and `.env` credentials are not copied into images.
- Added local MongoDB, persistent volumes, health checks, and startup dependencies. The stack can start without a local `.env`; Compose explicitly uses the local database and a development JWT key. Optional Cloudinary credentials can come from `server/.env` at runtime.
- Both application containers run as the non-root `node` user. API and frontend ports bind to loopback; MongoDB is not published to the host.
- The Docker stack was built and left running for local use. See the README for start/stop commands.
- Clean installation audits reported **12 backend vulnerabilities (2 moderate, 7 high, 3 critical)** and **11 high frontend vulnerabilities**. These dependency findings remain unresolved and need dependency updates with validation; no automatic dependency upgrades were applied as part of the Docker configuration fix.
