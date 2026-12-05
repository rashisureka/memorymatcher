import {
  aggregateBatting,
  aggregateBowling,
  boardFromSequence,
  eventsInGap,
  eventsUpTo,
  legalBallEvent,
  pickTurningPoint,
  sequenceAtLegalBalls,
} from "./stats.js";

export function initialTrackingSequence(events, initialLegalBalls = 54) {
  return sequenceAtLegalBalls(events, initialLegalBalls);
}

export function buildMissedSummary(events, lastViewedSequence, returnSequence) {
  if (!Number.isInteger(lastViewedSequence) || !Number.isInteger(returnSequence) || returnSequence < lastViewedSequence) {
    throw new Error("Return sequence must be an integer at or after the last viewed sequence.");
  }
  const missedEvents = returnSequence === lastViewedSequence
    ? []
    : eventsInGap(events, lastViewedSequence, returnSequence);
  const leftBoard = boardFromSequence(events, lastViewedSequence);
  const returnBoard = boardFromSequence(events, returnSequence);
  const turningPoint = pickTurningPoint(missedEvents);
  return {
    events: missedEvents.map((event) => ({ ...event, isTurningPoint: event.sequence === turningPoint?.event.sequence })),
    eventCount: missedEvents.length,
    score: {
      before: `${leftBoard.runs}/${leftBoard.wickets}`,
      after: `${returnBoard.runs}/${returnBoard.wickets}`,
      runsAdded: returnBoard.runs - leftBoard.runs,
      wicketsLost: returnBoard.wickets - leftBoard.wickets,
      oversBefore: leftBoard.overs,
      oversAfter: returnBoard.overs,
    },
  };
}

export function advanceTrackingSequence(events, currentSequence, legalBallsToAdvance = 36) {
  const currentBoard = boardFromSequence(events, currentSequence);
  const finalBall = legalBallEvent(events, events.reduce(
    (max, event) => event.isLegalBall ? Math.max(max, event.legalBalls) : max,
    0,
  ));
  const nextLegalBalls = Math.min(currentBoard.legalBalls + legalBallsToAdvance, finalBall?.legalBalls || currentBoard.legalBalls);
  return sequenceAtLegalBalls(events, nextLegalBalls);
}

export function buildTrackingState(events, currentSequence) {
  const visibleEvents = eventsUpTo(events, currentSequence);
  const turningPoint = pickTurningPoint(visibleEvents);
  const sequencedEvents = visibleEvents.map((event) => ({
    ...event,
    isTurningPoint: event.sequence === turningPoint?.event.sequence,
  }));
  const board = boardFromSequence(events, currentSequence);
  const batting = aggregateBatting(sequencedEvents);
  const bowling = aggregateBowling(sequencedEvents);
  const currentBatters = board.crease
    .map((player) => batting.find((item) => item.name === player.name))
    .filter(Boolean);
  const currentBowler = bowling.find((player) => player.name === board.bowler) || null;
  return {
    board,
    currentSequence,
    batting: currentBatters,
    bowling: currentBowler,
    recentEvents: sequencedEvents.slice(-12).reverse(),
    events: sequencedEvents,
  };
}
