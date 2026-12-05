import "dotenv/config";
import express from "express";
import { z } from "zod";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { buildIndiaAustraliaDemo, SHOWCASE } from "../data/buildDemoMatch.js";
import { getDemoMatch, listDemoMatches } from "../data/demoMatches.js";
import { readJsonFile, updateJsonFile } from "../services/jsonStore.js";
import { teams as cricketTeams } from "../src/data/fanOptions.js";
import {
  buildFacts,
  generateButterfly,
  generateButterflyScenario,
  generateRecap,
  generateWhatsNext,
} from "../services/ai.js";
import { boardFromSequence, checkpoints, sequenceAtLegalBalls } from "../services/stats.js";
import {
  advanceTrackingSequence,
  buildMissedSummary,
  buildTrackingState,
  initialTrackingSequence,
} from "../services/tracking.js";
import { listLiveCricketMatches } from "../services/sportmonks.js";

const app = express();
const port = Number(process.env.PORT) || 3001;
const dataDirectory = process.env.MATCH_MEMORY_DATA_DIR
  ? path.resolve(process.env.MATCH_MEMORY_DATA_DIR)
  : fileURLToPath(new URL("../data/", import.meta.url));
const dataFile = path.join(dataDirectory, "profile.json");
const matchSessionsFile = path.join(dataDirectory, "match-sessions.json");
const memoryFile = path.join(dataDirectory, "memory.json");
const emptyMemory = { recaps: [], bookmarks: [] };
const teamNames = new Set(cricketTeams.map((team) => team.name));
const defaults = {
  displayName: "Riley Fan",
  sport: "cricket",
  fanLevel: "casual",
  recapStyle: "quick",
  team: "India",
  players: [],
};
const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(50),
  sport: z.literal("cricket"),
  fanLevel: z.enum(["beginner", "casual", "expert"]),
  recapStyle: z.enum(["quick", "balanced", "detailed", "tactical"]),
  team: z.string().trim().min(1).max(60),
  players: z.array(z.string().trim().min(1).max(60)).max(20),
}).superRefine((profile, context) => {
  const team = cricketTeams.find((item) => item.name === profile.team);
  if (!team || !teamNames.has(profile.team)) {
    context.addIssue({ code: "custom", path: ["team"], message: "Choose a supported cricket team." });
    return;
  }
  profile.players.forEach((player, index) => {
    if (!team.players.includes(player)) {
      context.addIssue({ code: "custom", path: ["players", index], message: "Choose players from the selected team." });
    }
  });
});
const matchSessionInputSchema = z.object({
  leftSequence: z.number().int().positive(),
  returnSequence: z.number().int().positive(),
}).refine((value) => value.returnSequence > value.leftSequence, {
  message: "The return point has to come after the last ball you watched.",
});
const matchSessionSchema = z.object({
  matchId: z.string(),
  leftSequence: z.number().int().positive(),
  returnSequence: z.number().int().positive(),
  score: z.string(),
  overs: z.string(),
  updatedAt: z.string(),
  lastViewedSequence: z.number().int().positive().optional(),
  currentSequence: z.number().int().positive().optional(),
  leftScore: z.string().optional(),
  leftOvers: z.string().optional(),
  leftRuns: z.number().int().nonnegative().optional(),
  leftWickets: z.number().int().nonnegative().optional(),
  leftState: z.object({
    runs: z.number().int().nonnegative(),
    wickets: z.number().int().nonnegative(),
    overs: z.string(),
    label: z.string().nullable(),
    legalBalls: z.number().int().nonnegative(),
    runRate: z.number().nonnegative(),
    crease: z.array(z.object({
      name: z.string(),
      runs: z.number().int().nonnegative(),
      balls: z.number().int().nonnegative(),
      fours: z.number().int().nonnegative(),
      sixes: z.number().int().nonnegative(),
      onStrike: z.boolean(),
    })),
    bowler: z.string().nullable(),
    partnership: z.number().int().nonnegative(),
    sequence: z.number().int().nonnegative(),
    phase: z.enum(["in-progress", "innings-break"]),
    innings: z.number().int().positive(),
    battingTeam: z.string(),
  }).optional(),
  isAway: z.boolean().default(false),
});
const stepAwaySchema = z.object({
  lastViewedSequence: z.number().int().positive(),
});
const recapRecordSchema = z.object({
  id: z.string().uuid(),
  savedAt: z.string(),
  result: z.record(z.string(), z.unknown()),
}).strict();
const bookmarkSchema = z.object({
  id: z.string().uuid(),
  matchId: z.string().trim().min(1).max(100),
  sequence: z.number().int().positive(),
  savedAt: z.string(),
}).strict();
const memorySchema = z.object({
  recaps: z.array(recapRecordSchema).max(100),
  bookmarks: z.array(bookmarkSchema).max(500),
}).strict();
const bookmarkInputSchema = z.object({
  matchId: z.string().trim().min(1).max(100),
  sequence: z.number().int().positive(),
}).strict();

