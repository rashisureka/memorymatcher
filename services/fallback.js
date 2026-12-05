import { heuristicImportance } from "./stats.js";

function creaseText(crease) {
  if (!crease?.length) return "The not-out batters are unavailable in the feed.";
  return crease
    .map((player) => `${player.name} ${player.runs} off ${player.balls}${player.onStrike ? ", facing the next ball" : ""}`)
    .join("; ");
}

function turningSentence(facts) {
  const event = facts.turningPoint;
  if (!event) return "No single delivery in this gap stands above the others in the demo importance scale.";
  if (event.eventType === "wicket") {
    return `The heaviest moment is ${event.label}, when ${event.batter} is out for ${event.batterRuns} off ${event.batterBalls}. ${event.description}`;
  }
  return `The highest-ranked moment on the demo scale is ${event.label}: ${event.description}`;
}

export function writeRecap(facts, length) {
  const tone = facts.preferences.fanLevel;
  const style = facts.preferences.recapStyle;
  const { left, returned, delta } = facts;

  if (length === "15s") {
    const beginner = tone === "beginner" ? " A wicket means a batter was out, and an over is six legal balls." : "";
    return [
      `You left at ${left.runs}/${left.wickets} after ${left.overs} overs and came back to ${returned.runs}/${returned.wickets} after ${returned.overs}: ${delta.runs} runs and ${delta.wickets} wickets.`,
      turningSentence(facts),
      `${beginner} Those figures are the demo scorecard. Which moment is called the turning point is an interpretation.`.trim(),
    ].join(" ");
  }

  const parts = [];
  if (tone === "beginner") {
    parts.push(`An over is six legal balls, and a wicket means a batter was out. You stepped away with India on ${left.runs}/${left.wickets} after ${left.overs} overs (${creaseText(left.crease)}). You returned to ${returned.runs}/${returned.wickets} after ${returned.overs} overs. The gap is ${delta.runs} runs and ${delta.wickets} wickets from ${delta.legalBalls} legal balls, which is ${delta.overs} overs.`);
  } else if (tone === "expert") {
    parts.push(`India moved from ${left.runs}/${left.wickets} in ${left.overs} overs at ${left.runRate} an over to ${returned.runs}/${returned.wickets} in ${returned.overs} at ${returned.runRate}. Across ${delta.legalBalls} legal balls the gap produced ${delta.runs} runs and ${delta.wickets} wickets at ${facts.situation.gapRate} an over, with ${delta.fours} fours and ${delta.sixes} sixes.`);
  } else {
    parts.push(`You left India at ${left.runs}/${left.wickets} after ${left.overs} overs, with ${creaseText(left.crease)}. You came back to ${returned.runs}/${returned.wickets} after ${returned.overs} overs. The missed slice is ${delta.runs} runs and ${delta.wickets} wickets.`);
  }

  parts.push(turningSentence(facts));

  const wickets = facts.gapEvents.filter((event) => event.eventType === "wicket");
  if ((length === "1m" || length === "3m" || style === "detailed") && wickets.length) {
    const list = wickets
      .map((event) => `${event.batter} on ${event.label} at ${event.inningsRuns}/${event.inningsWickets}`)
      .join("; ");
    parts.push(`Wickets while you were away, in order: ${list}.`);
  }

  if (length === "3m" || (style === "detailed" && length === "1m")) {
    parts.push(overByOver(facts.gapEvents));
  }

  if ((tone === "expert" || style === "tactical") && style !== "quick") {
    const slower = facts.situation.gapRate < facts.situation.leaveRate;
    parts.push(`Before you left, the innings rate was ${facts.situation.leaveRate}. During the gap it was ${facts.situation.gapRate}, so the scoring ${slower ? "cooled" : "lifted"} while wickets fell. ${quotaSentence(facts)} That reading of the phase is an interpretation; the rates are counted from the ball log.`);
  } else if (style === "tactical") {
    parts.push(quotaSentence(facts));
  }

  if (tone === "beginner" && length !== "30s") {
    parts.push("Strike rate is runs per 100 balls. A four stays along the ground and a six clears the boundary. The score after a wicket is written as runs/wickets, so 126/4 means 126 runs and 4 batters out.");
  }

  parts.push(favouriteLine(facts, length));
  parts.push("Scores, wickets, overs and player figures come from the supplied demo feed. Emphasis, importance and any projection are interpretations, not extra facts.");
  return parts.filter(Boolean).join("\n\n");
}

