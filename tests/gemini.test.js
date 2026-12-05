import test from "node:test";
import assert from "node:assert/strict";
import { geminiJson } from "../services/gemini.js";

test("Gemini credentials are sent in the request header, never the URL", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousModel = process.env.GEMINI_MODEL;
  const previousFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "test-key-not-a-real-credential";
  process.env.GEMINI_MODEL = "gemini-test-model";
  let capturedUrl;
  let capturedOptions;
  globalThis.fetch = async (url, options) => {
    capturedUrl = url;
    capturedOptions = options;
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: "{\"ok\":true}" }] } }],
    }), { status: 200 });
  };

  try {
    assert.deepEqual(await geminiJson({ system: "system", user: "facts" }), { ok: true });
    assert.equal(capturedUrl, "https://generativelanguage.googleapis.com/v1beta/models/gemini-test-model:generateContent");
    assert.equal(capturedOptions.headers["x-goog-api-key"], "test-key-not-a-real-credential");
    assert.equal(new URL(capturedUrl).search, "");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
    if (previousModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = previousModel;
  }
});
