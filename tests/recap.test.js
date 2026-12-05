import test from "node:test";
import assert from "node:assert/strict";
import { buildIndiaAustraliaDemo, SHOWCASE } from "../data/buildDemoMatch.js";
import { generateRecap, structuredRecapSchema } from "../services/ai.js";
import { buildFacts } from "../services/facts.js";
import { writeStructuredRecap } from "../services/fallback.js";
import { sequenceAtLegalBalls } from "../services/stats.js";

const demo = buildIndiaAustraliaDemo();

function factsFor(players = ["Virat Kohli", "Unavailable batter"]) {
  return buildFacts({
    ...demo,
    leftSequence: sequenceAtLegalBalls(demo.events, SHOWCASE.leaveLegalBalls),
    returnSequence: sequenceAtLegalBalls(demo.events, SHOWCASE.returnLegalBalls),
    preferences: { sport: "cricket", fanLevel: "beginner", recapStyle: "detailed", team: "India", players },
    displayName: "Riley",
  });
}

test("structured demo recap validates and grounds moments and favourite-player records", () => {
  const facts = factsFor();
  const recap = structuredRecapSchema.parse(writeStructuredRecap(facts));
  const missedSequences = new Set(facts.gapEvents.map((event) => event.sequence));

  assert.ok(recap.short_summary.length > 20);
  assert.ok(recap.detailed_summary.length > 20);
  assert.ok(recap.deep_dive.includes("Ball-by-ball sequence"));
  assert.ok(recap.key_moments.every((moment) => missedSequences.has(moment.sequence)));
  assert.deepEqual(recap.favourite_player_insights.map((item) => item.player), ["Virat Kohli", "Unavailable batter"]);
  assert.match(recap.favourite_player_insights[1].insight, /unavailable/);
  assert.match(recap.momentum_analysis, /interpretation/);
});

test("recap returns the selected summary mode and a labelled demo fallback without Gemini", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const facts = factsFor();
    const result = await generateRecap({ facts, length: "deep-dive" });
    assert.equal(result.source, "fallback");
    assert.equal(result.selectedMode, "deep-dive");
    assert.equal(result.recap.text, result.deep_dive);
    assert.equal(result.missedEventCount, result.timeline.length);
    assert.equal(result.key_moments.every((moment) => facts.gapEvents.some((event) => event.sequence === moment.sequence)), true);
    assert.match(result.notice, /Live AI is not configured/);
  } finally {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});

test("Gemini key moments must reference missed sequences or fall back to demo writing", async () => {
  const facts = factsFor(["Virat Kohli"]);
  const validOutput = writeStructuredRecap(facts);
  const previousKey = process.env.GEMINI_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "test-key";
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(validOutput) }] } }],
    }), { status: 200 });
    const accepted = await generateRecap({ facts, length: "30s" });
    assert.equal(accepted.source, "gemini");

    const invalidOutput = {
      ...validOutput,
      key_moments: [{ sequence: 999999, analysis: "This sequence is not in the missed events." }],
    };
    globalThis.fetch = async () => new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(invalidOutput) }] } }],
    }), { status: 200 });
    const rejected = await generateRecap({ facts, length: "30s" });
    assert.equal(rejected.source, "fallback");
    assert.match(rejected.notice, /model request failed/);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});

test("sequence-based recap accepts a non-legal event as a leave checkpoint", () => {
  const nonLegalEvent = demo.events.find((event) => !event.isLegalBall && event.sequence > 1);
  assert.ok(nonLegalEvent, "demo feed includes a non-legal event");
  const previousEvent = [...demo.events].reverse().find((event) => event.sequence < nonLegalEvent.sequence);
  assert.ok(previousEvent, "non-legal event has a prior checkpoint");

  const facts = buildFacts({
    ...demo,
    leftSequence: previousEvent.sequence,
    returnSequence: nonLegalEvent.sequence,
    preferences: { sport: "cricket", fanLevel: "casual", recapStyle: "quick", team: "India", players: [] },
    displayName: "Riley",
  });
  assert.equal(facts.gapEvents.at(-1).sequence, nonLegalEvent.sequence);
});
