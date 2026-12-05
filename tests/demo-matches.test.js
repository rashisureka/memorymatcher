import test from "node:test";
import assert from "node:assert/strict";
import { getDemoMatch, listDemoMatches } from "../data/demoMatches.js";

test("the dashboard catalog has the requested simulated fixtures", () => {
  const matches = listDemoMatches();
  assert.deepEqual(matches.map((match) => [match.teamA.name, match.teamB.name]), [
    ["India", "Australia"],
    ["England", "South Africa"],
    ["Pakistan", "New Zealand"],
  ]);
  assert.ok(matches.every((match) => match.isDemo && match.statusLabel === "SIMULATED SNAPSHOT"));
  assert.equal(matches[0].score.runs, 126);
  assert.equal(matches[0].score.wickets, 4);
  assert.equal(matches[0].score.overs, "15.0");
  assert.equal(matches[0].trackingAvailable, true);
});

test("summary-only fixtures do not pretend to have delivery feeds", () => {
  const match = getDemoMatch("demo-eng-sa");
  assert.equal(match.trackingAvailable, false);
  assert.deepEqual(match.events, []);
  assert.match(match.match.note, /simulated scoreboard snapshot only/i);
  assert.equal(match.match.score.legalBalls, 110);
  assert.equal(match.match.score.overs, "18.2");
});

test("unknown demo match ids are rejected by the catalog lookup", () => {
  assert.equal(getDemoMatch("not-a-match"), null);
});
