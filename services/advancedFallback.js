export function writeButterflyAnalysis(facts) {
  return facts.turningPoints.map((moment) => {
    let beneficiary = "No clear beneficiary";
    let whyImportant = "This moment is highlighted from the supplied event log; its significance is an interpretation.";
    let matchEffect = `The recorded event occurred at ${moment.label}${moment.score ? ` with the score ${moment.score}` : ""}.`;

    if (moment.category === "wicket") {
      beneficiary = facts.match.bowlingTeam;
      whyImportant = `${moment.player} was dismissed${moment.evidence.batterRuns != null ? ` after making ${moment.evidence.batterRuns} from ${moment.evidence.batterBalls} balls` : ""}. A wicket removes a batter, and this one ended a ${moment.evidence.partnershipEnded}-run partnership.`;
      matchEffect = `The scoreboard recorded ${moment.score}; the dismissal changed the batting pair and gave ${facts.match.bowlingTeam} a wicket.`;
    } else if (moment.category === "partnership") {
      beneficiary = facts.match.battingTeam;
      whyImportant = `The batting pair reached the ${moment.evidence.partnershipMilestone}-run partnership milestone, a recorded measure of their stand.`;
      matchEffect = `The partnership milestone was reached at ${moment.label}; it reflects sustained scoring by ${facts.match.battingTeam}, not a change to the match result.`;
    } else if (moment.category === "expensive-over") {
      beneficiary = moment.evidence.wickets ? "No clear beneficiary" : facts.match.battingTeam;
      whyImportant = `The completed over added ${moment.evidence.runs} runs${moment.evidence.wickets ? ` but also included ${moment.evidence.wickets} wicket${moment.evidence.wickets === 1 ? "" : "s"}` : ""}.`;
      matchEffect = "The over changed the score by the recorded amount; any broader momentum effect is an interpretation.";
    } else if (moment.category === "bowling-change") {
      beneficiary = moment.evidence.wickets && moment.evidence.runs < 10
        ? facts.match.bowlingTeam
        : moment.evidence.runs >= 10 && !moment.evidence.wickets
          ? facts.match.battingTeam
          : "No clear beneficiary";
      whyImportant = `${moment.bowler} entered the attack. The following recorded over produced ${moment.evidence.runs} runs and ${moment.evidence.wickets} wicket${moment.evidence.wickets === 1 ? "" : "s"}, which provides context for the change.`;
      matchEffect = "The feed records the bowling change and the over that followed; it cannot prove the change alone caused that outcome.";
    } else if (moment.category === "acceleration") {
      beneficiary = facts.match.battingTeam;
      whyImportant = `The later scoring rate (${moment.evidence.laterRate}) exceeded the earlier rate (${moment.evidence.earlierRate}) across the recorded portions of the missed interval.`;
      matchEffect = "The acceleration raised the run rate in the measured window. It does not establish a final total or result.";
    } else if (moment.category === "dropped-catch" || moment.category === "missed-run-out") {
      beneficiary = facts.match.battingTeam;
      whyImportant = `The feed explicitly records a ${moment.category === "dropped-catch" ? "dropped catch" : "missed run-out"} at ${moment.label}.`;
      matchEffect = "The recorded missed chance left the batter in the innings at that point; later consequences cannot be inferred as certain.";
    }

    return { id: moment.id, whyImportant, matchEffect, beneficiary };
  });
}

export function writeButterflyScenario(facts, moment) {
  const narrativeByType = {
    wicket: `Hypothetical only: if the delivery at ${moment.label} had not dismissed ${moment.player}, the batting side might have kept a settled batter at the crease for later balls. The actual feed records the wicket; it contains no evidence about the unplayed deliveries or an alternate score.`,
    partnership: `Hypothetical only: if the scoring event at ${moment.label} had not carried the partnership across its recorded milestone, the pair's next phase might have felt different. The log cannot tell us whether they would have added or lost runs afterward.`,
    "expensive-over": `Hypothetical only: if the scoring shots in the over ending at ${moment.label} had been contained, the pressure entering the next over might have shifted. The actual runs are on the feed; no alternate total can be established.`,
    "bowling-change": `Hypothetical only: if the bowling change at ${moment.label} had been delayed, the matchup and the next over might have unfolded differently. The actual change and following deliveries are recorded, but the feed cannot establish what another bowler would have conceded.`,
    acceleration: `Hypothetical only: if the later part of the interval had continued at the earlier scoring rate, the innings pressure might have developed differently. The comparison is a thought experiment, not an alternate score or a prediction.`,
    "dropped-catch": `Hypothetical only: if the recorded chance at ${moment.label} had been taken, a batter might have left the crease sooner. The actual feed records a dropped chance, but does not show what the next deliveries would have produced.`,
    "missed-run-out": `Hypothetical only: if the recorded run-out chance at ${moment.label} had been completed, the batting pair might have changed. The actual feed records the missed chance; no later score can be inferred from that alternative.`,
  };
  return {
    narrative: narrativeByType[moment.category]
      || `Hypothetical only: a different outcome at ${moment.label} could have changed the next matchup or phase. The supplied feed records only what happened, so an alternate score or result is unavailable.`,
    possibleChanges: [
      `The next player matchup could have changed after the event at ${moment.label}.`,
      "The batting and bowling plans might have adjusted to a different match state.",
    ],
    uncertainties: [
      "The ball log contains no record of deliveries in this alternate path.",
      "No alternate score or winner can be calculated from the supplied evidence.",
    ],
  };
}

