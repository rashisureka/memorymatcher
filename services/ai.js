import { z } from "zod";
import { buildFacts, slimFacts } from "./facts.js";
import {
  fallbackReason,
  writePlayerInsight,
  writeStructuredRecap,
  writeTurning,
} from "./fallback.js";
import {
  writeButterflyAnalysis,
  writeButterflyScenario,
  writeWhatsNext,
} from "./advancedFallback.js";
import { aiConfigured, geminiJson } from "./gemini.js";
import { systemPrompt } from "./prompt.js";
import { heuristicImportance } from "./stats.js";

const BANNED = [
  /certainly would/i,
  /guaranteed/i,
  /will win the match/i,
  /would have won/i,
  /definitely win/i,
  /certain to/i,
  /\b(?:will|would|definitely|certainly)\s+win\b/i,
];

export const structuredRecapSchema = z.object({
  short_summary: z.string().min(20).max(2000),
  detailed_summary: z.string().min(20).max(6000),
  deep_dive: z.string().min(20).max(20000),
  key_moments: z.array(z.object({
    sequence: z.number().int().positive(),
    analysis: z.string().min(8).max(800),
  }).strict()).max(8),
  favourite_player_insights: z.array(z.object({
    player: z.string().min(1).max(80),
    insight: z.string().min(8).max(1200),
  }).strict()).max(20),
  momentum_analysis: z.string().min(20).max(3000),
  current_match_situation: z.string().min(20).max(3000),
}).strict();
const butterflyAnalysisSchema = z.object({
  moments: z.array(z.object({
    id: z.string().min(1).max(100),
    whyImportant: z.string().min(20).max(1000),
    matchEffect: z.string().min(20).max(1000),
    beneficiary: z.string().min(2).max(80),
  }).strict()).max(20),
}).strict();
const butterflyScenarioSchema = z.object({
  narrative: z.string().min(40).max(1800),
  possibleChanges: z.array(z.string().min(8).max(400)).min(2).max(3),
  uncertainties: z.array(z.string().min(8).max(400)).min(2).max(3),
}).strict();
const whatsNextSchema = z.object({
  situations: z.array(z.object({
    id: z.string().min(1).max(80),
    whatToWatch: z.string().min(12).max(500),
    whyItMatters: z.string().min(12).max(700),
    relevantPlayers: z.array(z.string().min(1).max(80)).max(4),
    context: z.string().min(12).max(700),
  }).strict()).length(3),
});

function conflicts(text, facts) {
  if (typeof text !== "string") return true;
  if (BANNED.some((pattern) => pattern.test(text))) return true;
  const scores = text.match(/\b\d{1,3}\/\d{1,2}\b/g) || [];
  if (scores.some((score) => !facts.allowedScores.has(score))) return true;
  const offs = text.match(/\b\d{1,3}\s+off\s+\d{1,3}\b/gi) || [];
  for (const phrase of offs) {
    const norm = phrase.toLowerCase().replace(/\s+/g, " ");
    if (!facts.allowedOffs.has(norm)) return true;
  }
  return false;
}

function textsOf(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(textsOf);
  if (value && typeof value === "object") return Object.values(value).flatMap(textsOf);
  return [];
}

async function ask(facts, task, schema) {
  const parsed = schema.parse(await geminiJson({
    system: systemPrompt(facts.preferences),
    user: `${task}\n\nFACTS:\n${JSON.stringify(slimFacts(facts))}`,
  }));
  const joined = textsOf(parsed).join("\n");
  if (conflicts(joined, facts)) {
    throw new Error("Model prose disagreed with the scorecard");
  }
  return parsed;
}

async function service(name, facts, run, fallbackValue) {
  if (!aiConfigured()) {
    return { name, source: "fallback", value: fallbackValue, detail: "Live AI is not configured." };
  }
  try {
    const value = await run();
    return { name, source: "gemini", value, detail: "Written from the supplied feed." };
  } catch (error) {
    const detail = error.code === "NO_KEY"
      ? "Live AI is not configured."
      : "The model response failed or disagreed with the scorecard, so the demo writer was used.";
    return { name, source: "fallback", value: fallbackValue, detail };
  }
}

function timelineFrom(facts, rankingResult) {
  const bySequence = new Map();
  if (rankingResult.source === "gemini") {
    for (const row of rankingResult.value.rankings) bySequence.set(row.sequence, row);
  }
  return facts.gapEvents.map((event) => {
    const heuristic = heuristicImportance(event, facts.preferences.players || []);
    const modelRow = bySequence.get(event.sequence);
    return {
      sequence: event.sequence,
      label: event.label,
      scoreboardOvers: event.scoreboardOvers,
      eventType: event.eventType,
      player: event.batter || event.bowler,
      bowler: event.bowler,
      runs: event.runs,
      score: event.isLegalBall ? `${event.inningsRuns}/${event.inningsWickets}` : null,
      description: event.description,
      partnershipMilestone: event.partnershipMilestone,
      importance: modelRow?.importance || heuristic.band,
      importanceScore: heuristic.score,
      fact: event.description,
      interpretation: modelRow?.reason || fallbackReason(event, facts.preferences.players || []),
      interpretationSource: modelRow ? "gemini" : "fallback",
    };
  });
}

