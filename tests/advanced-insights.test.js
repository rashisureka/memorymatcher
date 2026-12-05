import test from "node:test";
import assert from "node:assert/strict";
import { buildIndiaAustraliaDemo, SHOWCASE } from "../data/buildDemoMatch.js";
import {
  generateButterfly,
  generateButterflyScenario,
  generateWhatsNext,
} from "../services/ai.js";
import { buildFacts } from "../services/facts.js";
import {
  writeButterflyAnalysis,
  writeButterflyScenario,
  writeWhatsNext,
} from "../services/advancedFallback.js";
import { sequenceAtLegalBalls } from "../services/stats.js";

const demo = buildIndiaAustraliaDemo();

function factsFor(leftBalls = SHOWCASE.leaveLegalBalls, returnBalls = SHOWCASE.returnLegalBalls) {
  return buildFacts({
    ...demo,
    leftSequence: sequenceAtLegalBalls(demo.events, leftBalls),
    returnSequence: sequenceAtLegalBalls(demo.events, returnBalls),
    preferences: { sport: "cricket", fanLevel: "casual", recapStyle: "balanced", team: "India", players: ["Virat Kohli"] },
    displayName: "Riley",
  });
}

test("Butterfly Effect analyzes recorded turning points and labels the alternate path hypothetical", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const facts = factsFor();
    const result = await generateButterfly(facts);
    const missedSequences = new Set(facts.gapEvents.map((event) => event.sequence));
    const wicket = result.moments.find((moment) => moment.category === "wicket");

    assert.ok(wicket);
    assert.ok(result.moments.some((moment) => moment.category === "expensive-over"));
    assert.ok(result.moments.some((moment) => moment.category === "bowling-change"));
    assert.ok(result.moments.every((moment) => missedSequences.has(moment.sequence)));
    assert.match(wicket.factualSummary, /Virat Kohli/);
    assert.ok(wicket.whyImportant.length > 20);
    assert.ok(wicket.matchEffect.length > 20);
    assert.equal(wicket.beneficiary, facts.match.bowlingTeam);
    assert.ok(result.recordingGaps.some((item) => /dropped catch/.test(item)));

    const scenario = await generateButterflyScenario(facts, wicket.id);
    assert.match(scenario.hypothetical.narrative, /hypothetical/i);
    assert.match(scenario.disclaimer, /Hypothetical only/);
    assert.doesNotMatch(scenario.hypothetical.narrative, /\b\d{1,3}\/\d{1,2}\b/);
    await assert.rejects(() => generateButterflyScenario(facts, "not-a-recorded-event"), { status: 400 });
  } finally {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});

test("What's Next returns three data-grounded situations with feed-backed players", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const facts = factsFor();
    const result = await generateWhatsNext(facts);
    const playerNames = new Set([
      ...facts.batting.map((player) => player.name),
      ...facts.bowling.map((player) => player.name),
    ]);

    assert.equal(result.situations.length, 3);
    assert.deepEqual(result.situations.map((item) => item.id), ["crease-tempo", "bowling-response", "late-overs"]);
    assert.ok(result.situations.every((item) => item.whatToWatch && item.whyItMatters && item.context));
    assert.ok(result.situations.every((item) => item.relevantPlayers.every((name) => playerNames.has(name))));
    assert.match(result.situations[0].context, /126\/4/);
    assert.match(result.notice, /not outcome predictions/);
  } finally {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});

test("What's Next does not infer a chase after the supplied innings ends", () => {
  const lastEvent = demo.events.at(-1);
  const facts = buildFacts({
    ...demo,
    leftSequence: sequenceAtLegalBalls(demo.events, SHOWCASE.leaveLegalBalls),
    returnSequence: lastEvent.sequence,
    preferences: { sport: "cricket", fanLevel: "casual", recapStyle: "quick", team: "India", players: [] },
    displayName: "Riley",
  });
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  return generateWhatsNext(facts).then((result) => {
    assert.equal(result.situations.length, 3);
    assert.ok(result.situations.every((item) => /unavailable|future feed/i.test(item.context)));
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }, (error) => {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
    throw error;
  });
});

test("Gemini insights accept only event-backed candidates, hypothetical scenarios, and known players", async () => {
  const facts = factsFor();
  const previousKey = process.env.GEMINI_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "test-key";
  try {
    const outputs = [
      { moments: writeButterflyAnalysis(facts) },
      writeButterflyScenario(facts, facts.turningPoints.find((item) => item.category === "wicket")),
      { situations: writeWhatsNext(facts) },
    ];
    globalThis.fetch = async () => new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(outputs.shift()) }] } }],
    }), { status: 200 });

    assert.equal((await generateButterfly(facts)).source, "gemini");
    const wicket = facts.turningPoints.find((item) => item.category === "wicket");
    const scenario = await generateButterflyScenario(facts, wicket.id);
    assert.equal(scenario.source, "gemini");
    assert.match(scenario.hypothetical.narrative, /hypothetical/i);
    assert.equal((await generateWhatsNext(facts)).source, "gemini");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});
