import {
  aggregateBatting,
  aggregateBowling,
  battingInEvents,
  boardFromSequence,
  eventsInGap,
  eventsUpTo,
  momentumSeries,
  oversText,
  pickTurningPoint,
  runRate,
} from "./stats.js";
import { identifyTurningPoints } from "./insights.js";

function bad(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
}

function buildFocus(name, batting, bowling, gapEvents, favourites) {
  if (!name) {
    return { mode: "unavailable", name: null, isFavourite: false };
  }
  const bat = batting.find((player) => player.name === name);
  const bowl = bowling.find((player) => player.name === name);
  if (bat) {
    const gapBat = battingInEvents(gapEvents, name);
    return {
      mode: "batting",
      isFavourite: favourites.includes(name),
      ...bat,
      gapRuns: gapBat.runs,
      gapBalls: gapBat.balls,
      gapFours: gapBat.fours,
      gapSixes: gapBat.sixes,
    };
  }
  if (bowl) {
    return { mode: "bowling", isFavourite: favourites.includes(name), ...bowl };
  }
  return { mode: "unavailable", name, isFavourite: favourites.includes(name) };
}

export function buildFacts({ match, events, leftSequence, returnSequence, preferences, displayName, playerFocus }) {
  const leftEvent = events.find((event) => event.sequence === leftSequence);
  const returnEvent = events.find((event) => event.sequence === returnSequence);
  if (!leftEvent || !returnEvent) {
    bad("Choose two event sequences from the match feed.");
  }
  if (returnSequence <= leftSequence) {
    bad("The return point has to come after the last ball you watched.");
  }

  const capped = eventsUpTo(events, returnSequence);
  const gapEvents = eventsInGap(events, leftSequence, returnSequence);
  const favourites = preferences.players || [];
  const batting = aggregateBatting(capped);
  const bowling = aggregateBowling(capped);
  const gapBowling = aggregateBowling(gapEvents);
  const favouritePlayers = favourites.map((name) => {
    const batter = batting.find((player) => player.name === name) || null;
    const bowler = bowling.find((player) => player.name === name) || null;
    const gapBatter = battingInEvents(gapEvents, name);
    const gapBowler = gapBowling.find((player) => player.name === name) || null;
    return {
      name,
      available: Boolean(batter || bowler),
      batting: batter && {
        runs: batter.runs,
        balls: batter.balls,
        fours: batter.fours,
        sixes: batter.sixes,
        dismissal: batter.dismissal,
      },
      bowling: bowler && {
        overs: bowler.overs,
        runs: bowler.runs,
        wickets: bowler.wickets,
        economy: bowler.economy,
      },
      gap: {
        battingRuns: gapBatter.runs,
        battingBalls: gapBatter.balls,
        battingFours: gapBatter.fours,
        battingSixes: gapBatter.sixes,
        bowlingOvers: gapBowler?.overs || "0.0",
        bowlingRuns: gapBowler?.runs || 0,
        bowlingWickets: gapBowler?.wickets || 0,
      },
    };
  });
  const focusName = playerFocus
    || favourites.find((name) => batting.some((player) => player.name === name) || bowling.some((player) => player.name === name))
    || favourites[0]
    || null;
  const left = boardFromSequence(events, leftSequence);
  const returned = boardFromSequence(events, returnSequence);
  const gapBalls = gapEvents.filter((event) => event.isLegalBall);
  const turning = pickTurningPoint(gapEvents, favourites);
  const ballsLeft = Math.max(0, (match.maxLegalBalls || 120) - returned.legalBalls);

  const allowedScores = new Set([`${left.runs}/${left.wickets}`, `${returned.runs}/${returned.wickets}`]);
  const allowedOffs = new Set();
  for (const event of capped) {
    if (event.isLegalBall) allowedScores.add(`${event.inningsRuns}/${event.inningsWickets}`);
  }
  for (const player of batting) {
    allowedOffs.add(`${player.runs} off ${player.balls}`);
  }
  for (const player of [...left.crease, ...returned.crease]) {
    allowedOffs.add(`${player.runs} off ${player.balls}`);
  }

  const focus = buildFocus(focusName, batting, bowling, gapEvents, favourites);
  if (focus.mode === "batting" && focus.gapBalls) {
    allowedOffs.add(`${focus.gapRuns} off ${focus.gapBalls}`);
  }

  const facts = {
    match,
    displayName: displayName || "Fan",
    preferences,
    sequenceInterval: { leftSequence, returnSequence },
    focusName,
    left,
    returned,
    delta: {
      runs: returned.runs - left.runs,
      wickets: returned.wickets - left.wickets,
      legalBalls: returned.legalBalls - left.legalBalls,
      overs: oversText(returned.legalBalls - left.legalBalls),
      fours: gapBalls.filter((event) => event.runs === 4).length,
      sixes: gapBalls.filter((event) => event.runs === 6).length,
      dots: gapBalls.filter((event) => event.eventType === "dot").length,
    },
    gapEvents,
    batting,
    bowling,
    favouritePlayers,
    turningPoint: turning
      ? {
          ...turning.event,
          importanceScore: turning.score,
          importance: turning.band,
        }
      : null,
    focus,
    situation: {
      ballsLeft,
      oversLeft: oversText(ballsLeft),
      wicketsInHand: Math.max(0, 10 - returned.wickets),
      notOut: returned.crease,
      quota: bowling.map((bowler) => ({
        name: bowler.name,
        overs: bowler.overs,
        runs: bowler.runs,
        wickets: bowler.wickets,
        ballsRemaining: bowler.ballsRemainingInQuota,
      })),
      runRate: returned.runRate,
      gapRate: runRate(returned.runs - left.runs, returned.legalBalls - left.legalBalls),
      leaveRate: left.runRate,
    },
    momentum: momentumSeries(capped, left.legalBalls, returned.legalBalls),
    allowedScores,
    allowedOffs,
  };
  facts.turningPoints = identifyTurningPoints(facts);
  return facts;
}