function publicPlayer(focus) {
  if (!focus?.name || focus.mode === "unavailable") {
    return {
      mode: "unavailable",
      name: focus?.name || null,
      isFavourite: Boolean(focus?.isFavourite),
    };
  }
  if (focus.mode === "bowling") {
    return {
      mode: "bowling",
      name: focus.name,
      isFavourite: focus.isFavourite,
      overs: focus.overs,
      runs: focus.runs,
      wickets: focus.wickets,
      economy: focus.economy,
      ballsRemainingInQuota: focus.ballsRemainingInQuota,
    };
  }
  return {
    mode: "batting",
    name: focus.name,
    isFavourite: focus.isFavourite,
    runs: focus.runs,
    balls: focus.balls,
    fours: focus.fours,
    sixes: focus.sixes,
    boundaries: focus.boundaries,
    strikeRate: focus.strikeRate,
    status: focus.status,
    dismissal: focus.dismissal,
    gapRuns: focus.gapRuns,
    gapBalls: focus.gapBalls,
  };
}

function noticeFor(parts) {
  const sources = parts.map((part) => part.source);
  if (sources.every((source) => source === "gemini")) {
    return "The narrative was written by Gemini from the supplied demo feed. Scores and player figures were attached by the server.";
  }
  if (sources.every((source) => source === "fallback") && !aiConfigured()) {
    return "Live AI is not configured. This recap was written by the demo writer from the scorecard. It is not a live model response.";
  }
  if (sources.every((source) => source === "fallback")) {
    return "The model request failed, so this recap was written by the demo writer. Every figure is still the demo scorecard.";
  }
  return "Part of the commentary is demo-written because a model response was missing or disagreed with the scorecard. Figures still come from the feed.";
}

function overallSource(parts) {
  const sources = new Set(parts.map((part) => part.source));
  if (sources.size === 1) return [...sources][0];
  return "mixed";
}

