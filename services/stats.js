/** Pure scorecard math. Filtering uses sequence ids, never over-label decimals. */

export function oversText(legalBalls) {
  const overs = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return balls === 0 ? `${overs}.0` : `${overs}.${balls}`;
}

export function runRate(runs, legalBalls) {
  if (!legalBalls) return 0;
  return Math.round((runs / (legalBalls / 6)) * 100) / 100;
}

export function eventsUpTo(events, sequence) {
  return events
    .filter((event) => event.sequence <= sequence)
    .sort((a, b) => a.sequence - b.sequence);
}

export function eventsInGap(events, leftSequence, returnSequence) {
  if (!Number.isInteger(leftSequence) || !Number.isInteger(returnSequence)) {
    throw new Error("Leave and return points must be integer sequence ids.");
  }
  if (returnSequence <= leftSequence) {
    throw new Error("The return point has to come after the last ball you watched.");
  }
  return events
    .filter((event) => event.sequence > leftSequence && event.sequence <= returnSequence)
    .sort((a, b) => a.sequence - b.sequence);
}

export function legalBallEvent(events, legalBalls) {
  return events.find((event) => event.isLegalBall && event.legalBalls === legalBalls) || null;
}

export function sequenceAtLegalBalls(events, legalBalls) {
  const event = legalBallEvent(events, legalBalls);
  if (!event) throw new Error(`The demo feed has no delivery at legal ball ${legalBalls}.`);
  return event.sequence;
}

export function boardFromSequence(events, sequence) {
  const seen = eventsUpTo(events, sequence).filter((event) => event.isLegalBall);
  const last = seen.at(-1);
  if (!last) {
    return {
      runs: 0,
      wickets: 0,
      overs: "0.0",
      label: null,
      legalBalls: 0,
      runRate: 0,
      crease: [],
      bowler: null,
      partnership: 0,
      sequence: 0,
      phase: "in-progress",
      innings: 1,
      battingTeam: "India",
    };
  }
  return {
    runs: last.inningsRuns,
    wickets: last.inningsWickets,
    overs: last.scoreboardOvers,
    label: last.label,
    legalBalls: last.legalBalls,
    runRate: runRate(last.inningsRuns, last.legalBalls),
    crease: last.crease,
    bowler: last.bowler,
    partnership: last.partnershipAfter,
    sequence: last.sequence,
    phase: last.legalBalls >= 120 ? "innings-break" : "in-progress",
    innings: last.innings,
    battingTeam: "India",
  };
}

export function aggregateBatting(events) {
  const map = new Map();
  for (const event of events) {
    if (!event.isLegalBall || !event.batter) continue;
    if (!map.has(event.batter)) {
      map.set(event.batter, {
        name: event.batter,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        status: "not out",
        howOut: null,
        fielder: null,
        bowler: null,
        note: null,
        outLabel: null,
        outScore: null,
      });
    }
    const player = map.get(event.batter);
    player.runs += event.runs;
    player.balls += 1;
    if (event.runs === 4) player.fours += 1;
    if (event.runs === 6) player.sixes += 1;
    if (event.wicket) {
      player.status = "out";
      player.howOut = event.wicket.type;
      player.fielder = event.wicket.fielder;
      player.bowler = event.bowler;
      player.note = event.wicket.note;
      player.outLabel = event.label;
      player.outScore = `${event.inningsRuns}/${event.inningsWickets}`;
    }
  }
  return [...map.values()].map((player) => ({
    ...player,
    boundaries: player.fours + player.sixes,
    strikeRate: player.balls ? Math.round((player.runs / player.balls) * 1000) / 10 : null,
    dismissal: dismissalText(player),
  }));
}

export function dismissalText(player) {
  if (player.status !== "out") return "not out";
  if (player.howOut === "bowled") return `bowled ${player.bowler}`;
  if (player.howOut === "caught") return `caught ${player.fielder}, bowled ${player.bowler}`;
  return player.howOut || "out";
}

export function aggregateBowling(events) {
  const map = new Map();
  for (const event of events) {
    if (!event.isLegalBall || !event.bowler) continue;
    if (!map.has(event.bowler)) {
      map.set(event.bowler, { name: event.bowler, legalBalls: 0, runs: 0, wickets: 0 });
    }
    const bowler = map.get(event.bowler);
    bowler.legalBalls += 1;
    bowler.runs += event.runs;
    if (event.wicket) bowler.wickets += 1;
  }
  return [...map.values()].map((bowler) => ({
    ...bowler,
    overs: oversText(bowler.legalBalls),
    economy: bowler.legalBalls ? Math.round((bowler.runs / (bowler.legalBalls / 6)) * 100) / 100 : null,
    ballsRemainingInQuota: Math.max(0, 24 - bowler.legalBalls),
  }));
}

export function battingInEvents(events, name) {
  const mine = events.filter((event) => event.isLegalBall && event.batter === name);
  const runs = mine.reduce((sum, event) => sum + event.runs, 0);
  const balls = mine.length;
  const fours = mine.filter((event) => event.runs === 4).length;
  const sixes = mine.filter((event) => event.runs === 6).length;
  return { runs, balls, fours, sixes };
}