export function writeWhatsNext(facts) {
  const { situation } = facts;
  const crease = facts.returned.crease || [];
  const striker = crease.find((player) => player.onStrike) || crease[0];
  const partner = crease.find((player) => player.name !== striker?.name);
  const availableBowlers = situation.quota
    .filter((bowler) => bowler.ballsRemaining > 0)
    .sort((a, b) => b.wickets - a.wickets || a.ballsRemaining - b.ballsRemaining);
  const pairNames = crease.map((player) => player.name);
  const keyBowlers = availableBowlers.slice(0, 2).map((bowler) => bowler.name);
  const intervalRate = Number.isFinite(situation.gapRate) ? situation.gapRate : 0;
  const matchEnd = situation.ballsLeft === 0;

  if (matchEnd) {
    const unavailable = "The supplied feed ends with this innings; the next innings and its players are unavailable.";
    return [
      {
        id: "next-phase",
        whatToWatch: "Whether the opposing innings is included in a later feed update.",
        whyItMatters: "The current delivery log cannot support a chase analysis or a target-based situation.",
        relevantPlayers: [],
        context: `${facts.match.battingTeam} finished the supplied innings at ${facts.returned.runs}/${facts.returned.wickets} after ${facts.returned.overs} overs. ${unavailable}`,
      },
      {
        id: "next-batting",
        whatToWatch: "How the batting side's recorded innings compares with any future match data.",
        whyItMatters: "There is no second-innings score in this feed, so the state of the match is not yet available.",
        relevantPlayers: [],
        context: unavailable,
      },
      {
        id: "next-bowling",
        whatToWatch: "Whether a future feed records the opposing team's batting and bowling matchups.",
        whyItMatters: "A matchup cannot be assessed without recorded players and deliveries from that phase.",
        relevantPlayers: [],
        context: unavailable,
      },
    ];
  }

  return [
    {
      id: "crease-tempo",
      whatToWatch: striker
        ? `Can ${striker.name} keep the scoring tempo through the next phase?`
        : "Who takes control of the next phase at the crease?",
      whyItMatters: `The batting side has ${situation.wicketsInHand} wickets in hand and ${situation.ballsLeft} legal balls remaining in the supplied innings.`,
      relevantPlayers: [striker?.name, partner?.name].filter(Boolean),
      context: `At ${facts.returned.overs}, ${facts.match.battingTeam} are ${facts.returned.runs}/${facts.returned.wickets}; the current run rate is ${facts.returned.runRate}.`,
    },
    {
      id: "bowling-response",
      whatToWatch: keyBowlers.length
        ? `Can ${keyBowlers.join(" or ")} create another wicket or contain the next over?`
        : `Can ${facts.match.bowlingTeam} find a new way to slow the scoring?`,
      whyItMatters: `${facts.match.bowlingTeam} took ${facts.delta.wickets} wicket${facts.delta.wickets === 1 ? "" : "s"} in the missed interval; the available quota determines which recorded bowlers can return.`,
      relevantPlayers: keyBowlers,
      context: availableBowlers.length
        ? availableBowlers.slice(0, 3).map((bowler) => `${bowler.name}: ${bowler.ballsRemaining} legal balls left, ${bowler.wickets} wicket${bowler.wickets === 1 ? "" : "s"} for ${bowler.runs} runs`).join(" · ")
        : "No previously used bowler has a legal ball remaining in the supplied quota data.",
    },
    {
      id: "late-overs",
      whatToWatch: `Can ${facts.match.battingTeam} lift the scoring rate above ${intervalRate} runs per over in the remaining phase?`,
      whyItMatters: "The next phase can change the pace of the innings, but the eventual total depends on deliveries that have not been bowled.",
      relevantPlayers: pairNames,
      context: `The current rate is ${facts.returned.runRate}; the missed interval rate was ${intervalRate}. ${situation.ballsLeft} legal balls remain. These are measured rates, not a projected score.`,
    },
  ];
}