export function writeStructuredRecap(facts) {
  const keyMoments = [...facts.gapEvents]
    .map((event) => ({ event, ...heuristicImportance(event, facts.preferences.players || []) }))
    .sort((a, b) => b.score - a.score || a.event.sequence - b.event.sequence)
    .slice(0, 8)
    .map(({ event }) => ({
      sequence: event.sequence,
      analysis: fallbackReason(event, facts.preferences.players || []),
    }));
  const allEvents = facts.gapEvents.map((event) => {
    const player = event.batter || event.bowler || "Player unavailable";
    return `Event #${event.sequence} · innings ${event.innings} · ${event.label} · ${player}: ${event.description}`;
  });
  const favouritePlayerInsights = facts.favouritePlayers.map((player) => {
    if (!player.available) {
      return {
        player: player.name,
        insight: `A batting or bowling record for ${player.name} is unavailable in the supplied feed through ${facts.returned.overs} overs. The missing record is not treated as zero.`,
      };
    }
    const details = [];
    if (player.batting) {
      details.push(`${player.name} made ${player.batting.runs} from ${player.batting.balls} balls in the innings (${player.batting.dismissal})`);
      details.push(player.gap.battingBalls
        ? `${player.gap.battingRuns} runs from ${player.gap.battingBalls} balls while you were away`
        : "did not face a ball during the missed interval");
    }
    if (player.bowling) {
      details.push(`${player.name} bowled ${player.bowling.overs} overs for ${player.bowling.runs} runs and ${player.bowling.wickets} wickets`);
      if (player.gap.bowlingOvers !== "0.0") {
        details.push(`${player.gap.bowlingWickets} wickets for ${player.gap.bowlingRuns} runs in the missed interval`);
      }
    }
    return { player: player.name, insight: `${details.join("; ")}. All figures come from the supplied ball log.` };
  });
  const momentumAnalysis = facts.delta.legalBalls
    ? `During the missed interval, ${facts.match.battingTeam} added ${facts.delta.runs} runs and lost ${facts.delta.wickets} wickets from ${facts.delta.legalBalls} legal balls, scoring at ${facts.situation.gapRate} runs per over. Before you left, the rate was ${facts.situation.leaveRate}; at your return, it was ${facts.returned.runRate}. The scoring rate ${facts.situation.gapRate >= facts.situation.leaveRate ? "rose" : "fell"} across these measured windows. That rate comparison helps describe momentum; it is an interpretation, not a match result.`
    : "No legal deliveries were recorded in the supplied missed interval, so a scoring-rate comparison is unavailable.";
  const currentMatchSituation = facts.situation.ballsLeft
    ? `At ${facts.returned.overs} overs, ${facts.match.battingTeam} are ${facts.returned.runs}/${facts.returned.wickets}, with ${facts.situation.wicketsInHand} wickets in hand and ${facts.situation.ballsLeft} legal balls remaining in the supplied innings. The current run rate is ${facts.returned.runRate} per over. These figures describe the score at your return; they do not predict the final total.`
    : `The supplied demo innings ends at ${facts.returned.runs}/${facts.returned.wickets} after ${facts.returned.overs} overs. No legal balls remain in this innings, and the opposing team's chase is not included in the feed, so its status is unavailable.`;

  return {
    short_summary: writeRecap(facts, "30s"),
    detailed_summary: writeRecap(facts, "1m"),
    deep_dive: [
      writeRecap(facts, "3m"),
      "Ball-by-ball sequence for the missed interval:",
      allEvents.length ? allEvents.join("\n") : "No missed events are available in the supplied feed.",
    ].join("\n\n"),
    key_moments: keyMoments,
    favourite_player_insights: favouritePlayerInsights,
    momentum_analysis: momentumAnalysis,
    current_match_situation: currentMatchSituation,
  };
}

