const { test } = require("node:test");
const assert = require("node:assert/strict");
const { askAI } = require("../utils/openaiAssistant");

test("OpenAI integration sends only supplied messages and parses Responses output", async (t) => {
  const input = [{ role: "user", content: "Draft a project introduction" }];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    const payload = JSON.parse(options.body);
    assert.deepEqual(payload.input, input);
    assert.equal(payload.store, false);
    assert.ok(payload.max_output_tokens <= 2000);
    assert.ok(!payload.tools);
    return {
      ok: true,
      json: async () => ({
        output: [
          { type: "reasoning" },
          {
            type: "message",
            content: [
              { type: "output_text", text: "Introducing my new project…" },
            ],
          },
        ],
      }),
    };
  });
  assert.equal(await askAI(input), "Introducing my new project…");
});
test("OpenAI provider failures do not expose keys or provider error details", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 401 }));
  await assert.rejects(
    askAI([]),
    (error) => error.statusCode === 502 && !error.message.includes("Bearer"),
  );
});
test("OpenAI rate limits and connection failures are actionable", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 429 }));
  await assert.rejects(askAI([]), (error) => error.statusCode === 503);
  t.mock.method(globalThis, "fetch", async () => {
    throw new Error("timeout");
  });
  await assert.rejects(askAI([]), (error) => error.statusCode === 502);
});
