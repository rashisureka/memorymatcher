import test from "node:test";
import assert from "node:assert/strict";
import { listLiveCricketMatches } from "../services/sportmonks.js";

function fixture(id, startingAt, live = false) {
  return {
    id,
    localteam_id: 1,
    visitorteam_id: 2,
    localteam: { id: 1, name: "India", code: "IND" },
    visitorteam: { id: 2, name: "Australia", code: "AUS" },
    league: { name: "International T20" },
    type: "T20I",
    status: live ? "1st Innings" : "NS",
    starting_at: startingAt,
    live,
    runs: live ? [
      { team_id: 1, inning: 1, score: 82, wickets: 2, overs: 9.4 },
    ] : [],
  };
}

test("SportMonks live feed normalizes live scores and upcoming fixtures", async () => {
  const calls = [];
  const fetchImpl = async (input) => {
    const url = new URL(input);
    calls.push(url);
    const data = url.pathname.endsWith("/livescores")
      ? [fixture(101, "2026-12-05T15:00:00Z", true)]
      : [
        fixture(101, "2026-12-05T15:00:00Z", true),
        fixture(102, "2026-12-06T15:00:00Z"),
        fixture(103, "2026-12-04T15:00:00Z"),
      ];
    return { ok: true, status: 200, json: async () => ({ data }) };
  };

  const result = await listLiveCricketMatches({
    apiToken: "test-token",
    fetchImpl,
    now: new Date("2026-12-05T12:00:00Z"),
  });

  assert.equal(result.matches.length, 2);
  assert.equal(result.matches[0].isLive, true);
  assert.equal(result.matches[0].teamA.name, "India");
  assert.equal(result.matches[0].teamA.score.runs, 82);
  assert.equal(result.matches[0].teamA.score.wickets, 2);
  assert.equal(result.matches[1].id, "102");
  assert.equal(result.matches[1].isLive, false);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((url) => url.searchParams.get("api_token") === "test-token"));
  assert.ok(calls.every((url) => url.searchParams.get("include").includes("localteam")));
  assert.ok(calls.some((url) => url.searchParams.has("filter[starts_between]")));
});

test("SportMonks failures do not expose the API token", async () => {
  await assert.rejects(
    listLiveCricketMatches({
      apiToken: "sensitive-test-token",
      fetchImpl: async () => ({ ok: false, status: 401 }),
      now: new Date("2026-12-05T12:00:00Z"),
    }),
    (error) => {
      assert.equal(error.status, 502);
      assert.doesNotMatch(error.message, /sensitive-test-token/);
      return true;
    },
  );
});
