import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

let server, AppRoutes, AuthProvider, SocketProvider;
const user = {
  _id: "507f1f77bcf86cd799439011",
  username: "render_test",
  fullName: "Render Test",
};
before(async () => {
  // Render components without a browser, database calls, or network effects.
  globalThis.localStorage = {
    getItem: (key) =>
      key === "user"
        ? JSON.stringify(user)
        : key === "token"
          ? "test-only-token"
          : null,
  };
  server = await createServer({
    server: { middlewareMode: true },
    appType: "custom",
  });
  ({ default: AppRoutes } = await server.ssrLoadModule(
    "/src/app/router/AppRoutes.jsx",
  ));
  ({ AuthProvider, SocketProvider } = await server.ssrLoadModule(
    "/src/entities/session/index.js",
  ));
});
after(async () => {
  await server?.close();
  delete globalThis.localStorage;
});
const render = (element, route) =>
  renderToString(
    createElement(
      MemoryRouter,
      { initialEntries: [route] },
      createElement(
        AuthProvider,
        null,
        createElement(SocketProvider, null, element),
      ),
    ),
  );

for (const [route, title] of [
  ["/friends", "Friends"],
  ["/dashboard", "Dashboard"],
  ["/saved", "Saved"],
  ["/memories", "Memories"],
  ["/groups", "Groups"],
  ["/groups/507f1f77bcf86cd799439012", "Group"],
  ["/reels", "Reels"],
  ["/marketplace", "Marketplace"],
  ["/ai", "ConnectHub AI"],
  ["/notifications", "Notifications"],
  ["/settings", "Settings"],
  ["/posts/507f1f77bcf86cd799439012", "Post"],
]) {
  test(`${route} renders its own page and accessible mobile menu`, () => {
    const html = render(createElement(AppRoutes), route);
    assert.ok(
      html.includes(`<h1>${title}</h1>`),
      `${route}: page title missing`,
    );
    assert.ok(html.includes('aria-label="Open menu"'));
    assert.ok(html.includes('aria-controls="site-menu"'));
    for (const destination of [
      "ai",
      "friends",
      "dashboard",
      "saved",
      "memories",
      "groups",
      "reels",
      "marketplace",
    ])
      assert.ok(html.includes(`href="/${destination}"`));
  });
}
test("PostCard exposes real save and comment actions", async () => {
  const { PostCard } = await server.ssrLoadModule("/src/widgets/feed/index.js");
  const post = {
    _id: "507f1f77bcf86cd799439012",
    caption: "A real post",
    user,
    createdAt: new Date().toISOString(),
    likes: [],
  };
  const html = render(
    createElement(PostCard, { post, posts: [post], setPosts: () => {} }),
    "/",
  );
  assert.ok(html.includes("Save</button>"));
  assert.ok(html.includes("Comment"));
  assert.ok(html.includes("A real post"));
});

test("Reels keeps upload controls closed until the create action", () => {
  const html = render(createElement(AppRoutes), "/reels");
  assert.ok(html.includes("Create reel"));
  assert.ok(html.includes('aria-expanded="false"'));
  assert.ok(!html.includes('aria-label="Choose reel video"'));
});

test("Reel player preserves native playback controls and scopes delete to the owner", async () => {
  const { default: ReelPlayer } = await server.ssrLoadModule(
    "/src/pages/reels/ui/ReelPlayer.jsx",
  );
  const reel = {
    _id: "507f1f77bcf86cd799439012",
    user,
    caption: "An afternoon in the mountains",
    video: "/uploads/reels/test.mp4",
    likes: [],
    createdAt: "2026-12-14T12:00:00Z",
  };
  const props = {
    reel,
    currentUserId: user._id,
    page: 1,
    busy: false,
    onLike: () => {},
    onDelete: () => {},
  };
  const own = render(createElement(ReelPlayer, props), "/reels");
  assert.ok(own.includes('controls=""'));
  assert.ok(own.includes('aria-label="Unmute reel"'));
  assert.ok(own.includes('aria-label="Copy video link"'));
  assert.ok(own.includes('aria-label="Delete your reel"'));
  assert.ok(own.includes("An afternoon in the mountains"));
  const other = render(
    createElement(ReelPlayer, {
      ...props,
      currentUserId: "507f1f77bcf86cd799439099",
    }),
    "/reels",
  );
  assert.ok(!other.includes('aria-label="Delete your reel"'));
});
