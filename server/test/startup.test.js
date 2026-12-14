const assert = require("node:assert/strict");
const { test } = require("node:test");
const http = require("node:http");
const dotenv = require("dotenv");
const cloudinary = require("cloudinary").v2;

test("load environment before Cloudinary and wait for MongoDB before listening", async (t) => {
  let environmentLoaded = false;
  let cloudinaryConfigured = false;
  let listening = false;
  let resolveDatabase;
  const databaseReady = new Promise((resolve) => { resolveDatabase = resolve; });

  // Do not read local credentials, connect to a database, or bind a real port.
  t.mock.method(dotenv, "config", () => {
    environmentLoaded = true;
    return { parsed: {} };
  });
  t.mock.method(cloudinary, "config", () => {
    assert.equal(environmentLoaded, true);
    cloudinaryConfigured = true;
  });
  t.mock.method(http.Server.prototype, "listen", function () {
    listening = true;
    return this;
  });

  const databaseModule = require.resolve("../config/db");
  require(databaseModule);
  const originalConnectDB = require.cache[databaseModule].exports;
  require.cache[databaseModule].exports = () => databaseReady;
  t.after(() => { require.cache[databaseModule].exports = originalConnectDB; });

  require("../server");
  assert.equal(cloudinaryConfigured, true);
  assert.equal(listening, false, "must not serve requests while MongoDB is connecting");

  resolveDatabase();
  await databaseReady;
  assert.equal(listening, true, "must start serving once MongoDB is connected");
});