export function slimFacts(facts) {
  return {
    fixture: {
      id: facts.match.id,
      tournament: facts.match.tournament,
      format: facts.match.format,
      status: facts.match.status,
      teams: [facts.match.teamA.name, facts.match.teamB.name],
      batting: facts.match.battingTeam,
      bowling: facts.match.bowlingTeam,
      note: facts.match.note,
    },
    fan: {
      name: facts.displayName,
      sport: facts.preferences.sport || "cricket",
      level: facts.preferences.fanLevel,
      style: facts.preferences.recapStyle,
      team: facts.preferences.team,
      players: facts.preferences.players,
    },
    whenYouLeft: {
      score: `${facts.left.runs}/${facts.left.wickets}`,
      overs: facts.left.overs,
      runRate: facts.left.runRate,
      crease: facts.left.crease,
    },
    whenYouReturned: {
      score: `${facts.returned.runs}/${facts.returned.wickets}`,
      overs: facts.returned.overs,
      runRate: facts.returned.runRate,
      crease: facts.returned.crease,
    },
    sequenceInterval: facts.sequenceInterval,
    delta: facts.delta,
    situation: facts.situation,
    focus: facts.focus,
    playerStats: {
      batting: facts.batting,
      bowling: facts.bowling,
    },
    favouritePlayers: facts.favouritePlayers,
    turningPoint: facts.turningPoint
      ? {
          sequence: facts.turningPoint.sequence,
          label: facts.turningPoint.label,
          eventType: facts.turningPoint.eventType,
          batter: facts.turningPoint.batter,
          bowler: facts.turningPoint.bowler,
          description: facts.turningPoint.description,
          score: `${facts.turningPoint.inningsRuns}/${facts.turningPoint.inningsWickets}`,
          batterRuns: facts.turningPoint.batterRuns,
          batterBalls: facts.turningPoint.batterBalls,
          partnershipEnded: facts.turningPoint.partnershipEnded,
          wicket: facts.turningPoint.wicket,
        }
      : null,
    turningPointCandidates: facts.turningPoints,
    missedEvents: facts.gapEvents.map((event) => ({
      sequence: event.sequence,
      label: event.label,
      eventType: event.eventType,
      batter: event.batter,
      bowler: event.bowler,
      runs: event.runs,
      score: event.isLegalBall ? `${event.inningsRuns}/${event.inningsWickets}` : null,
      description: event.description,
      batterRuns: event.batterRuns,
      batterBalls: event.batterBalls,
      partnershipEnded: event.partnershipEnded,
    })),
  };
}
