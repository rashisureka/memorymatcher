import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "match-memory-api-"));
const previousDataDirectory = process.env.MATCH_MEMORY_DATA_DIR;
const previousGeminiKey = process.env.GEMINI_API_KEY;
const previousSportMonksToken = process.env.SPORTMONKS_CRICKET_API_TOKEN;
process.env.MATCH_MEMORY_DATA_DIR = temporaryDirectory;
process.env.GEMINI_API_KEY = "";
process.env.SPORTMONKS_CRICKET_API_TOKEN = "";
const { default: app } = await import("../server/index.js");

let server;
let baseUrl;

async function startServer() {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}

async function stopServer() {
  if (!server?.listening) return;
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function request(route, method = "GET", body) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    response,
    payload: response.status === 204 ? null : await response.json(),
  };
}

test("API journey persists preferences, leave/return checkpoints, recaps, and bookmarks", async (context) => {
  context.after(async () => {
    await stopServer();
    await rm(temporaryDirectory, { recursive: true, force: true });
    if (previousDataDirectory === undefined) delete process.env.MATCH_MEMORY_DATA_DIR;
    else process.env.MATCH_MEMORY_DATA_DIR = previousDataDirectory;
    if (previousGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousGeminiKey;
    if (previousSportMonksToken === undefined) delete process.env.SPORTMONKS_CRICKET_API_TOKEN;
    else process.env.SPORTMONKS_CRICKET_API_TOKEN = previousSportMonksToken;
  });

  await startServer();

  const health = await request("/api/health");
  assert.equal(health.response.status, 200);
  assert.equal(health.payload.status, "ok");
  assert.equal(health.payload.aiConfigured, false);
  assert.equal(health.payload.liveDataConfigured, false);

  const liveMatches = await request("/api/live-matches");
  assert.equal(liveMatches.response.status, 503);
  assert.equal(liveMatches.payload.configured, false);
  assert.deepEqual(liveMatches.payload.matches, []);

  const catalog = await request("/api/matches");
  assert.equal(catalog.payload.matches.length, 3);
  const match = await request("/api/matches/demo-ind-aus");
  assert.equal(match.response.status, 200);
  const eventFeed = await request("/api/matches/demo-ind-aus/events");
  assert.ok(eventFeed.payload.events.length > 120);
  assert.equal(eventFeed.payload.events[0].sequence, 1);
  const summaryFeed = await request("/api/matches/demo-eng-sa/events");
  assert.equal(summaryFeed.response.status, 409);
  const summarySession = await request("/api/match-sessions/demo-eng-sa/start", "POST");
  assert.equal(summarySession.response.status, 409);

  const profileUpdate = await request("/api/profile", "PUT", {
    displayName: "Integration Fan",
    sport: "cricket",
    fanLevel: "beginner",
    recapStyle: "detailed",
    team: "India",
    players: ["Virat Kohli"],
  });
  assert.equal(profileUpdate.response.status, 200);
  await stopServer();
  await startServer();
  const savedProfile = await request("/api/profile");
  assert.equal(savedProfile.payload.displayName, "Integration Fan");
  assert.equal(savedProfile.payload.players[0], "Virat Kohli");

  const startedSession = await request("/api/match-sessions/demo-ind-aus/start", "POST");
  assert.equal(startedSession.response.status, 201);
  assert.equal(startedSession.payload.session.isAway, false);
  await stopServer();
  await startServer();
  const initialTracking = await request("/api/match-tracking/demo-ind-aus");
  assert.equal(initialTracking.payload.tracking.board.runs, 82);
  assert.equal(initialTracking.payload.tracking.board.wickets, 1);
  const leaveSequence = initialTracking.payload.tracking.currentSequence;
  const steppedAway = await request("/api/match-tracking/demo-ind-aus/step-away", "POST", {
    lastViewedSequence: leaveSequence,
  });
  assert.equal(steppedAway.response.status, 200);
  assert.equal(steppedAway.payload.session.lastViewedSequence, leaveSequence);
  await stopServer();
  await startServer();
  const resumedBeforeReturn = await request("/api/match-tracking/demo-ind-aus");
  assert.equal(resumedBeforeReturn.payload.session.isAway, true);
  assert.equal(resumedBeforeReturn.payload.session.lastViewedSequence, leaveSequence);

  const returned = await request("/api/match-tracking/demo-ind-aus/return", "POST");
  assert.equal(returned.response.status, 200);
  assert.equal(returned.payload.missed.score.before, "82/1");
  assert.equal(returned.payload.missed.score.after, "126/4");
  assert.equal(returned.payload.missed.score.runsAdded, 44);
  assert.equal(returned.payload.missed.score.wicketsLost, 3);
  assert.ok(returned.payload.missed.eventCount > 36);
  const returnSequence = returned.payload.session.returnSequence;

  const recap = await request("/api/recap", "POST", {
    mode: "30s",
    leftSequence: leaveSequence,
    returnSequence,
  });
  assert.equal(recap.response.status, 200);
  assert.equal(recap.payload.source, "fallback");
  assert.equal(recap.payload.selectedMode, "30s");
  assert.equal(recap.payload.sequenceInterval.leftSequence, leaveSequence);
  assert.ok(recap.payload.id);
  const oneMinuteRecap = await request("/api/recap", "POST", {
    mode: "1m",
    leftSequence: leaveSequence,
    returnSequence,
  });
  assert.equal(oneMinuteRecap.payload.selectedMode, "1m");
  await stopServer();
  await startServer();
  const recapHistory = await request(`/api/recaps?leftSequence=${leaveSequence}&returnSequence=${returnSequence}`);
  assert.ok(recapHistory.payload.recaps.some((item) => item.id === oneMinuteRecap.payload.id));
  const savedRecap = await request(`/api/recaps/${oneMinuteRecap.payload.id}`);
  assert.equal(savedRecap.payload.selectedMode, "1m");

  const butterfly = await request("/api/butterfly-effect", "POST", {
    leftSequence: leaveSequence,
    returnSequence,
  });
  assert.equal(butterfly.response.status, 200);
  assert.ok(butterfly.payload.moments.length > 0);
  const turningPoint = butterfly.payload.moments.find((moment) => moment.category === "wicket");
  assert.ok(turningPoint);
  const scenario = await request("/api/butterfly-effect/scenario", "POST", {
    candidateId: turningPoint.id,
    leftSequence: leaveSequence,
    returnSequence,
  });
  assert.equal(scenario.response.status, 200);
  assert.match(scenario.payload.hypothetical.narrative, /hypothetical/i);
  assert.doesNotMatch(scenario.payload.hypothetical.narrative, /\b\d{1,3}\/\d{1,2}\b/);

  const whatsNext = await request("/api/whats-next", "POST", {
    leftSequence: leaveSequence,
    returnSequence,
  });
  assert.equal(whatsNext.response.status, 200);
  assert.equal(whatsNext.payload.situations.length, 3);

  const addedBookmark = await request("/api/bookmarks", "POST", {
    matchId: "demo-ind-aus",
    sequence: turningPoint.sequence,
  });
  assert.equal(addedBookmark.response.status, 201);
  await stopServer();
  await startServer();
  const memory = await request("/api/memory");
  assert.equal(memory.payload.recaps.length, 2);
  assert.equal(memory.payload.bookmarks.length, 1);
  assert.equal(memory.payload.bookmarks[0].sequence, turningPoint.sequence);
  const removedBookmark = await request(`/api/bookmarks/${addedBookmark.payload.bookmark.id}`, "DELETE");
  assert.equal(removedBookmark.response.status, 204);
  const emptyBookmarks = await request("/api/bookmarks");
  assert.equal(emptyBookmarks.payload.bookmarks.length, 0);

  const invalidProfile = await request("/api/profile", "PUT", {
    displayName: "Invalid",
    sport: "cricket",
    fanLevel: "casual",
    recapStyle: "quick",
    team: "Not a team",
    players: [],
  });
  assert.equal(invalidProfile.response.status, 400);
  const unknownApi = await request("/api/unknown");
  assert.equal(unknownApi.response.status, 404);
  assert.ok(unknownApi.payload.error);
});
