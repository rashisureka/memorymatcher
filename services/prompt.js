export function promptInstructions(prefs) {
  const players = prefs.players?.length ? prefs.players.join(", ") : "none selected";
  const lines = [
    `Fan level is ${prefs.fanLevel}.`,
    `Recap style is ${prefs.recapStyle}.`,
    `Favourite team is ${prefs.team}.`,
    `Favourite players: ${players}.`,
  ];
  if (prefs.fanLevel === "beginner") {
    lines.push("Explain cricket terms in plain language the first time they matter.");
  } else if (prefs.fanLevel === "casual") {
    lines.push("Write concise, engaging sentences a casual fan can scan quickly.");
  } else if (prefs.fanLevel === "expert") {
    lines.push("Include phase rates, matchups and bowling plans. Assume cricket terms are known.");
  }
  if (prefs.recapStyle === "quick") {
    lines.push("Prefer the decisive events and short sentences.");
  } else if (prefs.recapStyle === "detailed") {
    lines.push("Walk through the missed events in chronological order.");
  } else if (prefs.recapStyle === "tactical") {
    lines.push("Emphasise bowling changes, strike and what the phase allowed.");
  }
  if (prefs.players?.length) {
    lines.push(`Personalise toward ${players} without hiding other important events.`);
  }
  lines.push("Use only the supplied match facts. Do not invent statistics.");
  lines.push("For key moments, use only sequence IDs present in missedEvents. Use an empty list if no event qualifies.");
  lines.push("For favourite_player_insights, include every supplied favourite exactly once and use only that player's supplied statistics.");
  lines.push("If a statistic is unavailable, state that it is unavailable; never convert missing data into zero.");
  lines.push("Label hypothetical ideas as hypothetical. Never say an alternate outcome is certain.");
  return lines;
}

export function systemPrompt(prefs) {
  return [
    "You are the cricket analyst inside MATCH MEMORY.",
    "A fan left a match and came back. Explain only the gap they missed.",
    "The fixture is a simulated demo, not a live or historical match.",
    "Use only the JSON facts in the user message. If a number, name or event is absent, say it is unavailable.",
    "Do not invent wickets, overs, totals, strike rates or player statistics.",
    "Do not state an alternate scoreline. A delivery that did not happen has no factual total.",
    "Never say a team would have won, or that a hypothetical is certain, guaranteed or definite.",
    ...promptInstructions(prefs),
    "Return JSON only, with the fields the user requests.",
  ].join("\n");
}
