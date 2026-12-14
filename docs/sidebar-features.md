# Sidebar features

The sidebar now opens actual pages instead of linking feature labels back to Home. Every feature API below requires a valid Bearer JWT. Existing public post reads remain public and exclude private posts unless the authenticated viewer owns them.

| Page | API | Behavior |
| --- | --- | --- |
| Friends | `GET /api/friends?tab=following\|followers\|discover&q=&page=` | Existing follow relationships, people search, follow/unfollow and message links. This uses follows rather than a new friend-request system. |
| Dashboard | `GET /api/dashboard` | Counts the viewer's posts, received likes/comments, follows, accessible saved posts, memberships, reels and available listings. |
| Saved | `GET /api/saved`, `GET/PUT/DELETE /api/saved/:postId` | Private bookmark collection; save/unsave on post cards. Saves are idempotent. Missing/private posts are excluded. |
| Memories | `GET /api/memories` | The viewer's posts from the same UTC month/day in previous years. Returns an empty state when there are no anniversaries. |
| Groups | `GET/POST /api/groups`, `GET/DELETE /api/groups/:id` | Discover/search, filter memberships, create and delete own groups. |
| Group membership | `PUT/DELETE /api/groups/:id/membership` | Join/leave. The owner cannot leave their own group. |
| Group posts | `GET/POST /api/groups/:id/posts` | Members can read and publish text posts. Other users cannot read group posts. |
| Reels | `GET/POST /api/reels`, `PUT /api/reels/:id/like`, `DELETE /api/reels/:id` | MP4/WebM upload up to 25 MB, playback, idempotent like/unlike (`{liked: boolean}`), owner-only deletion. |
| Marketplace | `GET/POST /api/marketplace`, `PATCH/DELETE /api/marketplace/:id` | Search available listings, show own listings, create listings, mark sold/relist, delete own items and message sellers. PATCH accepts `{status: "available"\|"sold"}`. No payment processing. |
| ConnectHub AI | `GET /api/ai/status`, `POST /api/ai/chat` | OpenAI Responses API, bounded message history, 30 requests per account per UTC day. |
| Notifications | Existing `/api/notifications` routes | A full page plus functional notification destinations/read actions. Read updates are restricted to the recipient. |
| Settings | Existing `GET/PUT /api/users/profile` | Update or clear profile details with validation. |

List endpoints for the new collections return `page`, `total`, and `hasMore`, with a default of 20 records and a maximum of 50 per page. Marketplace prices use NPR, USD or INR; optional photo URLs must use HTTPS. Group messages are persisted text posts, separate from the main feed.

## OpenAI setup

Set `OPENAI_API_KEY` in the API server environment (Render for production; `server/.env` for Docker development). Optionally set `OPENAI_MODEL`; the default is `gpt-6.1-terra`. No key is required for the other features. After changing local environment variables, recreate the API with `docker compose up -d --force-recreate backend`.

The key is never sent to the browser. Chat requests send only the user-supplied message and at most 12 supplied history messages. They do not include database profiles or private messages, and expose no action tools. The Responses request uses `store: false`, a 45-second timeout and a 2,000-token output limit. Failed provider requests also consume the daily request allowance. The frontend conversation is held in memory and clears on page exit/reload; it is not saved as chat history in MongoDB.

No live paid OpenAI call was made during implementation: response parsing and provider failure handling are tested with a stubbed upstream. Set the key and verify an actual reply using the owner's OpenAI account. See the official [Responses API reference](https://developers.openai.com/api/reference/resources/responses/methods/create) and [model documentation](https://developers.openai.com/api/docs/models/gpt-6.1-terra).

## Video storage

Reels use Cloudinary video storage when all three Cloudinary credentials are configured. Development/test can fall back to `uploads/reels`; Docker persists that directory in the existing uploads volume. Production rejects local video storage by default to avoid silently storing files on an ephemeral host disk. Only set `ALLOW_LOCAL_REEL_STORAGE=true` in production if `/app/uploads` (or the application's actual uploads directory) is backed by a persistent disk. The upload path validates the MIME type, size, and MP4/WebM signature; it does not transcode video or enforce a duration limit.

## Layout and validation

The new pages use flexible cards, wrapping actions, stacked narrow-screen forms, a responsive marketplace grid, bounded video sizing, readable inputs and loading/error/empty states. Phones use a two-row header and an expandable navigation drawer; chat switches between the conversation list and selected conversation with a back control.

Browser access to localhost was denied during this task, so visual checks at phone/tablet/desktop sizes could not be performed. Component rendering tests and responsive CSS/build checks passed; real device/viewport and interactive browser verification remain outstanding.

## Tests

```sh
npm --prefix client run lint
npm --prefix client test
npm --prefix client run build
docker compose exec -T -e TEST_MONGO_URI=mongodb://mongo:27017/connecthub_tests backend npm test
```

The backend suite creates a uniquely named temporary database and API process, uses three accounts for access-control tests, and drops only that test database afterward. It covers feature persistence, visibility, malformed inputs, owner/member restrictions, HTTP chat access, socket authentication/room authorization, notification ownership, and OpenAI provider handling. MongoDB integration tests are explicitly skipped unless `TEST_MONGO_URI` is supplied; CI now supplies it using its temporary MongoDB service.

These changes include chat/socket authentication fixes: JWT identity comes from the socket handshake, room access requires conversation membership, unauthorized message read/write/reaction/seen/forward requests are rejected, and only persisted HTTP messages are broadcast. Message notifications now store real message/conversation IDs. Production rollout requires frontend and backend from the same approved commit because the socket handshake now requires the JWT.

All changes are for owner review. The manual deployment policy remains in effect; running tests, pushing a branch and opening a PR do not authorize release.
