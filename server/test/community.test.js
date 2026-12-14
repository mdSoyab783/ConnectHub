const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const net = require("node:net");
const path = require("node:path");
const User = require("../models/User");
const Post = require("../models/Post");
const Notification = require("../models/Notification");
const { SavedPost } = require("../models/Community");

describe(
  "Sidebar features with MongoDB",
  { skip: !process.env.TEST_MONGO_URI },
  () => {
    let child, base, owner, other, outsider, post, privatePost;
    const request = async (
      endpoint,
      { token = owner?.token, body, method = "GET" } = {},
    ) => {
      const response = await fetch(base + endpoint, {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      return { ...(await response.json()), status: response.status };
    };
    before(async () => {
      const uri = new URL(process.env.TEST_MONGO_URI);
      assert.ok(
        ["127.0.0.1", "localhost", "mongo"].includes(uri.hostname),
        "Integration tests only use a local MongoDB",
      );
      uri.pathname = `/connecthub_test_${randomUUID().replaceAll("-", "")}`;
      await mongoose.connect(uri.toString());
      await SavedPost.init();
      const port = await new Promise((resolve, reject) => {
        const server = net.createServer();
        server.on("error", reject);
        server.listen(0, "127.0.0.1", () => {
          const port = server.address().port;
          server.close(() => resolve(port));
        });
      });
      base = `http://127.0.0.1:${port}/api`;
      child = spawn(process.execPath, ["server.js"], {
        cwd: path.join(__dirname, ".."),
        stdio: "ignore",
        env: {
          ...process.env,
          NODE_ENV: "test",
          PORT: String(port),
          MONGO_URI: uri.toString(),
          JWT_SECRET: randomUUID(),
          OPENAI_API_KEY: "",
          CLOUDINARY_CLOUD_NAME: "",
          CLOUDINARY_API_KEY: "",
          CLOUDINARY_API_SECRET: "",
        },
      });
      let ready = false;
      for (let i = 0; i < 100; i++) {
        try {
          if ((await fetch(base + "/health")).ok) {
            ready = true;
            break;
          }
        } catch {
          /* waiting for startup */
        }
        if (child.exitCode !== null) break;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      assert.ok(ready, "API must start against the temporary database");
      owner = await request("/auth/register", {
        token: null,
        method: "POST",
        body: {
          fullName: "Feature Owner",
          username: "feature_owner",
          email: "owner@example.com",
          password: "test-only-password",
        },
      });
      other = await request("/auth/register", {
        token: null,
        method: "POST",
        body: {
          fullName: "Other User",
          username: "other_user",
          email: "other@example.com",
          password: "test-only-password",
        },
      });
      outsider = await request("/auth/register", {
        token: null,
        method: "POST",
        body: {
          fullName: "Outside User",
          username: "outside_user",
          email: "outside@example.com",
          password: "test-only-password",
        },
      });
      assert.equal(owner.status, 201);
      assert.equal(other.status, 201);
      post = await Post.create({
        user: owner.user._id,
        caption: "Save this post",
      });
      privatePost = await Post.create({
        user: owner.user._id,
        caption: "Private",
        visibility: "private",
      });
    });
    after(async () => {
      if (child && child.exitCode === null)
        await new Promise((resolve) => {
          child.once("exit", resolve);
          child.kill();
        });
      if (mongoose.connection.readyState === 1)
        await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });

    it("rejects unauthenticated access to every feature API", async () => {
      for (const endpoint of [
        "/friends",
        "/dashboard",
        "/saved",
        "/memories",
        "/groups",
        "/reels",
        "/marketplace",
        "/ai/status",
      ])
        assert.equal(
          (await request(endpoint, { token: null })).status,
          401,
          endpoint,
        );
    });
    it("supports follow, friend filters and search without exposing passwords or emails", async () => {
      assert.equal(
        (await request(`/users/${other.user._id}/follow`, { method: "PUT" }))
          .status,
        200,
      );
      const following = await request("/friends?tab=following&q=other");
      assert.equal(following.users.length, 1);
      assert.equal(following.users[0].isFollowing, true);
      assert.equal("email" in following.users[0], false);
      assert.equal("password" in following.users[0], false);
      assert.equal(
        (await request("/friends?tab=followers", { token: other.token }))
          .users[0]._id,
        owner.user._id,
      );
      assert.equal((await request("/friends?tab=invalid")).status, 400);
      assert.equal(
        (await request(`/users/${other.user._id}/unfollow`, { method: "PUT" }))
          .status,
        200,
      );
    });
    it("saves idempotently, scopes collections to users and excludes private/deleted posts", async () => {
      const endpoint = `/saved/${post._id}`;
      assert.equal((await request(endpoint, { method: "PUT" })).isSaved, true);
      await request(endpoint, { method: "PUT" });
      assert.equal((await request("/saved")).total, 1);
      assert.equal((await request("/saved", { token: other.token })).total, 0);
      assert.equal(
        (
          await request(`/saved/${privatePost._id}`, {
            token: other.token,
            method: "PUT",
          })
        ).status,
        404,
      );
      assert.equal(
        (await request("/saved/not-an-id", { method: "PUT" })).status,
        400,
      );
      const stale = new mongoose.Types.ObjectId();
      await SavedPost.create({ user: owner.user._id, post: stale });
      assert.equal((await request("/saved")).total, 1);
      assert.equal(
        (await request(endpoint, { method: "DELETE" })).isSaved,
        false,
      );
      assert.equal((await request("/saved")).total, 0);
    });
    it("does not expose private posts through feed, profile or detail reads", async () => {
      assert.equal(
        (await request(`/posts/${privatePost._id}`, { token: other.token }))
          .status,
        404,
      );
      assert.equal(
        (await request(`/posts/${privatePost._id}`, { token: null })).status,
        404,
      );
      assert.equal((await request(`/posts/${privatePost._id}`)).status, 200);
      for (const endpoint of ["/posts", `/posts/user/${owner.user._id}`]) {
        const result = await request(endpoint, { token: other.token });
        assert.ok(result.posts.every((p) => p._id !== String(privatePost._id)));
      }
      assert.equal(
        (
          await request(`/posts/${privatePost._id}/like`, {
            token: other.token,
            method: "PUT",
          })
        ).status,
        404,
      );
      assert.equal(
        (await request(`/comments/${privatePost._id}`, { token: other.token }))
          .status,
        404,
      );
      assert.equal(
        (
          await request(`/comments/${privatePost._id}`, {
            token: other.token,
            method: "POST",
            body: { text: "Not allowed" },
          })
        ).status,
        404,
      );
    });
    it("returns only the current user's anniversary memories from previous years", async () => {
      const date = new Date();
      date.setUTCFullYear(date.getUTCFullYear() - 1);
      await Post.create({
        user: owner.user._id,
        caption: "Anniversary",
        createdAt: date,
      });
      await Post.create({
        user: other.user._id,
        caption: "Not yours",
        createdAt: date,
      });
      const result = await request("/memories");
      assert.equal(result.posts.length, 1);
      assert.equal(result.posts[0].caption, "Anniversary");
    });
    it("enforces group membership, idempotent joins and owner-only deletion", async () => {
      const created = await request("/groups", {
        method: "POST",
        body: { name: "Test group", description: "A community" },
      });
      assert.equal(created.status, 201);
      const id = created.group._id;
      assert.equal(
        (await request(`/groups/${id}/posts`, { token: other.token })).status,
        403,
      );
      assert.equal(
        (
          await request(`/groups/${id}/posts`, {
            token: other.token,
            method: "POST",
            body: { text: "Blocked" },
          })
        ).status,
        403,
      );
      await request(`/groups/${id}/membership`, {
        token: other.token,
        method: "PUT",
      });
      assert.equal(
        (
          await request(`/groups/${id}/membership`, {
            token: other.token,
            method: "PUT",
          })
        ).group.memberCount,
        2,
      );
      assert.equal(
        (
          await request(`/groups/${id}/posts`, {
            token: other.token,
            method: "POST",
            body: { text: "Hello group" },
          })
        ).status,
        201,
      );
      assert.equal(
        (await request(`/groups/${id}/posts`)).posts[0].text,
        "Hello group",
      );
      assert.equal(
        (
          await request(`/groups/${id}`, {
            token: other.token,
            method: "DELETE",
          })
        ).status,
        404,
      );
      assert.equal(
        (await request(`/groups/${id}/membership`, { method: "DELETE" }))
          .status,
        400,
      );
      await request(`/groups/${id}/membership`, {
        token: other.token,
        method: "DELETE",
      });
      assert.equal(
        (await request(`/groups/${id}/posts`, { token: other.token })).status,
        403,
      );
      assert.equal(
        (await request(`/groups/${id}`, { method: "DELETE" })).status,
        200,
      );
    });
    it("creates listings, validates prices and prevents other users from changing them", async () => {
      const body = {
        title: "Test bicycle",
        description: "Good condition",
        price: 2500,
        currency: "NPR",
        location: "Kathmandu",
      };
      const created = await request("/marketplace", { method: "POST", body });
      assert.equal(created.status, 201);
      const id = created.listing._id;
      assert.equal(
        (
          await request("/marketplace", {
            method: "POST",
            body: { ...body, price: -1 },
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await request("/marketplace", {
            method: "POST",
            body: { ...body, image: "javascript:alert(1)" },
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await request(`/marketplace/${id}`, {
            token: other.token,
            method: "PATCH",
            body: { status: "sold" },
          })
        ).status,
        404,
      );
      assert.equal(
        (
          await request(`/marketplace/${id}`, {
            token: other.token,
            method: "DELETE",
          })
        ).status,
        404,
      );
      assert.equal(
        (
          await request(`/marketplace/${id}`, {
            method: "PATCH",
            body: { status: "sold" },
          })
        ).listing.status,
        "sold",
      );
      assert.equal((await request("/marketplace?q=bicycle")).total, 0);
      assert.equal((await request("/marketplace?mine=true")).total, 1);
      await request(`/marketplace/${id}`, { method: "DELETE" });
    });
    it("validates video uploads, persists media, and protects reel deletion", async () => {
      const upload = async (bytes, mime) => {
        const form = new FormData();
        form.append("caption", "Test reel");
        form.append("video", new Blob([bytes], { type: mime }), "test.mp4");
        const result = await fetch(base + "/reels", {
          method: "POST",
          headers: { Authorization: `Bearer ${owner.token}` },
          body: form,
        });
        return { status: result.status, ...(await result.json()) };
      };
      assert.equal((await upload("not a video", "video/mp4")).status, 400);
      const bytes = Buffer.from(
        "00000018667479706d703432000000006d70343269736f6d",
        "hex",
      );
      const created = await upload(bytes, "video/mp4");
      assert.equal(created.status, 201);
      const id = created.reel._id;
      const media = await fetch(base.replace("/api", "") + created.reel.video);
      assert.equal(media.status, 200);
      assert.deepEqual(Buffer.from(await media.arrayBuffer()), bytes);
      await request(`/reels/${id}/like`, {
        token: other.token,
        method: "PUT",
        body: { liked: true },
      });
      assert.equal(
        (
          await request(`/reels/${id}/like`, {
            token: other.token,
            method: "PUT",
            body: { liked: true },
          })
        ).reel.likes.length,
        1,
      );
      assert.equal(
        (
          await request(`/reels/${id}`, {
            token: other.token,
            method: "DELETE",
          })
        ).status,
        404,
      );
      assert.equal(
        (await request(`/reels/${id}`, { method: "DELETE" })).status,
        200,
      );
    });
    it("clears optional profile fields and rejects invalid profile data", async () => {
      assert.equal(
        (
          await request("/users/profile", {
            method: "PUT",
            body: { bio: "Temporary" },
          })
        ).status,
        200,
      );
      assert.equal(
        (await request("/users/profile", { method: "PUT", body: { bio: "" } }))
          .user.bio,
        "",
      );
      assert.equal(
        (
          await request("/users/profile", {
            method: "PUT",
            body: { fullName: 123 },
          })
        ).status,
        400,
      );
    });
    it("limits chat reads, sends, reactions, seen state and forwarding to conversation members", async () => {
      const conversation = await request("/conversations", {
        method: "POST",
        body: { receiverId: other.user._id },
      });
      assert.equal(conversation.status, 200);
      const id = conversation.conversation._id;
      const message = await request("/messages", {
        method: "POST",
        body: { conversationId: id, text: "Private message" },
      });
      assert.equal(message.status, 201);
      const messageId = message.message._id;
      assert.equal(
        (await request(`/messages/${id}`, { token: other.token })).messages
          .length,
        1,
      );
      for (const [endpoint, method, body] of [
        [`/messages/${id}`, "GET"],
        ["/messages", "POST", { conversationId: id, text: "Unauthorized" }],
        [`/messages/seen/${id}`, "PUT"],
        [`/messages/react/${messageId}`, "POST", { emoji: "♥" }],
        [
          `/messages/forward/${messageId}`,
          "POST",
          { targetConversationId: id },
        ],
      ]) {
        assert.equal(
          (await request(endpoint, { token: outsider.token, method, body }))
            .status,
          403,
          endpoint,
        );
      }
      const notifications = await request("/notifications", {
        token: other.token,
      });
      assert.ok(
        notifications.notifications.some(
          (n) => n.type === "message" && n.conversation === id,
        ),
      );
    });
    it("authenticates sockets and rejects joining an unrelated conversation", async () => {
      const sockets = [];
      const connect = async (token) => {
        const socket = new WebSocket(
          base
            .replace("http:", "ws:")
            .replace("/api", "/socket.io/?EIO=4&transport=websocket"),
        );
        sockets.push(socket);
        const packets = [];
        socket.addEventListener("message", (event) => {
          const packet = String(event.data);
          packets.push(packet);
          if (packet.startsWith("0"))
            socket.send("40" + JSON.stringify({ token }));
          if (packet === "2") socket.send("3");
        });
        const wait = async (prefix) => {
          for (let i = 0; i < 100; i++) {
            const packet = packets.find((p) => p.startsWith(prefix));
            if (packet) return packet;
            await new Promise((resolve) => setTimeout(resolve, 10));
          }
          throw new Error(`Socket packet ${prefix} was not received`);
        };
        return { socket, wait };
      };
      try {
        const invalid = await connect("invalid-token");
        assert.match(await invalid.wait("44"), /Authentication required/);
        const conversation = await request("/conversations", {
          method: "POST",
          body: { receiverId: other.user._id },
        });
        const id = conversation.conversation._id;
        const member = await connect(owner.token);
        await member.wait("40");
        member.socket.send("421" + JSON.stringify(["joinConversation", id]));
        assert.equal(
          JSON.parse((await member.wait("431")).slice(3))[0].success,
          true,
        );
        const stranger = await connect(outsider.token);
        await stranger.wait("40");
        stranger.socket.send("421" + JSON.stringify(["joinConversation", id]));
        assert.equal(
          JSON.parse((await stranger.wait("431")).slice(3))[0].success,
          false,
        );
        // Malformed typing payloads must not crash the server.
        member.socket.send('42["typing",null]');
        assert.equal((await request("/health")).status, 200);
      } finally {
        for (const socket of sockets) socket.close();
      }
    });
    it("only lets notification recipients mark notifications read", async () => {
      const notification = await Notification.create({
        recipient: owner.user._id,
        sender: other.user._id,
        type: "follow",
      });
      assert.equal(
        (
          await request(`/notifications/${notification._id}/read`, {
            token: other.token,
            method: "PUT",
          })
        ).status,
        404,
      );
      assert.equal(
        (
          await request(`/notifications/${notification._id}/read`, {
            method: "PUT",
          })
        ).notification.isRead,
        true,
      );
    });
    it("returns real dashboard counts and honest AI configuration errors", async () => {
      const result = await request("/dashboard");
      assert.equal(result.stats.posts, 3);
      assert.equal(result.stats.groups, 0);
      assert.equal((await request("/ai/status")).configured, false);
      assert.equal(
        (await request("/ai/chat", { method: "POST", body: { message: "Hi" } }))
          .status,
        503,
      );
      assert.equal(
        (await request("/ai/chat", { method: "POST", body: { message: " " } }))
          .status,
        400,
      );
    });
  },
);
