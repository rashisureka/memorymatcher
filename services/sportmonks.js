const API_BASE = "https://cricket.sportmonks.com/api/v2.0";
const LIVE_INCLUDE = "localteam,visitorteam,league,runs";
const REQUEST_TIMEOUT_MS = 10000;

function providerError(message, status = 502) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function fetchFixtures(url, fetchImpl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw providerError(
        `SportMonks returned HTTP ${response.status}. Check the token, plan coverage, and request quota.`,
      );
    }

    const payload = await response.json();
    if (!Array.isArray(payload?.data)) {
      throw providerError("SportMonks returned an unexpected cricket data response.");
    }
    return payload.data;
  } catch (error) {
    if (error.status) throw error;
    if (error.name === "AbortError") {
      throw providerError("SportMonks did not respond before the request timed out.", 504);
    }
    throw providerError("Could not retrieve live cricket data from SportMonks.");
  } finally {
    clearTimeout(timeout);
  }
}

function getTeam(value) {
  if (!value || typeof value !== "object" || typeof value.name !== "string" || !value.name.trim()) {
    return null;
  }
  const name = value.name.trim();
  return {
    id: value.id,
    name,
    short: typeof value.code === "string" && value.code.trim()
      ? value.code.trim()
      : name.slice(0, 3).toUpperCase(),
  };
}

function latestTeamScore(runs, teamId) {
  if (!Array.isArray(runs) || teamId == null) return null;
  const teamRuns = runs
    .filter((run) => run && String(run.team_id) === String(teamId) && Number.isFinite(Number(run.inning)))
    .sort((left, right) => Number(right.inning) - Number(left.inning));
  const latest = teamRuns[0];
  if (!latest || !Number.isFinite(Number(latest.score))) return null;
  const wickets = Number.isFinite(Number(latest.wickets)) ? Number(latest.wickets) : null;
  return {
    runs: Number(latest.score),
    wickets,
    overs: Number.isFinite(Number(latest.overs)) ? String(latest.overs) : null,
  };
}

function normalizeFixture(fixture, isLive) {
  if (!fixture || fixture.id == null) return null;
  const teamA = getTeam(fixture.localteam);
  const teamB = getTeam(fixture.visitorteam);
  if (!teamA || !teamB) return null;

  const teamAScore = latestTeamScore(fixture.runs, fixture.localteam_id);
  const teamBScore = latestTeamScore(fixture.runs, fixture.visitorteam_id);
  return {
    id: String(fixture.id),
    isLive,
    teamA: { ...teamA, score: teamAScore },
    teamB: { ...teamB, score: teamBScore },
    competition: fixture.league?.name || fixture.stage?.name || "Cricket",
    format: typeof fixture.type === "string" && fixture.type ? fixture.type : "Cricket",
    status: typeof fixture.status === "string" && fixture.status
      ? fixture.status
      : (isLive ? "In progress" : "Scheduled"),
    note: typeof fixture.note === "string" ? fixture.note : "",
    startsAt: typeof fixture.starting_at === "string" ? fixture.starting_at : null,
    source: "SportMonks",
  };
}

function dateRange(now) {
  const start = new Date(now);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);
  return {
    start,
    end,
    fromDate: start.toISOString().slice(0, 10),
    throughDate: end.toISOString().slice(0, 10),
  };
}

export async function listLiveCricketMatches({
  apiToken,
  fetchImpl = globalThis.fetch,
  now = new Date(),
} = {}) {
  if (typeof apiToken !== "string" || !apiToken.trim()) {
    throw providerError("Set SPORTMONKS_CRICKET_API_TOKEN in the backend environment to enable live matches.", 503);
  }

  const { start, end, fromDate, throughDate } = dateRange(now);
  const makeUrl = (resource, filters = {}) => {
    const url = new URL(`${API_BASE}/${resource}`);
    url.searchParams.set("api_token", apiToken);
    url.searchParams.set("include", LIVE_INCLUDE);
    for (const [key, value] of Object.entries(filters)) url.searchParams.set(key, value);
    return url;
  };

  const liveUrl = makeUrl("livescores");
  const upcomingUrl = makeUrl("fixtures", {
    "filter[starts_between]": `${fromDate},${throughDate}`,
  });
  const [liveResult, upcomingResult] = await Promise.allSettled([
    fetchFixtures(liveUrl, fetchImpl),
    fetchFixtures(upcomingUrl, fetchImpl),
  ]);
  if (liveResult.status === "rejected" && upcomingResult.status === "rejected") {
    throw liveResult.reason;
  }

  const warnings = [];
  const liveFixtures = liveResult.status === "fulfilled" ? liveResult.value : [];
  const upcomingFixtures = upcomingResult.status === "fulfilled" ? upcomingResult.value : [];
  if (liveResult.status === "rejected") warnings.push("Live scores could not be loaded.");
  if (upcomingResult.status === "rejected") warnings.push("Upcoming fixtures could not be loaded.");

  const liveMatches = liveFixtures
    .map((fixture) => normalizeFixture(fixture, true))
    .filter(Boolean);
  const liveIds = new Set(liveMatches.map((match) => match.id));
  const upcomingMatches = upcomingFixtures
    .map((fixture) => normalizeFixture(fixture, false))
    .filter((match) => {
      if (!match || liveIds.has(match.id) || !match.startsAt) return false;
      const startTime = Date.parse(match.startsAt);
      return Number.isFinite(startTime) && startTime >= start.getTime() && startTime <= end.getTime();
    });

  return {
    matches: [...liveMatches, ...upcomingMatches].sort((left, right) => {
      if (left.isLive !== right.isLive) return left.isLive ? -1 : 1;
      return Date.parse(left.startsAt || "") - Date.parse(right.startsAt || "");
    }),
    warnings,
  };
}
