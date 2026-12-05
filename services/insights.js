import { heuristicImportance, runRate } from "./stats.js";

function scoreAt(event) {
  return event.isLegalBall ? `${event.inningsRuns}/${event.inningsWickets}` : null;
}

function makeMoment(event, category, title, factualSummary, evidence, importanceScore) {
  return {
    id: `${category}-${event.sequence}`,
    sequence: event.sequence,
    label: event.label,
    category,
    title,
    eventType: event.eventType,
    player: event.batter || event.bowler || null,
    bowler: event.bowler || null,
    score: scoreAt(event),
    description: event.description,
    factualSummary,
    evidence,
    importanceScore,
  };
}

export function identifyTurningPoints(facts) {
  const events = facts.gapEvents;
  const candidates = [];
  const overGroups = new Map();
  for (const event of events) {
    if (!event.isLegalBall) continue;
    if (!overGroups.has(event.overIndex)) overGroups.set(event.overIndex, []);
    overGroups.get(event.overIndex).push(event);
  }

  for (const event of events) {
    const importance = heuristicImportance(event, facts.preferences.players || []).score;
    if (event.eventType === "wicket") {
      candidates.push(makeMoment(
        event,
        "wicket",
        `Wicket · ${event.batter}`,
        event.description,
        {
          batterRuns: event.batterRuns,
          batterBalls: event.batterBalls,
          partnershipEnded: event.partnershipEnded,
          score: scoreAt(event),
        },
        importance,
      ));
    }
    if (event.partnershipMilestone) {
      candidates.push(makeMoment(
        event,
        "partnership",
        `${event.partnershipMilestone}-run partnership`,
        `The partnership crossed ${event.partnershipMilestone} runs at ${event.label}. ${event.description}`,
        { partnershipMilestone: event.partnershipMilestone, score: scoreAt(event) },
        38,
      ));
    }
    const recordedText = `${event.eventType} ${event.description} ${JSON.stringify(event.wicket || {})}`;
    if (/(?:dropped catch|catch dropped)/i.test(recordedText)) {
      candidates.push(makeMoment(event, "dropped-catch", "Dropped catch", event.description, { score: scoreAt(event) }, 45));
    }
    if (/(?:missed run[- ]?out|run[- ]?out missed)/i.test(recordedText)) {
      candidates.push(makeMoment(event, "missed-run-out", "Missed run-out", event.description, { score: scoreAt(event) }, 45));
    }
  }

  for (const [overIndex, balls] of overGroups) {
    const runs = balls.reduce((total, event) => total + event.runs, 0);
    const wickets = balls.filter((event) => event.wicket).length;
    const end = balls.at(-1);
    if (balls.length === 6 && runs >= 12) {
      candidates.push(makeMoment(
        end,
        "expensive-over",
        `High-scoring over · ${overIndex + 1}`,
        `The completed over at ${balls[0].label}–${end.scoreboardOvers} produced ${runs} runs${wickets ? ` and ${wickets} wicket${wickets === 1 ? "" : "s"}` : ""}, according to the six recorded legal deliveries.`,
        { over: overIndex + 1, legalBalls: balls.length, runs, wickets },
        34 + Math.min(20, runs),
      ));
    }
  }

  for (const event of events.filter((item) => item.eventType === "bowling-change")) {
    const balls = overGroups.get(event.overIndex) || [];
    if (!balls.length) continue;
    const runs = balls.reduce((total, ball) => total + ball.runs, 0);
    const wickets = balls.filter((ball) => ball.wicket).length;
    if (!wickets && runs < 10) continue;
    candidates.push(makeMoment(
      event,
      "bowling-change",
      `Bowling change · ${event.bowler}`,
      `${event.description} In the following recorded over, the attack conceded ${runs} runs${wickets ? ` and took ${wickets} wicket${wickets === 1 ? "" : "s"}` : ""} from ${balls.length} legal balls.`,
      { followingOver: event.overIndex + 1, legalBalls: balls.length, runs, wickets },
      32 + (wickets ? 18 : 0) + Math.min(runs, 12),
    ));
  }

  const legalBalls = events.filter((event) => event.isLegalBall);
  if (legalBalls.length >= 12) {
    const midpoint = Math.floor(legalBalls.length / 2);
    const earlier = legalBalls.slice(0, midpoint);
    const later = legalBalls.slice(midpoint);
    const earlierRuns = earlier.reduce((total, event) => total + event.runs, 0);
    const laterRuns = later.reduce((total, event) => total + event.runs, 0);
    const earlierRate = runRate(earlierRuns, earlier.length);
    const laterRate = runRate(laterRuns, later.length);
    if (laterRate >= earlierRate + 2.5) {
      const end = later.at(-1);
      candidates.push(makeMoment(
        end,
        "acceleration",
        "Scoring acceleration",
        `The later part of the missed interval scored at ${laterRate} runs per over across ${later.length} legal balls, compared with ${earlierRate} in the first ${earlier.length} legal balls.`,
        { earlierRuns, earlierBalls: earlier.length, earlierRate, laterRuns, laterBalls: later.length, laterRate },
        36 + Math.round(laterRate - earlierRate),
      ));
    }
  }

  const unique = new Map();
  for (const candidate of candidates) {
    if (!unique.has(candidate.id)) unique.set(candidate.id, candidate);
  }
  return [...unique.values()]
    .sort((a, b) => a.sequence - b.sequence || b.importanceScore - a.importanceScore)
    .slice(0, 20);
}