function overByOver(gapEvents) {
  const groups = new Map();
  for (const event of gapEvents) {
    if (!event.isLegalBall) continue;
    if (!groups.has(event.overIndex)) groups.set(event.overIndex, []);
    groups.get(event.overIndex).push(event);
  }
  const lines = [];
  for (const balls of groups.values()) {
    const runs = balls.reduce((sum, ball) => sum + ball.runs, 0);
    const bowler = balls[0].bowler;
    const dismissals = balls.filter((ball) => ball.wicket);
    let line = `${balls[0].label} to ${balls.at(-1).scoreboardOvers}: ${bowler} concedes ${runs} ${runs === 1 ? "run" : "runs"}.`;
    if (dismissals.length) {
      line += ` ${dismissals.map((ball) => `${ball.batter} is out at ${ball.inningsRuns}/${ball.inningsWickets}.`).join(" ")}`;
    }
    lines.push(line);
  }
  return lines.join(" ");
}

function quotaSentence(facts) {
  const used = facts.situation.quota
    .filter((bowler) => bowler.wickets > 0)
    .map((bowler) => `${bowler.name} ${bowler.wickets} for ${bowler.runs} from ${bowler.overs}`);
  if (!used.length) return "No bowler in the supplied feed has a wicket by your return point.";
  return `Wickets on the card by your return: ${used.join("; ")}.`;
}

function favouriteLine(facts, length) {
  const focus = facts.focus;
  if (!focus?.name || focus.mode === "unavailable") {
    return focus?.name
      ? `${focus.name} has no batting or bowling record in the feed up to ${facts.returned.overs} overs, so a personal stat line is unavailable.`
      : "No favourite player is selected, so the recap stays with the match rather than a personal stat line.";
  }
  if (focus.mode === "bowling") {
    return `${focus.name}, a bowler you follow, has ${focus.wickets} wickets for ${focus.runs} from ${focus.overs} by ${facts.returned.overs} overs. ${focus.ballsRemainingInQuota} legal balls remain in a four-over quota.`;
  }
  if (length === "30s" && facts.preferences.recapStyle === "quick") {
    return `${focus.name}: ${focus.runs} off ${focus.balls}, ${focus.dismissal}.`;
  }
  const gap = focus.gapBalls
    ? `During the gap, ${focus.name} scored ${focus.gapRuns} from ${focus.gapBalls} balls.`
    : `${focus.name} did not face in the missed overs, and the other wickets still count.`;
  return `${focus.name} is on ${focus.runs} off ${focus.balls} at your return (${focus.dismissal}), with ${focus.fours} fours and ${focus.sixes} sixes. ${gap}`;
}