export async function generateRecap({ facts, length }) {
  const mode = ["30s", "1m", "deep-dive"].includes(length) ? length : length === "3m" ? "deep-dive" : "30s";
  const fallback = structuredRecapSchema.parse(writeStructuredRecap(facts));
  const fallbackTurn = writeTurning(facts);
  const whatsNext = writeWhatsNext(facts);
  const recapResult = await service(
    "Structured match recap",
    facts,
    async () => {
      const value = await ask(
        facts,
        `Return one complete personalized recap as JSON matching the required schema. Provide a 30-second short_summary, a balanced 1-minute detailed_summary, and a thorough deep_dive of the missed interval. Include factual event-sequence IDs in key_moments, player-specific insights for all selected favourites, a data-grounded momentum_analysis, and the score context in current_match_situation. The requested display mode is ${mode}. Never invent scores, statistics, events, or sequence IDs.`,
        structuredRecapSchema,
      );
      const missedSequences = new Set(facts.gapEvents.map((event) => event.sequence));
      const seen = new Set();
      for (const moment of value.key_moments) {
        if (!missedSequences.has(moment.sequence) || seen.has(moment.sequence)) {
          throw new Error("Model key moments did not match unique missed-event sequences");
        }
        seen.add(moment.sequence);
      }
      const expectedPlayers = facts.favouritePlayers.map((player) => player.name);
      const actualPlayers = value.favourite_player_insights.map((player) => player.player);
      if (new Set(actualPlayers).size !== actualPlayers.length
        || expectedPlayers.length !== actualPlayers.length
        || expectedPlayers.some((player) => !actualPlayers.includes(player))) {
        throw new Error("Model favourite-player insights did not match the selected players");
      }
      return value;
    },
    fallback,
  );
  const eventBySequence = new Map(facts.gapEvents.map((event) => [event.sequence, event]));
  const keyMomentBySequence = new Map(recapResult.value.key_moments.map((moment) => [moment.sequence, moment]));
  const timeline = timelineFrom(facts, { source: "fallback", value: { rankings: [] } }).map((event) => {
    const moment = keyMomentBySequence.get(event.sequence);
    return moment
      ? { ...event, interpretation: moment.analysis, interpretationSource: recapResult.source }
      : event;
  });
  const keyMoments = recapResult.value.key_moments.map((moment) => {
    const event = eventBySequence.get(moment.sequence);
    return {
      ...moment,
      innings: event.innings,
      label: event.label,
      eventType: event.eventType,
      player: event.batter || event.bowler,
      score: event.isLegalBall ? `${event.inningsRuns}/${event.inningsWickets}` : null,
      description: event.description,
    };
  });
  const parts = [recapResult];
  const preferredInsight = recapResult.value.favourite_player_insights
    .find((item) => item.player === facts.focus?.name)?.insight;
  const summary = mode === "deep-dive"
    ? recapResult.value.deep_dive
    : mode === "1m"
      ? recapResult.value.detailed_summary
      : recapResult.value.short_summary;
  return {
    source: overallSource(parts),
    notice: noticeFor(parts),
    demo: true,
    welcome: `Welcome back, ${facts.displayName}!`,
    headline: "Here's everything you missed.",
    personalization: {
      sport: facts.preferences.sport || "cricket",
      fanLevel: facts.preferences.fanLevel,
      recapStyle: facts.preferences.recapStyle,
      team: facts.preferences.team,
      players: facts.preferences.players,
    },
    selectedMode: mode,
    match: {
      id: facts.match.id,
      tournament: facts.match.tournament,
      note: facts.match.note,
      teamA: facts.match.teamA,
      teamB: facts.match.teamB,
      battingTeam: facts.match.battingTeam,
      bowlingTeam: facts.match.bowlingTeam,
    },
    left: facts.left,
    returned: facts.returned,
    sequenceInterval: facts.sequenceInterval,
    delta: facts.delta,
    missedEventCount: facts.gapEvents.length,
    recap: { length: mode, text: summary },
    short_summary: recapResult.value.short_summary,
    detailed_summary: recapResult.value.detailed_summary,
    deep_dive: recapResult.value.deep_dive,
    key_moments: keyMoments,
    favourite_player_insights: recapResult.value.favourite_player_insights,
    momentum_analysis: recapResult.value.momentum_analysis,
    current_match_situation: recapResult.value.current_match_situation,
    timeline,
    player: {
      ...publicPlayer(facts.focus),
      explanation: preferredInsight || writePlayerInsight(facts),
    },
    butterfly: facts.turningPoint
      ? {
          sequence: facts.turningPoint.sequence,
          label: facts.turningPoint.label,
          eventType: facts.turningPoint.eventType,
          player: facts.turningPoint.batter || facts.turningPoint.bowler,
          bowler: facts.turningPoint.bowler,
          fact: facts.turningPoint.description,
          score: `${facts.turningPoint.inningsRuns}/${facts.turningPoint.inningsWickets}`,
          whyItMattered: fallbackTurn.why,
          beneficiary: fallbackTurn.beneficiary,
          importance: facts.turningPoint.importance,
        }
      : null,
    whatsNext,
    momentum: facts.momentum,
    factNote: "Scores, wickets, overs and player figures are from the supplied demo feed.",
    interpretationNote: "Importance, phrasing and the yardstick projection are interpretations.",
    lineage: parts.map((part) => ({ service: part.name, source: part.source, detail: part.detail })),
  };
}

export async function generateButterfly(facts) {
  const candidates = facts.turningPoints;
  const fallback = { moments: writeButterflyAnalysis(facts) };
  if (!candidates.length) {
    return {
      source: "fallback",
      notice: "No qualifying turning-point event was recorded in this interval. Events are simulated demo data, not live.",
      moments: [],
      recordingGaps: [
        "No dropped catch is recorded in this interval.",
        "No missed run-out is recorded in this interval.",
      ],
      demo: true,
    };
  }
  const result = await service(
    "Butterfly Effect turning-point analysis",
    facts,
    async () => {
      const value = await ask(
        facts,
        `Analyze every supplied turningPointCandidate. Return one entry per candidate with the exact id. Explain why it mattered, its observed or plausible match effect, and which supplied team benefited; if evidence is mixed, use "No clear beneficiary". Keep actual event details factual and distinguish interpretation. Do not create candidates or events.`,
        butterflyAnalysisSchema,
      );
      const expectedIds = new Set(candidates.map((moment) => moment.id));
      const teams = new Set([facts.match.teamA.name, facts.match.teamB.name, "No clear beneficiary"]);
      const ids = value.moments.map((moment) => moment.id);
      if (new Set(ids).size !== ids.length
        || ids.length !== expectedIds.size
        || ids.some((id) => !expectedIds.has(id))
        || value.moments.some((moment) => !teams.has(moment.beneficiary))) {
        throw new Error("Model turning-point analysis did not match the recorded candidates");
      }
      return value;
    },
    fallback,
  );
  const analysisById = new Map(result.value.moments.map((moment) => [moment.id, moment]));
  const moments = candidates.map((candidate) => ({
    ...candidate,
    ...(analysisById.get(candidate.id) || {}),
    analysisSource: result.source,
  }));
  const eventTypes = new Set(candidates.map((moment) => moment.category));
  const recordingGaps = [];
  if (!eventTypes.has("dropped-catch")) recordingGaps.push("No dropped catch is recorded in this interval.");
  if (!eventTypes.has("missed-run-out")) recordingGaps.push("No missed run-out is recorded in this interval.");
  return {
    source: result.source,
    notice: result.source === "gemini"
      ? "Gemini analyzed the recorded events. Event descriptions and score context are attached from the supplied feed."
      : `${result.detail} Turning-point facts still come from the supplied event log.`,
    demo: true,
    match: { teamA: facts.match.teamA, teamB: facts.match.teamB, tournament: facts.match.tournament },
    interval: { left: facts.left.overs, returned: facts.returned.overs },
    moments,
    recordingGaps,
    lineage: [{ service: result.name, source: result.source, detail: result.detail }],
  };
}