app.use(express.json({ limit: "32kb" }));

async function loadProfile() {
  return readJsonFile(dataFile, defaults, (stored) => profileSchema.parse(stored));
}

async function loadMatchSessions() {
  return readJsonFile(matchSessionsFile, [], (stored) => z.array(matchSessionSchema).parse(stored));
}

async function loadMemory() {
  return readJsonFile(memoryFile, emptyMemory, (stored) => memorySchema.parse(stored));
}

function publicBookmark(bookmark) {
  const demo = getDemoMatch(bookmark.matchId);
  const event = demo?.events.find((item) => item.sequence === bookmark.sequence);
  if (!event) return null;
  return {
    ...bookmark,
    match: demo.match,
    event,
  };
}

function recapSummary(record) {
  const result = record.result;
  return {
    id: record.id,
    savedAt: record.savedAt,
    source: result.source,
    selectedMode: result.selectedMode,
    match: result.match,
    left: result.left,
    returned: result.returned,
    missedEventCount: result.missedEventCount,
    summary: result.recap?.text || "",
  };
}

app.get("/api/health", (_request, response) => {
  response.json({
    status: "ok",
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    liveDataConfigured: Boolean(process.env.SPORTMONKS_CRICKET_API_TOKEN),
  });
});

app.get("/api/profile", async (_request, response, next) => {
  try {
    response.json(await loadProfile());
  } catch (error) {
    next(error);
  }
});

app.put("/api/profile", async (request, response, next) => {
  const parsed = profileSchema.safeParse(request.body);
  if (!parsed.success) {
    return response.status(400).json({ error: "Profile details are invalid.", issues: parsed.error.issues });
  }
  try {
    await updateJsonFile(dataFile, defaults, (stored) => profileSchema.parse(stored), () => parsed.data);
    response.json(parsed.data);
  } catch (error) {
    next(error);
  }
});

app.get("/api/match/demo", (_request, response) => {
  const { match, events } = buildIndiaAustraliaDemo();
  response.json({ match, checkpoints: checkpoints(events), events });
});

app.get("/api/matches", (_request, response) => {
  const matches = listDemoMatches();
  response.json({ featuredMatchId: matches[0].id, matches });
});

app.get("/api/live-matches", async (_request, response, next) => {
  try {
    const result = await listLiveCricketMatches({
      apiToken: process.env.SPORTMONKS_CRICKET_API_TOKEN,
    });
    response.json({
      configured: true,
      source: "SportMonks",
      fetchedAt: new Date().toISOString(),
      ...result,
    });
  } catch (error) {
    if (error.status === 503) {
      return response.status(503).json({
        configured: false,
        source: "SportMonks",
        matches: [],
        error: error.message,
      });
    }
    next(error);
  }
});

app.get("/api/matches/:matchId", (request, response) => {
  const match = getDemoMatch(request.params.matchId);
  if (!match) return response.status(404).json({ error: "That demo match was not found." });
  response.json(match);
});

app.get("/api/matches/:matchId/events", (request, response) => {
  const demo = getDemoMatch(request.params.matchId);
  if (!demo) return response.status(404).json({ error: "That demo match was not found." });
  if (!demo.trackingAvailable) {
    return response.status(409).json({ error: "This simulated fixture has no ball-by-ball tracking feed." });
  }
  response.json({ matchId: request.params.matchId, events: demo.events });
});