export function writePlayerInsight(facts) {
  const focus = facts.focus;
  const tone = facts.preferences.fanLevel;
  if (!focus?.name || focus.mode === "unavailable") {
    const who = focus?.name || "The selected player";
    return `${who} has no batting or bowling record in the supplied feed up to ${facts.returned.overs} overs. That stat line is unavailable. It is not assumed to be zero.`;
  }
  if (focus.mode === "bowling") {
    const plain = tone === "beginner" ? " Economy is the runs a bowler concedes per over." : "";
    return `By ${facts.returned.overs} overs, ${focus.name} has bowled ${focus.overs} for ${focus.runs} runs and ${focus.wickets} wickets, economy ${focus.economy}.${plain} ${focus.ballsRemainingInQuota} legal balls remain in a four-over T20 quota. The quota is the format rule applied to balls already bowled, not a prediction of the next over.`;
  }
  const sr = focus.strikeRate == null
    ? "Strike rate is unavailable because no ball was faced."
    : `The strike rate is ${focus.strikeRate}.`;
  const plain = tone === "beginner"
    ? " Strike rate means runs per 100 balls. Fours stay on the ground and sixes clear the rope."
    : "";
  const gap = focus.gapBalls
    ? ` In the overs you missed, ${focus.name} made ${focus.gapRuns} from ${focus.gapBalls} balls.`
    : ` ${focus.name} did not face a ball in the missed window.`;
  const expert = tone === "expert"
    ? ` The boundary count is ${focus.fours} fours and ${focus.sixes} sixes from ${focus.balls} balls in this slice of the innings.`
    : ` Boundaries in this slice: ${focus.fours} fours and ${focus.sixes} sixes.`;
  return `As of ${facts.returned.overs} overs, ${focus.name} has ${focus.runs} off ${focus.balls}, ${focus.dismissal}. ${sr}${expert}${gap}${plain} Every count is taken from the ball log.`;
}

export function writeTurning(facts) {
  const event = facts.turningPoint;
  if (!event) {
    return {
      why: "No delivery in this gap stands out on the demo importance scale.",
      beneficiary: null,
    };
  }
  if (event.eventType === "wicket") {
    return {
      why: `${event.batter}'s dismissal at ${event.label} carries the most weight in the gap. ${event.batter} had ${event.batterRuns} off ${event.batterBalls}, and the partnership ends at ${event.partnershipEnded}. A boundary adds runs; this ball changes who is batting. Calling it the turning point is an interpretation. The dismissal itself is on the scorecard.`,
      beneficiary: facts.match.bowlingTeam,
    };
  }
  return {
    why: `${event.description} It ranks highest on the demo scale for this gap. That ranking is an interpretation, and the ball itself is on the log.`,
    beneficiary: facts.match.battingTeam,
  };
}

export function fallbackReason(event) {
  const ranked = heuristicImportance(event);
  if (event.eventType === "wicket") {
    return `This wicket ranks high because ${event.batter} had ${event.batterRuns} and the partnership ends at ${event.partnershipEnded}. The ranking is an interpretation. The dismissal is a fact.`;
  }
  if (event.eventType === "six") {
    return "A six changes the over quickly. In this gap it still sits below a wicket, because a wicket removes a batter.";
  }
  if (event.eventType === "boundary") {
    return "A boundary is useful scoring. It ranks below the wickets in this gap, which changed the batters at the crease.";
  }
  if (event.eventType === "bowling-change") {
    return "A new bowler changes the matchup. The change is a fact. How much it mattered depends on the balls that followed, which is an interpretation.";
  }
  if (event.partnershipMilestone) {
    return `The partnership crossed ${event.partnershipMilestone} on this ball. It is a milestone on the log, not a dismissal.`;
  }
  return ranked.band === "low"
    ? "This delivery keeps the over complete. It is context, not a turning point."
    : "This delivery is part of the scoring pattern. Its rank is an interpretation of the phase.";
}

