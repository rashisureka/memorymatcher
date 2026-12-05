/**
 * Simulated India vs Australia T20.
 * This is a made-up fixture for the product demo. It is not a live match
 * and it is not a historical result.
 *
 * Balls are stored with integer sequence ids. Over labels such as "8.6" and
 * "9.1" are display-only. 8.6 is the last ball of the 9th over; 9.1 is the
 * first ball of the next over. Those labels must never be compared as numbers:
 * 9.1 - 8.6 === 0.5 even though a single delivery separates them.
 */

const BATTING_ORDER = [
  "Rohit Sharma",
  "Virat Kohli",
  "Suryakumar Yadav",
  "Hardik Pandya",
  "Rishabh Pant",
  "Ravindra Jadeja",
  "Axar Patel",
  "Kuldeep Yadav",
  "Arshdeep Singh",
  "Jasprit Bumrah",
  "Mohammed Siraj",
];

const BOWLING_SQUAD = [
  "David Warner",
  "Travis Head",
  "Mitchell Marsh",
  "Glenn Maxwell",
  "Marcus Stoinis",
  "Tim David",
  "Matthew Wade",
  "Pat Cummins",
  "Mitchell Starc",
  "Adam Zampa",
  "Josh Hazlewood",
];

const OVERS = [
  { bowler: "Mitchell Starc", balls: [1, 4, 0, 1, 0, 2] },
  { bowler: "Josh Hazlewood", balls: [0, 1, 4, 0, 1, 1] },
  { bowler: "Mitchell Starc", balls: [4, 0, 0, 1, 6, 1] },
  { bowler: "Josh Hazlewood", balls: [1, 0, 1, 0, 2, 1] },
  { bowler: "Pat Cummins", balls: [0, 4, 1, 0, 1, 4] },
  { bowler: "Marcus Stoinis", balls: [1, 1, 0, 6, 1, 2] },
  { bowler: "Adam Zampa", balls: [1, 0, 1, 4, 0, 1] },
  { bowler: "Glenn Maxwell", balls: [0, 1, 2, 1, 4, 1] },
  { bowler: "Pat Cummins", balls: [4, 0, 1, 0, 4, 4] },
  { bowler: "Josh Hazlewood", balls: [1, 6, 1, 0, 1, 4] },
  { bowler: "Mitchell Starc", balls: [0, 4, 0, 1, 2, 1] },
  { bowler: "Adam Zampa", balls: [1, 0, 1, 1, 0, 1] },
  { bowler: "Glenn Maxwell", balls: [4, 1, 6, 0, 1, 1] },
  { bowler: "Pat Cummins", balls: [1, 0, 1, 0, 0, 1] },
  { bowler: "Josh Hazlewood", balls: [1, 0, 1, 0, 1, 0] },
  { bowler: "Adam Zampa", balls: [1, 1, 4, 0, 1, 2] },
  { bowler: "Mitchell Starc", balls: [0, 4, 1, 1, 0, 2] },
  { bowler: "Pat Cummins", balls: [1, 6, 0, 1, 0, 1] },
  { bowler: "Glenn Maxwell", balls: [4, 1, 1, 0, 2, 1] },
  { bowler: "Marcus Stoinis", balls: [6, 1, 4, 0, 2, 1] },
];

/** Keys are `${overIndex}:${ballInOver}` where overIndex 0 is the first over. */
const WICKET_AT = {
  "8:4": { type: "caught", fielder: "Marcus Stoinis", note: "taken at deep midwicket" },
  "10:3": { type: "bowled", fielder: null, note: "beaten by a yorker" },
  "12:4": { type: "caught", fielder: "David Warner", note: "slog-swept to deep square leg" },
  "13:5": { type: "caught", fielder: "Matthew Wade", note: "a thin edge through to the keeper" },
  "17:5": { type: "caught", fielder: "Travis Head", note: "held in the deep" },
};