app.post("/api/match-sessions/:matchId/start", async (request, response, next) => {
  const demo = getDemoMatch(request.params.matchId);
  if (!demo) return response.status(404).json({ error: "That demo match was not found." });
  if (!demo.trackingAvailable) {
    return response.status(409).json({ error: "This simulated fixture has no ball-by-ball session to start." });
  }
  try {
    let session;
    let created = false;
    await updateJsonFile(
      matchSessionsFile,
      [],
      (stored) => z.array(matchSessionSchema).parse(stored),
      (sessions) => {
        const existing = sessions.find((item) => item.matchId === request.params.matchId);
        if (existing) {
          session = existing;
          return sessions;
        }
        created = true;
        const currentSequence = initialTrackingSequence(demo.events);
        const board = boardFromSequence(demo.events, currentSequence);
        session = matchSessionSchema.parse({
          matchId: request.params.matchId,
          leftSequence: currentSequence,
          returnSequence: currentSequence,
          lastViewedSequence: currentSequence,
          currentSequence,
          leftScore: `${board.runs}/${board.wickets}`,
          leftOvers: board.overs,
          leftRuns: board.runs,
          leftWickets: board.wickets,
          leftState: board,
          score: `${board.runs}/${board.wickets}`,
          overs: board.overs,
          isAway: false,
          updatedAt: new Date().toISOString(),
        });
        return [session, ...sessions].slice(0, 20);
      },
    );
    response.status(created ? 201 : 200).json({ session });
  } catch (error) {
    next(error);
  }
});

