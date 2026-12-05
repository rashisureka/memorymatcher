import test from "node:test";
import assert from "node:assert/strict";
import { buildIndiaAustraliaDemo, SHOWCASE } from "../data/buildDemoMatch.js";
import {
  advanceTrackingSequence,
  buildMissedSummary,
  buildTrackingState,
  initialTrackingSequence,
} from "../services/tracking.js";
import { legalBallEvent } from "../services/stats.js";

const { events } = buildIndiaAustraliaDemo();

test("tracking starts from the saved showcase checkpoint with scorecard details", () => {
  const sequence = initialTrackingSequence(events);
  const tracking = buildTrackingState(events, sequence);
  assert.equal(tracking.board.legalBalls, SHOWCASE.leaveLegalBalls);
  assert.equal(`${tracking.board.runs}/${tracking.board.wickets}`, SHOWCASE.leaveScore);
  assert.equal(tracking.batting.length, 2);
  assert.ok(tracking.bowling);
  assert.equal(tracking.currentSequence, sequence);
  assert.ok(tracking.recentEvents.every((event) => event.sequence <= sequence));
});

test("return advances by legal-ball count and calculates missed events by sequence", () => {
  const leftSequence = initialTrackingSequence(events);
  const returnSequence = advanceTrackingSequence(events, leftSequence);
  const expectedReturnSequence = events.find((event) => event.isLegalBall && event.legalBalls === SHOWCASE.returnLegalBalls).sequence;
  assert.equal(returnSequence, expectedReturnSequence);
  const missed = buildMissedSummary(events, leftSequence, returnSequence);
  assert.equal(missed.score.before, SHOWCASE.leaveScore);
  assert.equal(missed.score.after, SHOWCASE.returnScore);
  assert.equal(missed.score.runsAdded, 44);
  assert.equal(missed.score.wicketsLost, 3);
  assert.ok(missed.eventCount > SHOWCASE.returnLegalBalls - SHOWCASE.leaveLegalBalls);
  assert.equal(missed.events[0].sequence, leftSequence + 1);
  assert.ok(missed.events.every((event) => event.sequence > leftSequence && event.sequence <= returnSequence));
});

test("tracking stops advancing at the end of the simulated innings", () => {
  const finalSequence = legalBallEvent(events, 120).sequence;
  assert.equal(advanceTrackingSequence(events, finalSequence), finalSequence);
  assert.equal(buildMissedSummary(events, finalSequence, finalSequence).eventCount, 0);
});