const FOUR_LINES = [
  (b, w) => `${b} times ${w} to the boundary for four.`,
  (b, w) => `${b} finds the gap off ${w} and picks up four.`,
  (b, w) => `${b} punches ${w} through cover for four.`,
];
const SIX_LINES = [
  (b, w) => `${b} clears the rope off ${w} for six.`,
  (b, w) => `${b} sends ${w} into the stands for six.`,
];
const SINGLE_LINES = [
  (b, w) => `${b} nudges ${w} for a single.`,
  (b, w) => `${b} works ${w} into the leg side for one.`,
];
const DOUBLE_LINES = [
  (b, w) => `${b} places ${w} into a gap and comes back for two.`,
  (b, w) => `${b} drives ${w} and takes two runs.`,
];
const DOT_LINES = [
  (b, w) => `${b} defends ${w} back into the pitch.`,
  (b, w) => `${b} lets ${w} through to the keeper.`,
  (b, w) => `A dot. ${b} watches ${w} and leaves the ball alone.`,
];

export const SHOWCASE = {
  leaveLegalBalls: 54,
  returnLegalBalls: 90,
  leaveScore: "82/1",
  returnScore: "126/4",
  leaveOvers: "9.0",
  returnOvers: "15.0",
};

function pick(list, n) {
  return list[n % list.length];
}

function describeBall(batter, bowler, runs, legalBalls) {
  if (runs === 6) return pick(SIX_LINES, legalBalls)(batter, bowler);
  if (runs === 4) return pick(FOUR_LINES, legalBalls)(batter, bowler);
  if (runs === 2) return pick(DOUBLE_LINES, legalBalls)(batter, bowler);
  if (runs === 1) return pick(SINGLE_LINES, legalBalls)(batter, bowler);
  if (runs === 0) return pick(DOT_LINES, legalBalls)(batter, bowler);
  return `${batter} takes ${runs} off ${bowler}.`;
}

function dismissalSentence(batter, bowler, wicket, batterRuns, batterBalls, scoreRuns, scoreWickets) {
  const how = wicket.type === "bowled"
    ? `${batter} is bowled by ${bowler}`
    : `${batter} is caught by ${wicket.fielder} off ${bowler}`;
  return `${how}, ${wicket.note}. ${batter} made ${batterRuns} off ${batterBalls}. The score is ${scoreRuns}/${scoreWickets}.`;
}

function snap(stats, a, b, onStrike) {
  return [a, b].map((name) => {
    const s = stats.get(name);
    return {
      name,
      runs: s.runs,
      balls: s.balls,
      fours: s.fours,
      sixes: s.sixes,
      onStrike: name === onStrike,
    };
  });
}

