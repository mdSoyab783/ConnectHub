# Frontend architecture

The frontend uses Feature-Sliced Design (FSD). Dependencies flow downward:

```text
app → pages → widgets → features → entities → shared
```

| Layer | Responsibility | Examples |
| --- | --- | --- |
| `app` | Startup, providers, routing and global styles | `main.jsx`, `router/AppRoutes.jsx` |
| `pages` | Route-specific screens and orchestration | `friends`, `groups`, `marketplace`, `profile` |
| `widgets` | Reusable compositions | `layout`, `feed`, `profile` |
| `features` | User interactions | `create-post`, `post-comments`, `notifications`, `people`, `search` |
| `entities` | Domain services, session state and domain UI | `session`, `user`, `post`, `comment`, `chat`, `notification` |
| `shared` | Domain-independent primitives and utilities | HTTP client, request helpers, hooks, Avatar, Card, Page |

Each slice exposes an `index.js` public API. Import another slice through its public entry point, for example:

```js
import { useAuth } from "@/entities/session";
import { PostCard } from "@/widgets/feed";
import { Page } from "@/shared/ui";
```

Inside a slice, use relative imports to implementation files. A slice cannot import a sibling slice in the same layer, or anything in a higher layer. Shared segments may compose other shared segments. `@/` resolves to `src/` in both Vite and the editor.

Run `npm run lint:fsd` to check layer boundaries, cross-slice imports, public APIs, missing files, import filename casing, and circular imports. `npm run lint` includes that check, so CI enforces it. Avoid adding a root barrel that re-exports the whole application.

Component tests render routes in Node without a browser. They verify route composition and accessible markup; they do not measure screen geometry, exercise browser events, or replace device testing.