app.get("/api/match-tracking/:matchId", async (request, response, next) => {
  const demo = getDemoMatch(request.params.matchId);
  if (!demo) return response.status(404).json({ error: "That demo match was not found." });
  if (!demo.trackingAvailable) {
    return response.status(409).json({ error: "This simulated fixture has no ball-by-ball tracking feed." });
  }
  try {
    const sessions = await loadMatchSessions();
    const session = sessions.find((item) => item.matchId === request.params.matchId) || null;
    const currentSequence = session?.currentSequence || session?.returnSequence || initialTrackingSequence(demo.events);
    const state = buildTrackingState(demo.events, currentSequence);
    const lastViewedSequence = session?.lastViewedSequence || session?.leftSequence;
    const missed = session && !session.isAway && session.returnSequence > lastViewedSequence
      ? buildMissedSummary(demo.events, session.lastViewedSequence || session.leftSequence, session.returnSequence)
      : null;
    response.json({
      match: demo.match,
      tracking: state,
      session,
      missed,
      notice: "This is a simulated match feed. Scores and events are not live.",
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/match-tracking/:matchId/step-away", async (request, response, next) => {
  const parsed = stepAwaySchema.safeParse(request.body);
  if (!parsed.success) {
    return response.status(400).json({ error: "Choose a valid event sequence before stepping away.", issues: parsed.error.issues });
  }
  const demo = getDemoMatch(request.params.matchId);
  if (!demo) return response.status(404).json({ error: "That demo match was not found." });
  if (!demo.trackingAvailable) {
    return response.status(409).json({ error: "This simulated fixture has no ball-by-ball tracking feed." });
  }
  const event = demo.events.find((item) => item.sequence === parsed.data.lastViewedSequence);
  if (!event) return response.status(400).json({ error: "That event sequence is not in this match feed." });
  try {
    let result;
    await updateJsonFile(
      matchSessionsFile,
      [],
      (stored) => z.array(matchSessionSchema).parse(stored),
      (sessions) => {
        const prior = sessions.find((item) => item.matchId === request.params.matchId);
        const currentSequence = prior?.currentSequence || prior?.returnSequence || initialTrackingSequence(demo.events);
        if (event.sequence > currentSequence) {
          const error = new Error("You cannot save an event that has not happened in the simulated match yet.");
          error.status = 400;
          throw error;
        }
        const board = boardFromSequence(demo.events, event.sequence);
        const session = matchSessionSchema.parse({
          matchId: request.params.matchId,
          leftSequence: event.sequence,
          returnSequence: currentSequence,
          lastViewedSequence: event.sequence,
          currentSequence,
          leftScore: `${board.runs}/${board.wickets}`,
          leftOvers: board.overs,
          leftRuns: board.runs,
          leftWickets: board.wickets,
          leftState: board,
          score: `${board.runs}/${board.wickets}`,
          overs: board.overs,
          isAway: true,
          updatedAt: new Date().toISOString(),
        });
        result = { session, tracking: buildTrackingState(demo.events, currentSequence) };
        return [session, ...sessions.filter((item) => item.matchId !== session.matchId)].slice(0, 20);
      },
    );
    response.json(result);
  } catch (error) {
    next(error);
  }
});

app.post("/api/match-tracking/:matchId/return", async (request, response, next) => {
  const demo = getDemoMatch(request.params.matchId);
  if (!demo) return response.status(404).json({ error: "That demo match was not found." });
  if (!demo.trackingAvailable) {
    return response.status(409).json({ error: "This simulated fixture has no ball-by-ball tracking feed." });
  }
  try {
    let result;
    await updateJsonFile(
      matchSessionsFile,
      [],
      (stored) => z.array(matchSessionSchema).parse(stored),
      (sessions) => {
        const prior = sessions.find((item) => item.matchId === request.params.matchId);
        if (!prior || !prior.isAway) {
          const error = new Error("Save a match checkpoint with “I’m Stepping Away” before returning.");
          error.status = 409;
          throw error;
        }
        const lastViewedSequence = prior.lastViewedSequence || prior.leftSequence;
        const currentSequence = advanceTrackingSequence(demo.events, prior.currentSequence || prior.returnSequence);
        const currentBoard = boardFromSequence(demo.events, currentSequence);
        const missed = buildMissedSummary(demo.events, lastViewedSequence, currentSequence);
        const session = matchSessionSchema.parse({
          ...prior,
          lastViewedSequence,
          leftSequence: lastViewedSequence,
          returnSequence: currentSequence,
          currentSequence,
          score: `${currentBoard.runs}/${currentBoard.wickets}`,
          overs: currentBoard.overs,
          isAway: false,
          updatedAt: new Date().toISOString(),
        });
        result = {
          match: demo.match,
          session,
          tracking: buildTrackingState(demo.events, currentSequence),
          missed,
          notice: "Simulated match events advanced while you were away. This is not a live score update.",
        };
        return [session, ...sessions.filter((item) => item.matchId !== session.matchId)].slice(0, 20);
      },
    );
    response.json(result);
  } catch (error) {
    next(error);
  }
});

app.get("/api/match-sessions", async (_request, response, next) => {
  try {
    const sessions = await loadMatchSessions();
    response.json(sessions.map((session) => ({
      ...session,
      match: listDemoMatches().find((match) => match.id === session.matchId) || null,
    })));
  } catch (error) {
    next(error);
  }
});

app.put("/api/match-sessions/:matchId", async (request, response, next) => {
  const parsed = matchSessionInputSchema.safeParse(request.body);
  if (!parsed.success) {
    return response.status(400).json({ error: "Choose valid match checkpoints.", issues: parsed.error.issues });
  }
  const demo = getDemoMatch(request.params.matchId);
  if (!demo) return response.status(404).json({ error: "That demo match was not found." });
  if (!demo.trackingAvailable) {
    return response.status(409).json({ error: "This simulated fixture does not have a ball-by-ball tracking feed yet." });
  }
  const leftEvent = demo.events.find((event) => event.sequence === parsed.data.leftSequence && event.isLegalBall);
  const returnEvent = demo.events.find((event) => event.sequence === parsed.data.returnSequence && event.isLegalBall);
  if (!leftEvent || !returnEvent) {
    return response.status(400).json({ error: "Choose two legal deliveries from the match feed." });
  }
  try {
    let savedSession;
    await updateJsonFile(
      matchSessionsFile,
      [],
      (stored) => z.array(matchSessionSchema).parse(stored),
      (sessions) => {
        const board = boardFromSequence(demo.events, parsed.data.returnSequence);
        savedSession = matchSessionSchema.parse({
          matchId: request.params.matchId,
          leftSequence: parsed.data.leftSequence,
          returnSequence: parsed.data.returnSequence,
          score: `${board.runs}/${board.wickets}`,
          overs: board.overs,
          lastViewedSequence: parsed.data.leftSequence,
          currentSequence: parsed.data.returnSequence,
          leftScore: `${boardFromSequence(demo.events, parsed.data.leftSequence).runs}/${boardFromSequence(demo.events, parsed.data.leftSequence).wickets}`,
          leftOvers: boardFromSequence(demo.events, parsed.data.leftSequence).overs,
          isAway: false,
          updatedAt: new Date().toISOString(),
        });
        return [savedSession, ...sessions.filter((item) => item.matchId !== savedSession.matchId)].slice(0, 20);
      },
    );
    response.json(savedSession);
  } catch (error) {
    next(error);
  }
});

app.get("/api/recaps", async (request, response, next) => {
  const leftSequence = request.query.leftSequence === undefined ? undefined : Number(request.query.leftSequence);
  const returnSequence = request.query.returnSequence === undefined ? undefined : Number(request.query.returnSequence);
  if ((leftSequence !== undefined && !Number.isInteger(leftSequence))
    || (returnSequence !== undefined && !Number.isInteger(returnSequence))) {
    return response.status(400).json({ error: "Recap sequence filters must be integer event IDs." });
  }
  try {
    const memory = await loadMemory();
    const filtered = memory.recaps.filter((record) => (
      (leftSequence === undefined || record.result.sequenceInterval?.leftSequence === leftSequence)
      && (returnSequence === undefined || record.result.sequenceInterval?.returnSequence === returnSequence)
    ));
    response.json({ recaps: filtered.map(recapSummary) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/recaps/:recapId", async (request, response, next) => {
  try {
    const memory = await loadMemory();
    const record = memory.recaps.find((item) => item.id === request.params.recapId);
    if (!record) return response.status(404).json({ error: "That saved recap was not found." });
    response.json(record.result);
  } catch (error) {
    next(error);
  }
});

app.get("/api/bookmarks", async (request, response, next) => {
  try {
    const memory = await loadMemory();
    const bookmarks = memory.bookmarks
      .filter((item) => !request.query.matchId || item.matchId === request.query.matchId)
      .map(publicBookmark)
      .filter(Boolean);
    response.json({ bookmarks });
  } catch (error) {
    next(error);
  }
});

app.post("/api/bookmarks", async (request, response, next) => {
  const parsed = bookmarkInputSchema.safeParse(request.body);
  if (!parsed.success) {
    return response.status(400).json({ error: "Choose a valid match event to bookmark.", issues: parsed.error.issues });
  }
  const demo = getDemoMatch(parsed.data.matchId);
  if (!demo) return response.status(404).json({ error: "That demo match was not found." });
  if (!demo.trackingAvailable) {
    return response.status(409).json({ error: "This simulated fixture has no bookmarkable ball-by-ball events." });
  }
  const event = demo.events.find((item) => item.sequence === parsed.data.sequence);
  if (!event) return response.status(404).json({ error: "That event is not in this match feed." });
  try {
    let bookmark;
    let alreadySaved = false;
    await updateJsonFile(memoryFile, emptyMemory, (stored) => memorySchema.parse(stored), (memory) => {
      const current = memory.bookmarks.find((item) => item.matchId === parsed.data.matchId && item.sequence === event.sequence);
      bookmark = current || bookmarkSchema.parse({
        id: randomUUID(),
        matchId: parsed.data.matchId,
        sequence: event.sequence,
        savedAt: new Date().toISOString(),
      });
      alreadySaved = Boolean(current);
      return current ? memory : { ...memory, bookmarks: [bookmark, ...memory.bookmarks].slice(0, 500) };
    });
    response.status(alreadySaved ? 200 : 201).json({ bookmark: publicBookmark(bookmark), alreadySaved });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/bookmarks/:bookmarkId", async (request, response, next) => {
  const id = z.string().uuid().safeParse(request.params.bookmarkId);
  if (!id.success) return response.status(400).json({ error: "Choose a valid bookmark." });
  try {
    let removed = false;
    await updateJsonFile(memoryFile, emptyMemory, (stored) => memorySchema.parse(stored), (memory) => {
      removed = memory.bookmarks.some((item) => item.id === id.data);
      return { ...memory, bookmarks: memory.bookmarks.filter((item) => item.id !== id.data) };
    });
    if (!removed) return response.status(404).json({ error: "That bookmark was not found." });
    response.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get("/api/memory", async (_request, response, next) => {
  try {
    const memory = await loadMemory();
    response.json({
      recaps: memory.recaps.map(recapSummary),
      bookmarks: memory.bookmarks.map(publicBookmark).filter(Boolean),
      storage: "single-user local JSON demo storage",
    });
  } catch (error) {
    next(error);
  }
});

async function makeFacts(request, response) {
  const { match, events } = buildIndiaAustraliaDemo();
  const profile = await loadProfile();
  const bodySchema = z.object({
    leftSequence: z.number().int().optional(),
    returnSequence: z.number().int().optional(),
    candidateId: z.string().trim().min(1).max(100).optional(),
    mode: z.enum(["30s", "1m", "deep-dive"]).optional(),
    length: z.enum(["15s", "30s", "1m", "3m"]).optional(),
  }).passthrough();
  const parsed = bodySchema.safeParse(request.body || {});
  if (!parsed.success) {
    response.status(400).json({ error: "Choose valid match checkpoints.", issues: parsed.error.issues });
    return null;
  }
  const leftSequence = parsed.data.leftSequence
    ?? sequenceAtLegalBalls(events, SHOWCASE.leaveLegalBalls);
  const returnSequence = parsed.data.returnSequence
    ?? sequenceAtLegalBalls(events, SHOWCASE.returnLegalBalls);
  try {
    return {
      facts: buildFacts({
        match,
        events,
        leftSequence,
        returnSequence,
        preferences: profile,
        displayName: profile.displayName,
      }),
      candidateId: parsed.data.candidateId,
      length: parsed.data.mode || parsed.data.length || "30s",
    };
  } catch (error) {
    response.status(error.status || 400).json({ error: error.message });
    return null;
  }
}

app.post("/api/recap", async (request, response, next) => {
  try {
    const input = await makeFacts(request, response);
    if (!input) return;
    const recap = await generateRecap(input);
    const savedAt = new Date().toISOString();
    const savedResult = { ...recap, id: randomUUID(), savedAt };
    const record = recapRecordSchema.parse({ id: savedResult.id, savedAt, result: savedResult });
    await updateJsonFile(memoryFile, emptyMemory, (stored) => memorySchema.parse(stored), (memory) => ({
      ...memory,
      recaps: [record, ...memory.recaps].slice(0, 100),
    }));
    response.json(savedResult);
  } catch (error) {
    next(error);
  }
});

app.post("/api/butterfly-effect", async (request, response, next) => {
  try {
    const input = await makeFacts(request, response);
    if (!input) return;
    response.json(await generateButterfly(input.facts));
  } catch (error) {
    next(error);
  }
});

app.post("/api/butterfly-effect/scenario", async (request, response, next) => {
  const parsed = z.object({ candidateId: z.string().trim().min(1).max(100) }).safeParse(request.body || {});
  if (!parsed.success) {
    return response.status(400).json({ error: "Select a recorded turning point before exploring an alternate scenario." });
  }
  try {
    const input = await makeFacts(request, response);
    if (!input) return;
    response.json(await generateButterflyScenario(input.facts, parsed.data.candidateId));
  } catch (error) {
    if (error.status === 400) return response.status(400).json({ error: error.message });
    next(error);
  }
});

app.post("/api/whats-next", async (request, response, next) => {
  try {
    const input = await makeFacts(request, response);
    if (!input) return;
    response.json(await generateWhatsNext(input.facts));
  } catch (error) {
    next(error);
  }
});

app.use("/api", (_request, response) => {
  response.status(404).json({ error: "That API endpoint was not found." });
});

const webRoot = fileURLToPath(new URL("../dist/", import.meta.url));
if (existsSync(webRoot)) {
  app.use(express.static(webRoot));
  app.get("*", (_request, response) => {
    response.sendFile(path.join(webRoot, "index.html"));
  });
}

app.use((error, _request, response, _next) => {
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
    ? error.status
    : 500;
  if (status >= 500) console.error("API request failed:", error);
  response.status(status).json({
    error: status === 500 ? "The server could not complete that request." : error.message,
  });
});

const currentFile = fileURLToPath(import.meta.url);
const isMain = process.argv[1] && path.resolve(process.argv[1]) === currentFile;
if (isMain) {
  app.listen(port, () => {
    console.log(`MATCH MEMORY API listening on http://localhost:${port}`);
  });
}

export default app;