export function buildIndiaAustraliaDemo() {
  const stats = new Map();
  const ensure = (name) => {
    if (!stats.has(name)) stats.set(name, { runs: 0, balls: 0, fours: 0, sixes: 0 });
    return stats.get(name);
  };

  let nextIndex = 2;
  let striker = BATTING_ORDER[0];
  let nonStriker = BATTING_ORDER[1];
  ensure(striker);
  ensure(nonStriker);

  let runs = 0;
  let wickets = 0;
  let legal = 0;
  let partnership = 0;
  let sequence = 0;
  let prevBowler = null;
  const events = [];

  const push = (partial) => {
    sequence += 1;
    events.push({
      id: `demo-ind-aus-${sequence}`,
      matchId: "demo-ind-aus",
      sequence,
      innings: 1,
      extras: 0,
      ...partial,
    });
  };

  OVERS.forEach((over, overIndex) => {
    if (prevBowler !== over.bowler) {
      const startLabel = `${overIndex}.1`;
      const completed = legal === 0 ? "0.0" : scoreboardFromLegal(legal);
      push({
        overIndex,
        ballInOver: 0,
        label: startLabel,
        scoreboardOvers: completed,
        eventType: "bowling-change",
        batter: null,
        bowler: over.bowler,
        runs: 0,
        isLegalBall: false,
        legalBalls: legal,
        inningsRuns: runs,
        inningsWickets: wickets,
        wicket: null,
        partnershipAfter: partnership,
        partnershipEnded: null,
        partnershipMilestone: null,
        batterRuns: null,
        batterBalls: null,
        crease: snap(stats, striker, nonStriker, striker),
        description: prevBowler
          ? `${over.bowler} comes into the attack. The next delivery is ${startLabel}.`
          : `${over.bowler} opens the bowling. The first delivery is ${startLabel}.`,
      });
      prevBowler = over.bowler;
    }

    over.balls.forEach((value, index) => {
      const ballInOver = index + 1;
      const batter = striker;
      const card = ensure(batter);
      card.balls += 1;
      card.runs += value;
      if (value === 4) card.fours += 1;
      if (value === 6) card.sixes += 1;

      const beforePartnership = partnership;
      runs += value;
      legal += 1;
      partnership += value;

      const wicketInfo = WICKET_AT[`${overIndex}:${ballInOver}`] || null;
      let partnershipEnded = null;
      let milestone = null;
      if (!wicketInfo && beforePartnership < 50 && partnership >= 50) milestone = 50;

      if (wicketInfo) {
        wickets += 1;
        partnershipEnded = partnership;
        partnership = 0;
        const incoming = BATTING_ORDER[nextIndex];
        nextIndex += 1;
        if (!incoming) throw new Error("Batting order exhausted in the demo feed");
        ensure(incoming);
        striker = incoming;
      } else if (value % 2 === 1) {
        [striker, nonStriker] = [nonStriker, striker];
      }

      const facesNext = ballInOver === 6 ? nonStriker : striker;
      const label = `${overIndex}.${ballInOver}`;
      const scoreboardOvers = ballInOver === 6 ? `${overIndex + 1}.0` : label;
      const eventType = wicketInfo
        ? "wicket"
        : value === 6
          ? "six"
          : value === 4
            ? "boundary"
            : value === 2
              ? "double"
              : value === 1
                ? "single"
                : "dot";

      let description = wicketInfo
        ? dismissalSentence(batter, over.bowler, wicketInfo, card.runs, card.balls, runs, wickets)
        : describeBall(batter, over.bowler, value, legal);
      if (milestone) {
        description += ` The partnership moves past ${milestone}.`;
      }

      push({
        overIndex,
        ballInOver,
        label,
        scoreboardOvers,
        eventType,
        batter,
        bowler: over.bowler,
        runs: value,
        isLegalBall: true,
        legalBalls: legal,
        inningsRuns: runs,
        inningsWickets: wickets,
        wicket: wicketInfo
          ? { type: wicketInfo.type, fielder: wicketInfo.fielder, dismissed: batter, note: wicketInfo.note }
          : null,
        partnershipAfter: partnership,
        partnershipEnded,
        partnershipMilestone: milestone,
        batterRuns: card.runs,
        batterBalls: card.balls,
        crease: snap(stats, striker, nonStriker, facesNext),
        description,
      });

      if (ballInOver === 6) {
        [striker, nonStriker] = [nonStriker, striker];
      }
    });
  });

  return {
    match: {
      id: "demo-ind-aus",
      sport: "cricket",
      format: "T20",
      status: "live",
      tracking: "full",
      isDemo: true,
      tournament: "Match Memory Showcase",
      round: "Simulated night match",
      venue: "A made-up floodlit ground built for this demo",
      note: "Simulated fixture. Not a live match and not a historical result.",
      teamA: { name: "India", short: "IND" },
      teamB: { name: "Australia", short: "AUS" },
      battingTeam: "India",
      bowlingTeam: "Australia",
      toss: "In this simulation, India won the toss and chose to bat.",
      defaultLegalBalls: SHOWCASE.leaveLegalBalls,
      maxLegalBalls: 120,
      showcase: SHOWCASE,
      battingOrder: BATTING_ORDER,
      bowlingSquad: BOWLING_SQUAD,
      result: null,
    },
    events,
  };
}

export function scoreboardFromLegal(legalBalls) {
  const overs = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return balls === 0 ? `${overs}.0` : `${overs}.${balls}`;
}