export async function generateButterflyScenario(facts, candidateId) {
  const moment = facts.turningPoints.find((item) => item.id === candidateId);
  if (!moment) {
    const error = new Error("That turning-point candidate is not in this match interval.");
    error.status = 400;
    throw error;
  }
  const fallback = writeButterflyScenario(facts, moment);
  const result = await service(
    "Butterfly Effect alternate scenario",
    facts,
    async () => {
      const value = await ask(
        facts,
        `Create a clearly hypothetical alternate scenario based only on the supplied candidate ${JSON.stringify(moment)}. Describe a plausible change in the next phase and its uncertainties. Do not invent later events, give an alternate score, predict a winner, or state the hypothetical as fact. The narrative must explicitly say "Hypothetical only".`,
        butterflyScenarioSchema,
      );
      const prose = textsOf(value).join("\n");
      if (!/hypothetical/i.test(value.narrative)
        || /\b\d{1,3}\/\d{1,2}\b/.test(prose)
        || /\b(?:score|total)\s+(?:would|might|could|reach|be)\s+\d{1,3}\b/i.test(prose)) {
        throw new Error("Model scenario did not remain clearly hypothetical");
      }
      return value;
    },
    fallback,
  );
  const narrative = /hypothetical/i.test(result.value.narrative)
    ? result.value.narrative
    : `Hypothetical only. ${result.value.narrative}`;
  return {
    source: result.source,
    notice: result.source === "gemini"
      ? "This is a hypothetical interpretation based on the recorded turning point, not what happened."
      : `${result.detail} This alternate scenario is hypothetical, not a match fact.`,
    candidate: moment,
    hypothetical: { ...result.value, narrative },
    disclaimer: "Hypothetical only. The event feed does not contain the alternate deliveries, score, or result.",
  };
}

export async function generateWhatsNext(facts) {
  const fallback = { situations: writeWhatsNext(facts) };
  const result = await service(
    "What's Next match situations",
    facts,
    async () => {
      const value = await ask(
        facts,
        `Create exactly three useful situations for the next phase using only the supplied score, crease, quota, player statistics, and recent event data. Use these exact ids in order: ${fallback.situations.map((item) => item.id).join(", ")}. Include what to watch, why it matters, relevant player names, and the match context in each. Relevant players must be names present in the supplied player statistics or event feed. Ask questions rather than predicting results. Do not predict a winner or invent future events.`,
        whatsNextSchema,
      );
      const expectedIds = new Set(fallback.situations.map((item) => item.id));
      const playerNames = new Set([
        ...facts.batting.map((player) => player.name),
        ...facts.bowling.map((player) => player.name),
        ...facts.gapEvents.flatMap((event) => [event.batter, event.bowler].filter(Boolean)),
      ]);
      const ids = value.situations.map((item) => item.id);
      if (new Set(ids).size !== ids.length
        || ids.length !== expectedIds.size
        || ids.some((id) => !expectedIds.has(id))
        || value.situations.some((item) => item.relevantPlayers.some((name) => !playerNames.has(name)))) {
        throw new Error("Model watch situations did not match supplied situations or players");
      }
      return value;
    },
    fallback,
  );
  return {
    source: result.source,
    notice: result.source === "gemini"
      ? "Gemini generated these watch points from the supplied demo match data; they are not outcome predictions."
      : `${result.detail} Watch points use the supplied match data and are not outcome predictions.`,
    match: { teamA: facts.match.teamA, teamB: facts.match.teamB, tournament: facts.match.tournament },
    current: {
      score: `${facts.returned.runs}/${facts.returned.wickets}`,
      overs: facts.returned.overs,
      runRate: facts.returned.runRate,
      battingTeam: facts.match.battingTeam,
      bowlingTeam: facts.match.bowlingTeam,
    },
    situations: result.value.situations,
    lineage: [{ service: result.name, source: result.source, detail: result.detail }],
  };
}

export { buildFacts };
