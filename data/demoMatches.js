import { buildIndiaAustraliaDemo, SHOWCASE } from "./buildDemoMatch.js";
import { checkpoints, legalBallEvent, runRate } from "../services/stats.js";

const otherFixtures = [
  {
    id: "demo-eng-sa",
    teamA: { name: "England", short: "ENG", accent: "#8bb5ff" },
    teamB: { name: "South Africa", short: "SA", accent: "#63c48a" },
    score: { battingTeam: "England", runs: 154, wickets: 6, legalBalls: 110, overs: "18.2" },
    status: "First innings · snapshot at 18.2 overs",
    tournament: "Match Memory T20 Showcase",
    trackingAvailable: false,
    note: "Simulated scoreboard snapshot only. No ball-by-ball feed is included.",
  },
  {
    id: "demo-pak-nz",
    teamA: { name: "Pakistan", short: "PAK", accent: "#72c995" },
    teamB: { name: "New Zealand", short: "NZ", accent: "#d0dbd2" },
    score: { battingTeam: "Pakistan", runs: 103, wickets: 2, legalBalls: 76, overs: "12.4" },
    status: "First innings · snapshot at 12.4 overs",
    tournament: "Match Memory T20 Showcase",
    trackingAvailable: false,
    note: "Simulated scoreboard snapshot only. No ball-by-ball feed is included.",
  },
];

function withScoreDetails(match) {
  const score = {
    ...match.score,
    runRate: runRate(match.score.runs, match.score.legalBalls),
  };
  return {
    ...match,
    sport: "cricket",
    format: "T20",
    score,
    statusLabel: "SIMULATED SNAPSHOT",
    isDemo: true,
  };
}

export function listDemoMatches() {
  const { match, events } = buildIndiaAustraliaDemo();
  const snapshot = legalBallEvent(events, SHOWCASE.returnLegalBalls);
  const indiaAustralia = withScoreDetails({
    id: match.id,
    teamA: { ...match.teamA, accent: "#ee9255" },
    teamB: { ...match.teamB, accent: "#d6bd50" },
    battingTeam: match.battingTeam,
    bowlingTeam: match.bowlingTeam,
    score: {
      battingTeam: match.battingTeam,
      runs: snapshot.inningsRuns,
      wickets: snapshot.inningsWickets,
      legalBalls: snapshot.legalBalls,
      overs: snapshot.scoreboardOvers,
    },
    status: `First innings · snapshot at ${snapshot.scoreboardOvers} overs`,
    tournament: match.tournament,
    note: match.note,
    trackingAvailable: true,
    featured: true,
  });
  return [indiaAustralia, ...otherFixtures.map(withScoreDetails)];
}

export function getDemoMatch(matchId) {
  const summary = listDemoMatches().find((match) => match.id === matchId);
  if (!summary) return null;
  if (!summary.trackingAvailable) {
    return { match: summary, checkpoints: [], events: [], trackingAvailable: false };
  }
  const { match, events } = buildIndiaAustraliaDemo();
  return {
    match: { ...match, ...summary },
    checkpoints: checkpoints(events),
    events,
    trackingAvailable: true,
  };
}
