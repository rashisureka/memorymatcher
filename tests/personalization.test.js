import test from "node:test";
import assert from "node:assert/strict";
import { buildIndiaAustraliaDemo, SHOWCASE } from "../data/buildDemoMatch.js";
import { buildFacts, slimFacts } from "../services/facts.js";
import { writeRecap } from "../services/fallback.js";
import { sequenceAtLegalBalls } from "../services/stats.js";

const demo = buildIndiaAustraliaDemo();

function fanFacts({ fanLevel, recapStyle, players }) {
  return buildFacts({
    ...demo,
    leftSequence: sequenceAtLegalBalls(demo.events, SHOWCASE.leaveLegalBalls),
    returnSequence: sequenceAtLegalBalls(demo.events, SHOWCASE.returnLegalBalls),
    preferences: { sport: "cricket", fanLevel, recapStyle, team: "India", players },
    displayName: "Riley",
  });
}

test("beginner recaps explain cricket terms and include a followed player's available stats", () => {
  const facts = fanFacts({ fanLevel: "beginner", recapStyle: "detailed", players: ["Virat Kohli"] });
  const recap = writeRecap(facts, "1m");

  assert.match(recap, /An over is six legal balls/);
  assert.match(recap, /Virat Kohli is on 45 off 35/);
  assert.equal(facts.focus.isFavourite, true);
  assert.equal(slimFacts(facts).fan.sport, "cricket");
});

test("expert tactical recaps include phase analysis and find an available favourite", () => {
  const facts = fanFacts({ fanLevel: "expert", recapStyle: "tactical", players: ["Unavailable batter", "Pat Cummins"] });
  const recap = writeRecap(facts, "1m");

  assert.match(recap, /so the scoring .* while wickets fell/);
  assert.equal(facts.focus.name, "Pat Cummins");
  assert.equal(facts.focus.mode, "bowling");
});