export function writeWhatsNext(facts) {
  const situation = facts.situation;
  const crease = situation.notOut || [];
  const facing = crease.find((player) => player.onStrike);
  const pair = crease.length
    ? crease.map((player) => `${player.name} ${player.runs}* off ${player.balls}`).join(" and ")
    : "The not-out pair is unavailable";
  const withBalls = situation.quota.filter((bowler) => bowler.ballsRemaining > 0);
  const finished = situation.quota.filter((bowler) => bowler.ballsRemaining === 0);
  const items = [];

  if (situation.ballsLeft === 0) {
    items.push({
      title: "This demo innings is complete",
      fact: `The supplied feed ends at ${facts.returned.runs}/${facts.returned.wickets} after ${facts.returned.overs} overs.`,
      interpretation: "Australia's chase is not in the dataset, so there is no chase to reconstruct. That absence is unavailable data, not a result.",
      kind: "fact",
    });
  } else {
    items.push({
      title: facing ? `${facing.name} has the next ball` : "Who is at the crease",
      fact: `At ${facts.returned.overs} overs the crease is ${pair}. ${situation.ballsLeft} legal balls remain and ${situation.wicketsInHand} wickets are in hand.`,
      interpretation: facts.preferences.fanLevel === "beginner"
        ? "The asterisk means not out. The batter marked as facing will take the next delivery if the innings continues."
        : "Keeping this pair together is the immediate job. That is a reading of the crease, not an extra statistic.",
      kind: "fact",
    });
  }

  items.push({
    title: "What is left in the four-over quotas",
    fact: withBalls.length
      ? `${withBalls.map((bowler) => `${bowler.name} has ${bowler.ballsRemaining} legal balls left after ${bowler.overs}, ${bowler.runs} runs and ${bowler.wickets} wickets`).join(". ")}.`
      : "No bowler who has already bowled has balls left in a four-over quota.",
    interpretation: finished.length
      ? `${finished.map((bowler) => bowler.name).join(", ")} ${finished.length === 1 ? "has" : "have"} completed a four-over quota in this feed. Who bowls the next over is not decided by the past log.`
      : "Balls remaining are four overs minus balls already bowled. They are not a prediction.",
    kind: "fact",
  });

  const projected = situation.ballsLeft
    ? Math.round(facts.returned.runs + facts.returned.runRate * (situation.ballsLeft / 6))
    : facts.returned.runs;
  items.push({
    title: "A yardstick, not a forecast",
    fact: `The rate at your return is ${facts.returned.runRate} an over. The rate while you were away was ${situation.gapRate}.`,
    interpretation: situation.ballsLeft
      ? `If the return rate simply continued for the remaining ${situation.oversLeft} overs, the total would sit near ${projected}. That straight line is hypothetical. The match does not have to follow it, and ${projected} is not a result in this demo.`
      : "No balls remain in the supplied innings, so there is no remaining-overs projection.",
    kind: "hypothetical",
  });
  return items;
}

export function writeButterfly(facts) {
  const event = facts.turningPoint;
  if (!event || event.eventType !== "wicket") {
    return {
      narrative: "This gap does not contain a dismissal strong enough to branch from. A hypothetical needs one actual event to differ from, and inventing a different ball would create a score the feed does not have.",
      advantages: [
        "No alternate innings is being asserted.",
        "The scoreboard stays the one in the demo feed.",
      ],
      disadvantages: [
        "A quiet delivery is a weak place to build an alternate match.",
        "Any made-up score would be a hallucination, so none is offered.",
      ],
    };
  }
  return {
    narrative: `Hypothetical only: if ${event.bowler}'s ball at ${event.label} had not dismissed ${event.batter} — it was ${event.wicket?.note || "a wicket"} — ${event.batter} would still have been in on ${event.batterRuns} off ${event.batterBalls}, and the score would still have been ${event.inningsRuns}/${event.inningsWickets} on that delivery because the wicket ball itself did not add runs. India might have kept a set batter for the overs that followed, which could have changed who faced ${event.bowler}'s next ball. That path was not played. You returned to ${facts.returned.runs}/${facts.returned.wickets} after ${facts.returned.overs} overs. No alternate total is stated, because a delivery that did not happen has no factual score.`,
    advantages: [
      `${event.batter} would have stayed not out on ${event.batterRuns}, so the next ball would still have had a set batter available.`,
      `The partnership of ${event.partnershipEnded} would not have ended on this delivery, which might have delayed a new batter.`,
    ],
    disadvantages: [
      `Taking the wicket off the page does not add runs. ${event.batter} could have been out on the next ball, and the feed has no evidence for a ball that was not bowled.`,
      "Australia could have attacked the other batter instead. A missed wicket is not automatically an advantage on every later delivery.",
    ],
  };
}
