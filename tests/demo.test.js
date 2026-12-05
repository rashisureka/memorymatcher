import test from "node:test";
import assert from "node:assert/strict";
import { buildIndiaAustraliaDemo, SHOWCASE } from "../data/buildDemoMatch.js";
import {
  aggregateBatting,
  assertFeedConsistent,
  eventsInGap,
  legalBallEvent,
  oversText,
  pickTurningPoint,
  sequenceAtLegalBalls,
} from "../services/stats.js";

const { events } = buildIndiaAustraliaDemo();

test("the simulated feed is internally consistent", () => {
  const totals = assertFeedConsistent(events);
  assert.equal(totals.legal, 120);
  assert.equal(totals.runs, 175);
  assert.equal(totals.wickets, 5);
});

test("showcase checkpoints are 82/1 after 9 overs and 126/4 after 15", () => {
  const left = legalBallEvent(events, SHOWCASE.leaveLegalBalls);
  const back = legalBallEvent(events, SHOWCASE.returnLegalBalls);
  assert.equal(`${left.inningsRuns}/${left.inningsWickets}`, "82/1");
  assert.equal(left.scoreboardOvers, "9.0");
  assert.equal(left.label, "8.6");
  assert.equal(`${back.inningsRuns}/${back.inningsWickets}`, "126/4");
  assert.equal(back.scoreboardOvers, "15.0");
  assert.equal(back.label, "14.6");
  assert.equal(back.inningsRuns - left.inningsRuns, 44);
  assert.equal(back.inningsWickets - left.inningsWickets, 3);
  assert.equal(back.legalBalls - left.legalBalls, 36);
  assert.equal(oversText(back.legalBalls - left.legalBalls), "6.0");
});

test("gap filtering uses sequence ids, not over decimals", () => {
  const left = legalBallEvent(events, 54);
  const back = legalBallEvent(events, 90);
  const gap = eventsInGap(events, left.sequence, back.sequence);
  const legal = gap.filter((event) => event.isLegalBall);
  assert.equal(legal[0].label, "9.1");
  assert.equal(legal.at(-1).label, "14.6");
  assert.equal(legal.some((event) => event.label === "8.6"), false);

  assert.notEqual(Number((9.1 - 8.6).toFixed(1)), legalBallEvent(events, left.legalBalls + 1).legalBalls - left.legalBalls);
  assert.equal(legalBallEvent(events, left.legalBalls + 1).legalBalls - left.legalBalls, 1);

  const labels = ["8.6", "9.1", "10.1", "14.6"];
  assert.notDeepEqual([...labels].sort(), labels);
  const ordered = labels.map((label) => events.find((event) => event.isLegalBall && event.label === label));
  const sequences = ordered.map((event) => event.sequence);
  assert.deepEqual([...sequences].sort((a, b) => a - b), sequences);
});

test("the missed window's turning point is a wicket inside the gap", () => {
  const leftSequence = sequenceAtLegalBalls(events, 54);
  const returnSequence = sequenceAtLegalBalls(events, 90);
  const gap = eventsInGap(events, leftSequence, returnSequence);
  const turning = pickTurningPoint(gap, ["Virat Kohli"]);
  assert.equal(turning.event.eventType, "wicket");
  assert.ok(turning.event.sequence > leftSequence && turning.event.sequence <= returnSequence);
  const rohitWicket = events.find((event) => event.wicket && event.batter === "Rohit Sharma");
  assert.ok(rohitWicket.sequence <= leftSequence);
});

test("batting cards up to each checkpoint add up", () => {
  const at15 = events.filter((event) => event.sequence <= sequenceAtLegalBalls(events, 90));
  const batters = aggregateBatting(at15);
  const runs = batters.reduce((sum, player) => sum + player.runs, 0);
  const balls = batters.reduce((sum, player) => sum + player.balls, 0);
  assert.equal(runs, 126);
  assert.equal(balls, 90);
  assert.equal(batters.filter((player) => player.status === "out").length, 4);
});