export function heuristicImportance(event, favourites = []) {
  let score = 5;
  if (event.eventType === "wicket") {
    score = 68 + Math.min(24, (event.batterRuns || 0) * 0.45) + Math.min(18, (event.partnershipEnded || 0) * 0.22);
  } else if (event.eventType === "six") score = 30;
  else if (event.eventType === "boundary") score = 18;
  else if (event.partnershipMilestone) score = 24;
  else if (event.eventType === "bowling-change") score = 14;
  else if (event.eventType === "dot") score = 4;
  else score = 6 + (event.runs || 0) * 2;
  if (event.batter && favourites.includes(event.batter)) score += 7;
  const band = score >= 45 ? "high" : score >= 16 ? "medium" : "low";
  return { score: Math.round(score), band };
}

export function pickTurningPoint(gapEvents, favourites = []) {
  const ranked = gapEvents.map((event) => ({ event, ...heuristicImportance(event, favourites) }));
  ranked.sort((a, b) => b.score - a.score || a.event.sequence - b.event.sequence);
  return ranked[0] || null;
}

export function checkpoints(events) {
  return events
    .filter((event) => event.isLegalBall && event.ballInOver === 6)
    .map((event) => ({
      sequence: event.sequence,
      legalBalls: event.legalBalls,
      overs: event.scoreboardOvers,
      score: `${event.inningsRuns}/${event.inningsWickets}`,
      label: event.label,
    }));
}

export function momentumSeries(events, leftLegalBalls = null, returnLegalBalls = null) {
  const overs = new Map();
  for (const event of events) {
    if (!event.isLegalBall) continue;
    const key = event.overIndex;
    if (!overs.has(key)) overs.set(key, { overIndex: key, runs: 0, wickets: 0, endLegal: event.legalBalls, endRuns: event.inningsRuns });
    const bucket = overs.get(key);
    bucket.runs += event.runs;
    if (event.wicket) bucket.wickets += 1;
    bucket.endLegal = event.legalBalls;
    bucket.endRuns = event.inningsRuns;
  }
  return [...overs.values()]
    .sort((a, b) => a.overIndex - b.overIndex)
    .map((bucket) => {
      const overStart = bucket.overIndex * 6 + 1;
      const overEnd = bucket.overIndex * 6 + 6;
      const inGap = leftLegalBalls != null
        && returnLegalBalls != null
        && overEnd > leftLegalBalls
        && overStart <= returnLegalBalls;
      return {
        over: String(bucket.overIndex + 1),
        runs: bucket.runs,
        wickets: bucket.wickets,
        cumulative: bucket.endRuns,
        runRate: runRate(bucket.endRuns, bucket.endLegal),
        inGap,
        wicketPin: bucket.wickets > 0 ? bucket.runs : null,
      };
    });
}

export function assertFeedConsistent(events) {
  let runs = 0;
  let wickets = 0;
  let legal = 0;
  let previous = 0;
  for (const event of events) {
    if (event.sequence !== previous + 1) {
      throw new Error(`Sequence broken at ${event.sequence}`);
    }
    previous = event.sequence;
    if (!event.isLegalBall) continue;
    legal += 1;
    runs += event.runs;
    if (event.wicket) wickets += 1;
    if (event.legalBalls !== legal) throw new Error(`Legal ball mismatch at ${event.label}`);
    if (event.inningsRuns !== runs) throw new Error(`Runs mismatch at ${event.label}`);
    if (event.inningsWickets !== wickets) throw new Error(`Wicket mismatch at ${event.label}`);
    if (event.label !== `${event.overIndex}.${event.ballInOver}`) {
      throw new Error(`Label mismatch at sequence ${event.sequence}`);
    }
    const board = event.ballInOver === 6 ? `${event.overIndex + 1}.0` : event.label;
    if (event.scoreboardOvers !== board) throw new Error(`Scoreboard mismatch at ${event.label}`);
  }
  const batters = aggregateBatting(events);
  const faced = batters.reduce((sum, player) => sum + player.balls, 0);
  const scored = batters.reduce((sum, player) => sum + player.runs, 0);
  if (faced !== legal) throw new Error("Balls faced do not add up to legal deliveries");
  if (scored !== runs) throw new Error("Batter runs do not add up to the team total");
  const bowlers = aggregateBowling(events);
  const bowledBalls = bowlers.reduce((sum, bowler) => sum + bowler.legalBalls, 0);
  const bowledRuns = bowlers.reduce((sum, bowler) => sum + bowler.runs, 0);
  if (bowledBalls !== legal || bowledRuns !== runs) throw new Error("Bowling figures do not add up");
  for (const bowler of bowlers) {
    if (bowler.legalBalls > 24) throw new Error(`${bowler.name} bowled more than four overs`);
  }
  return { runs, wickets, legal };
}
