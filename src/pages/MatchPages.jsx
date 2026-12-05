import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, ArrowRight, AudioLines, Bookmark, BookmarkCheck, CheckCircle2, LoaderCircle, Pause, Play, Radio, ShieldCheck, Sparkles, Target, Trash2, TriangleAlert, Users, Zap } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../components/Button.jsx";
import SectionHeading from "../components/SectionHeading.jsx";

function useMatchTracking(matchId) {
  const [match, setMatch] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setMatch(null);
    setError("");
    fetch(`/api/match-sessions/${encodeURIComponent(matchId)}/start`, { method: "POST" })
      .then(async (startResponse) => {
        const startPayload = await startResponse.json();
        if (startResponse.status === 409) {
          const detailResponse = await fetch(`/api/matches/${encodeURIComponent(matchId)}`);
          const detail = await detailResponse.json();
          if (!detailResponse.ok) throw new Error(detail.error || "The demo match could not be loaded.");
          if (!detail.trackingAvailable) {
            return { match: detail.match, tracking: null, session: null, missed: null };
          }
        } else if (!startResponse.ok) {
          throw new Error(startPayload.error || "A match session could not be started.");
        }
        const response = await fetch(`/api/match-tracking/${encodeURIComponent(matchId)}`);
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "The demo match could not be loaded.");
        return payload;
      })
      .then((data) => { if (active) setMatch(data); })
      .catch((issue) => { if (active) setError(issue.message); });
    return () => { active = false; };
  }, [matchId, attempt]);
  return { match, error, retry: () => setAttempt((current) => current + 1) };
}

function Loading({ message = "Loading the match feed…" }) {
  return <div className="loading-state"><LoaderCircle size={18} className="animate-spin text-lime" />{message}</div>;
}

function ErrorNotice({ children, onRetry }) {
  return <div role="alert" className="error-notice"><TriangleAlert size={17} /><span>{children}</span>{onRetry && <button type="button" className="memory-retry" onClick={onRetry}>Retry</button>}</div>;
}

async function readJson(response, message) {
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || message);
  return payload;
}

function useMatchInsight(endpoint) {
  const [params] = useSearchParams();
  const leftSequence = Number(params.get("left")) || undefined;
  const returnSequence = Number(params.get("return")) || undefined;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setData(null);
    setLoading(true);
    setError("");
    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leftSequence, returnSequence }),
    })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Match insights could not be generated.");
        return payload;
      })
      .then((payload) => { if (active) setData(payload); })
      .catch((issue) => { if (active) setError(issue.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [endpoint, leftSequence, returnSequence, attempt]);

  return { data, loading, error, leftSequence, returnSequence, retry: () => setAttempt((current) => current + 1) };
}

const momentIcons = {
  wicket: Target,
  "dropped-catch": ShieldCheck,
  "missed-run-out": ShieldCheck,
  partnership: Users,
  "expensive-over": Zap,
  "bowling-change": AudioLines,
  acceleration: Activity,
  boundary: Zap,
  six: Zap,
};

export function TrackingPage() {
  const [params] = useSearchParams();
  const matchId = params.get("match") || "demo-ind-aus";
  const { match, error, retry } = useMatchTracking(matchId);
  const [trackingOverride, setTrackingOverride] = useState(null);
  const [viewedSequence, setViewedSequence] = useState(null);
  const [action, setAction] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [showAllTimeline, setShowAllTimeline] = useState(false);

  const activeMatch = trackingOverride || match;
  useEffect(() => {
    setTrackingOverride(null);
    setActionError("");
    setActionMessage("");
  }, [matchId]);
  useEffect(() => {
    if (!activeMatch?.tracking) return;
    setViewedSequence(activeMatch.session?.isAway
      ? activeMatch.session.lastViewedSequence || activeMatch.session.leftSequence
      : activeMatch.tracking.currentSequence);
  }, [activeMatch]);

  async function saveCheckpoint() {
    if (!Number.isInteger(viewedSequence)) return;
    setAction("away");
    setActionError("");
    setActionMessage("");
    try {
      const response = await fetch(`/api/match-tracking/${encodeURIComponent(matchId)}/step-away`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lastViewedSequence: viewedSequence }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Your match checkpoint could not be saved.");
      const refreshed = await fetch(`/api/match-tracking/${encodeURIComponent(matchId)}`);
      const state = await refreshed.json();
      if (!refreshed.ok) throw new Error(state.error || "The saved checkpoint could not be loaded.");
      setTrackingOverride(state);
      setActionMessage(`You're stepping away at event ${viewedSequence} · ${payload.session.score} after ${payload.session.overs} overs. Your checkpoint is saved.`);
      window.dispatchEvent(new Event("match-session-updated"));
    } catch (issue) {
      setActionError(issue.message);
    } finally {
      setAction("");
    }
  }

  async function returnToMatch() {
    setAction("return");
    setActionError("");
    setActionMessage("");
    try {
      const response = await fetch(`/api/match-tracking/${encodeURIComponent(matchId)}/return`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "The match could not be resumed.");
      setTrackingOverride(payload);
      setViewedSequence(payload.tracking.currentSequence);
      setActionMessage(payload.notice);
      window.dispatchEvent(new Event("match-session-updated"));
    } catch (issue) {
      setActionError(issue.message);
    } finally {
      setAction("");
    }
  }

  if (error) return <ErrorNotice onRetry={retry}>{error} Check that the backend is running.</ErrorNotice>;
  if (!activeMatch) return <Loading />;
  const fixture = activeMatch.match;
  if (!activeMatch.tracking) {
    return (
      <motion.div className="page-enter" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <SectionHeading eyebrow="SIMULATED MATCH PREVIEW" title={`${fixture.teamA.name} vs ${fixture.teamB.name}`} description="This fixture is a clearly labeled scoreboard snapshot, not a live match." action={<span className="demo-pill"><span /> SIMULATED DATA</span>} />
        <section className="tracking-score surface-card">
          <div><p className="eyebrow">{fixture.format} · {fixture.statusLabel}</p><p className="tracking-scoreline">{fixture.score.runs}<span> / {fixture.score.wickets}</span><small> {fixture.score.overs} OVERS</small></p></div>
          <div className="tracking-match-state">SUMMARY PREVIEW ONLY <span>·</span> NOT LIVE</div>
        </section>
        <section className="summary-only-card surface-card"><div className="feature-icon"><Activity size={18} /></div><div><p className="eyebrow">NO BALL-BY-BALL FEED</p><h2>Explore this simulated scoreboard</h2><p>{fixture.note} Checkpoints and match recaps are available for the India vs Australia showcase feed.</p><Button to="/dashboard" variant="secondary">Back to dashboard</Button></div></section>
      </motion.div>
    );
  }

  const { tracking, session, missed } = activeMatch;
  const currentSequence = tracking.currentSequence;
  const away = Boolean(session?.isAway);
  const selectedEvent = tracking.events.find((event) => event.sequence === viewedSequence);
  const eventWindow = tracking.events.filter((event) =>
    event.eventType === "wicket"
    || event.eventType === "six"
    || event.eventType === "boundary"
    || event.eventType === "bowling-change"
    || event.partnershipMilestone
    || event.isTurningPoint
    || tracking.recentEvents.some((recent) => recent.sequence === event.sequence));
  const timeline = showAllTimeline ? eventWindow : eventWindow.slice(-24);
  const sequenceForRecap = session?.lastViewedSequence || session?.leftSequence;
  const canReconstruct = missed && missed.eventCount > 0 && sequenceForRecap < currentSequence;
  const recapHref = `/recap?left=${sequenceForRecap}&return=${currentSequence}`;

  return (
    <motion.div className="page-enter tracking-page" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1 }} key={fixture.id}>
      <SectionHeading eyebrow="SIMULATED BALL-BY-BALL MATCH" title={`${fixture.teamA.name} vs ${fixture.teamB.name}`} description="Follow the score, inspect every event, and save the exact sequence when you step away." action={<span className="demo-pill"><span /> DEMO FEED · NOT LIVE</span>} />
      <section className="tracking-live-score surface-card">
        <div className="tracking-live-heading"><div><p className="eyebrow">{fixture.tournament} · {fixture.format}</p><span className="tracking-innings-status"><Radio size={13} /> FIRST INNINGS <i /> SIMULATED</span></div><div className="tracking-current-event"><span>CURRENT EVENT</span><b>#{currentSequence}</b></div></div>
        <div className="tracking-main-board">
          <div className="tracking-team-side"><span className="tracking-team-mark" style={{ "--team-accent": fixture.teamA.accent || "#ee9255" }}>{fixture.teamA.short}</span><div><small>{fixture.teamA.name.toUpperCase()}</small><b>{tracking.board.battingTeam === fixture.teamA.name ? `${tracking.board.runs}/${tracking.board.wickets}` : "—"}</b></div></div>
          <div className="tracking-score-divider"><span>VS</span><b>{tracking.board.overs}</b><small>OVERS</small></div>
          <div className="tracking-team-side tracking-team-away"><span className="tracking-team-mark" style={{ "--team-accent": fixture.teamB.accent || "#d6bd50" }}>{fixture.teamB.short}</span><div><small>{fixture.teamB.name.toUpperCase()}</small><b>{tracking.board.battingTeam === fixture.teamB.name ? `${tracking.board.runs}/${tracking.board.wickets}` : "—"}</b></div></div>
        </div>
        <div className="tracking-score-metrics"><span><small>RUN RATE</small><b>{tracking.board.runRate.toFixed(2)}</b></span><span><small>LEGAL BALLS</small><b>{tracking.board.legalBalls} / {fixture.maxLegalBalls}</b></span><span><small>PARTNERSHIP</small><b>{tracking.board.partnership} <i>runs</i></b></span><span><small>INNINGS</small><b>{tracking.board.innings}</b></span></div>
      </section>

      <div className="tracking-detail-grid">
        <section className="tracking-detail-card surface-card">
          <div className="tracking-card-heading"><div><p className="eyebrow">AT THE CREASE</p><h2>Batting now</h2></div><span>RUNS · BALLS</span></div>
          {tracking.batting.length ? tracking.batting.map((player) => <div className="batting-row" key={player.name}><div className="batting-player-name"><span className={player.onStrike ? "strike-indicator strike-active" : "strike-indicator"}>{player.onStrike ? "●" : "○"}</span><b>{player.name}</b>{player.onStrike && <small>ON STRIKE</small>}</div><strong>{player.runs}<span> ({player.balls})</span></strong><span className="batting-boundaries">{player.fours}×4 · {player.sixes}×6</span></div>) : <p className="tracking-empty-inline">Batting figures are not available at this checkpoint.</p>}
        </section>
        <section className="tracking-detail-card surface-card">
          <div className="tracking-card-heading"><div><p className="eyebrow">CURRENT BOWLER</p><h2>Bowling</h2></div><span>FIGURES</span></div>
          {tracking.bowling ? <div className="bowler-row"><span className="bowler-mark"><Activity size={16} /></span><div className="bowler-player"><b>{tracking.bowling.name}</b><small>{tracking.bowling.overs} overs · {tracking.bowling.ballsRemainingInQuota} balls left</small></div><strong>{tracking.bowling.wickets}/{tracking.bowling.runs}<small>{tracking.bowling.economy?.toFixed(2)} ECON</small></strong></div> : <p className="tracking-empty-inline">Bowling figures are not available.</p>}
        </section>
      </div>

      <section className="tracking-away-panel">
        <div className="tracking-away-copy"><div className="tracking-away-icon">{away ? <Play size={18} /> : <Pause size={18} />}</div><div><p className="eyebrow">{away ? "YOUR MATCH IS SAVED" : "SAVE YOUR PLACE"}</p><h2>{away ? "Come back when you're ready." : "Stepping away?"}</h2><p>{away ? `Your last viewed moment is event #${session.lastViewedSequence || session.leftSequence}. It stays saved if you refresh.` : "We'll remember this exact event sequence and score, then advance the simulated match when you return."}</p></div></div>
        <div className="tracking-away-actions">{away ? <Button onClick={returnToMatch} loading={action === "return"}>I'm Back!</Button> : <Button onClick={saveCheckpoint} loading={action === "away"} disabled={!selectedEvent}>I'm Stepping Away</Button>}</div>
      </section>
      {(actionMessage || activeMatch.notice) && <div className="tracking-notice" role="status"><CheckCircle2 size={15} />{actionMessage || activeMatch.notice}</div>}
      {actionError && <ErrorNotice>{actionError}</ErrorNotice>}

      {missed && (
        <section className="missed-summary surface-card">
          <div className="missed-summary-top"><div><p className="eyebrow">WHILE YOU WERE AWAY · SEQUENCE-BASED REPLAY</p><h2>Here’s what changed.</h2></div><span className="missed-event-count"><b>{missed.eventCount}</b> EVENTS</span></div>
          <div className="missed-score-comparison"><div><small>WHEN YOU LEFT · {missed.score.oversBefore} OV</small><b>{missed.score.before}</b></div><ArrowRight size={17} /><div><small>NOW · {missed.score.oversAfter} OV</small><b>{missed.score.after}</b></div><div className="missed-score-delta"><small>THE DIFFERENCE</small><b>+{missed.score.runsAdded} runs <i>·</i> {missed.score.wicketsLost} {missed.score.wicketsLost === 1 ? "wicket" : "wickets"}</b></div></div>
          {canReconstruct ? <Button to={recapHref}>Reconstruct My Match</Button> : <p className="tracking-empty-inline">No new feed events occurred after the saved sequence.</p>}
        </section>
      )}

      <section className="tracking-events-grid">
        <div className="tracking-detail-card surface-card">
          <div className="tracking-card-heading"><div><p className="eyebrow">BALL-BY-BALL</p><h2>Recent events</h2></div><span>EVENT IDS · # SEQUENCE</span></div>
          <div className="recent-event-list">{tracking.recentEvents.map((event) => <EventRow key={event.sequence} event={event} active={event.sequence === viewedSequence} onSelect={setViewedSequence} />)}</div>
          <p className="tracking-help">Select an event to set the exact moment you last watched before stepping away.</p>
        </div>
        <div className="tracking-detail-card surface-card tracking-timeline-card">
          <div className="tracking-card-heading"><div><p className="eyebrow">THE INNINGS STORY</p><h2>Match timeline</h2></div><span>{timeline.length} EVENTS</span></div>
          <div className="tracking-timeline-list">{timeline.map((event) => <EventRow key={event.sequence} event={event} active={event.sequence === viewedSequence} onSelect={setViewedSequence} timeline />)}</div>
          {eventWindow.length > 24 && <button className="timeline-expand" onClick={() => setShowAllTimeline((value) => !value)}>{showAllTimeline ? "Show key events" : "Show all key moments"}</button>}
        </div>
      </section>

      {missed?.events?.length > 0 && (
        <section className="tracking-detail-card surface-card missed-timeline">
          <div className="tracking-card-heading"><div><p className="eyebrow">AFTER EVENT #{sequenceForRecap}</p><h2>Events while you were away</h2></div><span>{missed.eventCount} SEQUENCED EVENTS</span></div>
          <div className="missed-event-list">{missed.events.map((event) => <EventRow key={event.sequence} event={event} active={false} onSelect={() => {}} selectable={false} timeline />)}</div>
        </section>
      )}
      <div className="tracking-data-note"><Sparkles size={14} /> All scores and events are from a simulated demo feed. Sequence IDs, not over labels, define event order. {session?.updatedAt ? `Last saved ${new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(session.updatedAt))}.` : ""}</div>
    </motion.div>
  );
}

function EventRow({ event, active, onSelect, selectable = true, timeline = false }) {
  const label = event.ballInOver === 0 ? `${event.label} · CHANGE` : event.label;
  const player = event.batter || event.bowler || "Match event";
  const eventDescription = event.partnershipMilestone ? `${event.partnershipMilestone}-RUN PARTNERSHIP` : event.eventType.replace("-", " ");
  const typeLabel = event.isTurningPoint ? `TURNING POINT · ${eventDescription}` : eventDescription;
  const runsLabel = event.wicket ? "WICKET" : event.isLegalBall ? `${event.runs} ${event.runs === 1 ? "RUN" : "RUNS"}` : "—";
  return (
    <button type="button" className={`tracking-event-row ${active ? "tracking-event-active" : ""} ${event.isTurningPoint ? "tracking-event-turning-point" : ""} ${timeline ? "tracking-event-timeline" : ""}`} onClick={() => onSelect(event.sequence)} aria-pressed={active} disabled={!selectable}>
      <span className={`tracking-event-marker marker-${event.eventType}`} />
      <span className="tracking-event-over"><b>{label}</b><small>INN {event.innings}</small></span>
      <span className="tracking-event-copy"><span><b>{player}</b><i>·</i><small>{typeLabel}</small></span><span>{event.description}</span></span>
      <span className={`tracking-event-runs ${event.wicket ? "tracking-event-wicket" : ""}`}>{runsLabel}</span>
      <span className="tracking-event-sequence">#{event.sequence}</span>
    </button>
  );
}

export function RecapPage() {
  const [params, setParams] = useSearchParams();
  const [length, setLength] = useState("30s");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const leftSequence = Number(params.get("left")) || undefined;
  const returnSequence = Number(params.get("return")) || undefined;
  const savedRecapId = params.get("recap");

  async function generate(mode = length) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, leftSequence, returnSequence }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "The recap could not be generated.");
      setResult(payload);
      if (savedRecapId && payload.id) setParams({ recap: payload.id }, { replace: true });
    } catch (issue) { setError(issue.message); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    let active = true;
    async function loadSavedRecap() {
      setLoading(true);
      setError("");
      try {
        let recapId = savedRecapId;
        if (!recapId) {
          const query = leftSequence && returnSequence
            ? `?leftSequence=${leftSequence}&returnSequence=${returnSequence}`
            : "";
          const historyResponse = await fetch(`/api/recaps${query}`);
          const history = await readJson(historyResponse, "Saved recaps could not be loaded.");
          recapId = history.recaps[0]?.id;
        }
        if (recapId) {
          const response = await fetch(`/api/recaps/${encodeURIComponent(recapId)}`);
          const savedRecap = await readJson(response, "That saved recap could not be loaded.");
          if (active) {
            setResult(savedRecap);
            setLength(savedRecap.selectedMode || "30s");
          }
        } else if (leftSequence && returnSequence) {
          const response = await fetch("/api/recap", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "30s", leftSequence, returnSequence }),
          });
          const recap = await readJson(response, "The recap could not be generated.");
          if (active) setResult(recap);
        } else if (active) {
          setResult(null);
        }
      } catch (issue) {
        if (active) setError(issue.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadSavedRecap();
    return () => { active = false; };
  }, [leftSequence, returnSequence, savedRecapId]);

  function chooseMode(mode) {
    setLength(mode);
    void generate(mode);
  }

  return (
    <motion.div className="page-enter" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <SectionHeading eyebrow="YOUR CATCH-UP, YOUR WAY" title="Here's What You Missed" description="A match is more than the numbers. Choose how deeply to revisit the moments you missed." action={<span className="ai-chip"><Sparkles size={13} /> {loading ? "RECONSTRUCTING" : result ? result.source === "gemini" ? "GEMINI" : "DEMO MODE" : "GEMINI / DEMO"}</span>} />
      <div className="recap-controls surface-card">
        <div>
          <p className="eyebrow">CHOOSE YOUR RECAP</p>
          <div className="length-options">
            {[["30s", "30-Second Recap"], ["1m", "1-Minute Recap"], ["deep-dive", "Deep Dive"]].map(([mode, label]) => (
              <button key={mode} type="button" onClick={() => chooseMode(mode)} className={length === mode ? "length-active" : ""} aria-pressed={length === mode}>{label}</button>
            ))}
          </div>
        </div>
        <Button onClick={() => void generate()} loading={loading}>Reconstruct my match</Button>
      </div>
      {error && <ErrorNotice>{error}</ErrorNotice>}
      {loading
        ? <Loading message="Reconstructing your match memory..." />
        : result
          ? <RecapResult result={result} />
          : <div className="recap-empty"><div className="recap-empty-icon"><Sparkles size={22} /></div><h2>Your seat is saved.</h2><p>We’ll reconstruct the moments you missed, explain the turning point, and bring your favourite players into focus.</p><Button onClick={() => void generate()} loading={loading}>Generate your first recap</Button></div>}
    </motion.div>
  );
}

function RecapResult({ result }) {
  const keyMoments = result.key_moments || [];
  const favouriteInsights = result.favourite_player_insights || [];
  return (
    <motion.div className="recap-result recap-result-structured" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35 }}>
      <section className="recap-structured-hero surface-card">
        <div className="card-heading">
          <div><p className="eyebrow">{result.match.tournament} · SIMULATED MATCH</p><h2>Here's What You Missed</h2></div>
          <span className="ai-chip"><Sparkles size={13} /> {result.source === "gemini" ? "GEMINI" : "DEMO RECAP"}</span>
        </div>
        <p className="recap-interval">{result.match.teamA.name} vs {result.match.teamB.name} · {result.left.overs} to {result.returned.overs} overs · {result.missedEventCount} missed events</p>
        <div className="recap-score-transition">
          <div><small>SCORE WHEN YOU LEFT</small><strong>{result.left.runs}/{result.left.wickets}</strong><span>at {result.left.overs} overs</span></div>
          <ArrowRight size={18} />
          <div><small>CURRENT SCORE</small><strong>{result.returned.runs}/{result.returned.wickets}</strong><span>at {result.returned.overs} overs</span></div>
        </div>
        <div className="recap-summary-panel"><p className="eyebrow">{result.selectedMode === "deep-dive" ? "DEEP DIVE" : result.selectedMode === "1m" ? "1-MINUTE RECAP" : "30-SECOND RECAP"}</p><p>{result.recap.text}</p></div>
      </section>

      <section className="recap-section surface-card">
        <div className="card-heading"><div><p className="eyebrow">THE ARC OF THE INNINGS</p><h3>Match Story</h3></div></div>
        <p className="recap-section-copy">{result.detailed_summary}</p>
      </section>

      <section className="recap-section surface-card">
        <div className="card-heading"><div><p className="eyebrow">SEQUENCE-VERIFIED HIGHLIGHTS</p><h3>Key Moments</h3></div><span className="event-count">{keyMoments.length} MOMENTS</span></div>
        {keyMoments.length
          ? keyMoments.map((event) => <div className="recap-key-moment" key={event.sequence}>
              <span className={`event-marker event-${event.eventType}`} />
              <div><small>{event.label} · EVENT #{event.sequence}{event.score ? ` · ${event.score}` : ""}</small><b>{event.player || event.eventType}</b><p>{event.description}</p><p className="recap-analysis">{event.analysis}</p></div>
            </div>)
          : <p className="recap-section-copy">No key events were recorded in the supplied interval.</p>}
      </section>

      <section className="recap-section surface-card">
        <div className="card-heading"><div><p className="eyebrow">PLAYERS YOU FOLLOW</p><h3>Favourite Player Watch</h3></div></div>
        {favouriteInsights.length
          ? favouriteInsights.map((item) => <article className="recap-player-insight" key={item.player}><b>{item.player}</b><p>{item.insight}</p></article>)
          : <p className="recap-section-copy">No favourite players are selected in My Match DNA.</p>}
      </section>

      <section className="recap-analysis-grid">
        <article className="recap-section surface-card"><div className="card-heading"><div><p className="eyebrow">PACE & PRESSURE</p><h3>Momentum Shift</h3></div></div><p className="recap-section-copy">{result.momentum_analysis}</p></article>
        <article className="recap-section surface-card"><div className="card-heading"><div><p className="eyebrow">THE SCORE IN CONTEXT</p><h3>Current Match Situation</h3></div></div><p className="recap-section-copy">{result.current_match_situation}</p></article>
      </section>

      <section className="recap-section surface-card">
        <div className="card-heading"><div><p className="eyebrow">THE FULL BALL LOG</p><h3>Missed Timeline</h3></div><span className="event-count">{result.timeline.length} EVENTS</span></div>
        {result.timeline.map((event) => <div className="recap-event" key={event.sequence}><span className={`event-marker event-${event.eventType}`} /><span className="event-over">{event.label}</span><div className="min-w-0 flex-1"><b>{event.player || event.eventType}</b><p>{event.description}</p></div><span className={`importance importance-${event.importance}`}>{event.importance}</span></div>)}
      </section>
      <p className="source-note"><Sparkles size={13} /> {result.notice}</p>
      <p className="source-note"><TriangleAlert size={13} /> Scores, events and player figures are simulated demo data, not live match information.</p>
    </motion.div>
  );
}

export function ButterflyPage() {
  const { data, loading, error, leftSequence, returnSequence, retry } = useMatchInsight("/api/butterfly-effect");
  const [scenarioById, setScenarioById] = useState({});
  const [scenarioLoading, setScenarioLoading] = useState("");
  const [scenarioError, setScenarioError] = useState(null);
  const [bookmarks, setBookmarks] = useState([]);
  const [bookmarkLoading, setBookmarkLoading] = useState(null);
  const [bookmarkError, setBookmarkError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/bookmarks?matchId=demo-ind-aus")
      .then((response) => readJson(response, "Saved bookmarks could not be loaded."))
      .then((payload) => { if (active) setBookmarks(payload.bookmarks); })
      .catch((issue) => { if (active) setBookmarkError(issue.message); });
    return () => { active = false; };
  }, []);

  async function explore(candidateId) {
    setScenarioLoading(candidateId);
    setScenarioError(null);
    try {
      const response = await fetch("/api/butterfly-effect/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId, leftSequence, returnSequence }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "The alternate scenario could not be created.");
      setScenarioById((current) => ({ ...current, [candidateId]: payload }));
    } catch (issue) { setScenarioError({ candidateId, message: issue.message }); }
    finally { setScenarioLoading(""); }
  }

  async function toggleBookmark(moment) {
    const saved = bookmarks.find((bookmark) => bookmark.sequence === moment.sequence);
    setBookmarkLoading(moment.sequence);
    setBookmarkError("");
    try {
      if (saved) {
        const response = await fetch(`/api/bookmarks/${encodeURIComponent(saved.id)}`, { method: "DELETE" });
        if (!response.ok) {
          const payload = await response.json();
          throw new Error(payload.error || "The bookmark could not be removed.");
        }
        setBookmarks((current) => current.filter((bookmark) => bookmark.id !== saved.id));
      } else {
        const response = await fetch("/api/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ matchId: "demo-ind-aus", sequence: moment.sequence }),
        });
        const payload = await readJson(response, "The turning point could not be bookmarked.");
        setBookmarks((current) => current.some((bookmark) => bookmark.id === payload.bookmark.id)
          ? current
          : [payload.bookmark, ...current]);
      }
    } catch (issue) {
      setBookmarkError(issue.message);
    } finally {
      setBookmarkLoading(null);
    }
  }

  return (
    <motion.div className="page-enter" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <SectionHeading eyebrow="ONE MOMENT. ANOTHER POSSIBILITY." title="The butterfly effect" description="Explore recorded turning points, why they mattered, and how an alternate path might have changed the next phase." action={<span className="hypothetical-badge">FACTS + HYPOTHETICALS</span>} />
      {loading && <Loading message="Reading the match event timeline..." />}
      {error && <ErrorNotice onRetry={retry}>{error}</ErrorNotice>}
      {bookmarkError && <ErrorNotice>{bookmarkError}</ErrorNotice>}
      {data && <>
        <section className="butterfly-hero">
          <div className="butterfly-orbit"><AudioLines size={26} /></div>
          <p className="eyebrow">THE MATCH MEMORY SHOWCASE · SIMULATED DATA</p>
          <h2>Small moments.<br /><span>Different possibilities.</span></h2>
          <p>{data.match.teamA.name} vs {data.match.teamB.name} · {data.interval.left}–{data.interval.returned} overs · {data.moments.length} recorded turning points.</p>
        </section>
        <div className="butterfly-evidence-legend"><span className="factual-tag">RECORDED FACT</span><span>Event details come from the ball log.</span><span className="interpretation-tag">AI ANALYSIS</span><span>Impact and beneficiaries are interpretations, not match results.</span></div>
        {data.moments.length
          ? <div className="butterfly-timeline">
            {data.moments.map((moment, index) => {
              const Icon = momentIcons[moment.category] || Target;
              const scenario = scenarioById[moment.id];
              return (
                <motion.article className={`butterfly-moment-card moment-${moment.category}`} key={moment.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * .04, .25) }}>
                  <div className="butterfly-moment-marker"><Icon size={17} /></div>
                  <div className="butterfly-moment-content">
                    <div className="butterfly-moment-heading">
                      <div><p className="eyebrow">EVENT #{moment.sequence} · {moment.label}{moment.score ? ` · ${moment.score}` : ""}</p><h2>{moment.title}</h2></div>
                      <span className="ai-chip"><Sparkles size={12} /> {moment.analysisSource === "gemini" ? "GEMINI" : "DEMO ANALYSIS"}</span>
                    </div>
                    <div className="butterfly-fact-block"><span className="factual-tag">WHAT HAPPENED · FACT</span><p>{moment.factualSummary}</p></div>
                    <div className="butterfly-analysis-grid">
                      <div><small>WHY IT MATTERED</small><p>{moment.whyImportant}</p></div>
                      <div><small>MATCH EFFECT · INTERPRETATION</small><p>{moment.matchEffect}</p></div>
                    </div>
                    <div className="butterfly-beneficiary"><span>TEAM THAT BENEFITED</span><b>{moment.beneficiary}</b></div>
                    <div className="butterfly-actions">
                      <Button onClick={() => void explore(moment.id)} loading={scenarioLoading === moment.id} disabled={Boolean(scenarioLoading && scenarioLoading !== moment.id)} className="alternate-scenario-button">Explore Alternate Scenario</Button>
                      <button
                        type="button"
                        className="bookmark-toggle"
                        onClick={() => void toggleBookmark(moment)}
                        disabled={bookmarkLoading === moment.sequence}
                        aria-pressed={bookmarks.some((bookmark) => bookmark.sequence === moment.sequence)}
                      >
                        {bookmarks.some((bookmark) => bookmark.sequence === moment.sequence) ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                        {bookmarkLoading === moment.sequence ? "Saving…" : bookmarks.some((bookmark) => bookmark.sequence === moment.sequence) ? "Remove bookmark" : "Bookmark moment"}
                      </button>
                    </div>
                    {scenarioError?.candidateId === moment.id && !scenario && <ErrorNotice>{scenarioError.message}</ErrorNotice>}
                    {scenario && <section className="alternate-scenario-card" aria-label="Hypothetical alternate scenario">
                      <div className="scenario-header"><span className="hypothetical-badge">HYPOTHETICAL · NOT WHAT HAPPENED</span><span className="ai-chip"><Sparkles size={12} /> {scenario.source === "gemini" ? "GEMINI" : "DEMO SCENARIO"}</span></div>
                      <p className="scenario-event-fact"><b>Actual event:</b> {scenario.candidate.factualSummary}</p>
                      <p>{scenario.hypothetical.narrative}</p>
                      <div className="scenario-columns">
                        <div><b>What might have shifted</b>{scenario.hypothetical.possibleChanges.map((item) => <p key={item}>+ {item}</p>)}</div>
                        <div><b>What remains uncertain</b>{scenario.hypothetical.uncertainties.map((item) => <p key={item}>· {item}</p>)}</div>
                      </div>
                      <small>{scenario.disclaimer}</small>
                    </section>}
                  </div>
                </motion.article>
              );
            })}
          </div>
          : <div className="recap-empty"><div className="recap-empty-icon"><Target size={22} /></div><h2>No standout recorded moments in this interval.</h2><p>The event feed does not include dropped catches or missed run-outs unless they are explicitly logged.</p></div>}
        {data.recordingGaps.length > 0 && <p className="source-note"><TriangleAlert size={13} /> {data.recordingGaps.join(" ")}</p>}
        <p className="source-note"><Sparkles size={13} /> {data.notice}</p>
        <p className="source-note"><TriangleAlert size={13} /> Alternate scenarios are explicitly hypothetical; the recorded match facts above are unchanged.</p>
      </>}
    </motion.div>
  );
}

export function WhatsNextPage() {
  const { data, loading, error, retry } = useMatchInsight("/api/whats-next");
  return (
    <motion.div className="page-enter" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <SectionHeading eyebrow="THE NEXT PHASE, IN CONTEXT" title="What's Next?" description="Three data-grounded situations to watch, based on the score, crease, bowling resources, and events already recorded." action={<span className="ai-chip"><Sparkles size={13} /> AI MATCH GUIDE</span>} />
      {loading && <Loading message="Finding the situations to watch..." />}
      {error && <ErrorNotice onRetry={retry}>{error}</ErrorNotice>}
      {data && <>
        <section className="whats-next-score surface-card">
          <div><p className="eyebrow">{data.match.tournament} · SIMULATED DATA</p><h2>{data.match.teamA.name} vs {data.match.teamB.name}</h2></div>
          <div><small>CURRENT SCORE</small><b>{data.current.score}</b><span>{data.current.overs} overs · RR {data.current.runRate}</span></div>
        </section>
        <div className="whats-next-grid">
          {data.situations.map((situation, index) => (
            <motion.article className="whats-next-card surface-card" key={situation.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .07 }}>
              <span className="whats-next-index">0{index + 1}</span>
              <p className="eyebrow">WHAT TO WATCH</p>
              <h2>{situation.whatToWatch}</h2>
              <div className="whats-next-detail"><small>WHY IT MATTERS</small><p>{situation.whyItMatters}</p></div>
              <div className="whats-next-detail"><small>MATCH CONTEXT</small><p>{situation.context}</p></div>
              <div className="whats-next-players"><small>RELEVANT PLAYERS</small><div>{situation.relevantPlayers.length
                ? situation.relevantPlayers.map((player) => <span key={player}>{player}</span>)
                : <span>Player data unavailable</span>}</div></div>
            </motion.article>
          ))}
        </div>
        <p className="source-note"><Sparkles size={13} /> {data.notice}</p>
        <p className="source-note"><TriangleAlert size={13} /> These are questions to watch, not predictions about the match winner or final score.</p>
      </>}
    </motion.div>
  );
}

export function MemoryPage() {
  const [memory, setMemory] = useState({ recaps: [], bookmarks: [], storage: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removingBookmark, setRemovingBookmark] = useState("");

  async function loadMemory() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/memory");
      setMemory(await readJson(response, "Your sports memory could not be loaded."));
    } catch (issue) {
      setError(issue.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadMemory(); }, []);

  async function removeBookmark(bookmarkId) {
    setRemovingBookmark(bookmarkId);
    setError("");
    try {
      const response = await fetch(`/api/bookmarks/${encodeURIComponent(bookmarkId)}`, { method: "DELETE" });
      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error || "The bookmark could not be removed.");
      }
      setMemory((current) => ({ ...current, bookmarks: current.bookmarks.filter((bookmark) => bookmark.id !== bookmarkId) }));
    } catch (issue) {
      setError(issue.message);
    } finally {
      setRemovingBookmark("");
    }
  }

  return (
    <motion.div className="page-enter memory-page" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <SectionHeading
        eyebrow="EVERY MATCH LEAVES A MARK"
        title="My Sports Memory"
        description="Revisit the match stories and turning points you chose to keep."
        action={<Link to="/dashboard" className="inline-arrow">Back to dashboard <ArrowRight size={15} /></Link>}
      />
      {error && <div role="alert" className="error-notice"><TriangleAlert size={17} /><span>{error}</span><button type="button" className="memory-retry" onClick={() => void loadMemory()}>Retry</button></div>}
      {loading ? <Loading message="Opening your saved match memory…" /> : (
        <>
          <div className="memory-storage-note"><ShieldCheck size={14} /> {memory.storage || "Saved on this server in local JSON storage."} · This demo collection is not a multi-user account database.</div>
          <div className="memory-columns">
            <section className="memory-section">
              <div className="memory-section-heading"><div><p className="eyebrow">YOUR MATCH STORIES</p><h2>Saved recaps</h2></div><span>{memory.recaps.length} SAVED</span></div>
              {memory.recaps.length ? memory.recaps.map((recap) => (
                <article className="memory-recap-card surface-card" key={recap.id}>
                  <div className="memory-card-top"><span className="ai-chip"><Sparkles size={12} /> {recap.source === "gemini" ? "GEMINI" : "DEMO RECAP"}</span><span>{recap.selectedMode === "deep-dive" ? "DEEP DIVE" : recap.selectedMode === "1m" ? "1-MINUTE" : "30-SECOND"}</span></div>
                  <h3>{recap.match?.teamA?.name || "Match"} vs {recap.match?.teamB?.name || "opponent"}</h3>
                  <p className="memory-scoreline">{recap.left?.runs}/{recap.left?.wickets} at {recap.left?.overs} overs <ArrowRight size={13} /> {recap.returned?.runs}/{recap.returned?.wickets} at {recap.returned?.overs} overs</p>
                  <p className="memory-recap-summary">{recap.summary}</p>
                  <div className="memory-card-bottom"><span>{recap.missedEventCount} missed events · {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(recap.savedAt))}</span><Link to={`/recap?recap=${encodeURIComponent(recap.id)}`} className="inline-arrow">Read recap <ArrowRight size={14} /></Link></div>
                </article>
              )) : (
                <div className="memory-empty surface-card"><div className="recap-empty-icon"><Sparkles size={20} /></div><h3>No saved recaps yet</h3><p>Generate a recap after returning to a match. It will be saved here automatically.</p><Link to="/tracking" className="inline-arrow">Open match tracking <ArrowRight size={14} /></Link></div>
              )}
            </section>
            <section className="memory-section">
              <div className="memory-section-heading"><div><p className="eyebrow">THE MOMENTS THAT STAY</p><h2>Bookmarked moments</h2></div><span>{memory.bookmarks.length} SAVED</span></div>
              {memory.bookmarks.length ? memory.bookmarks.map((bookmark) => (
                <article className="memory-bookmark-card surface-card" key={bookmark.id}>
                  <div className="memory-bookmark-icon"><BookmarkCheck size={16} /></div>
                  <div className="memory-bookmark-copy"><p className="eyebrow">EVENT #{bookmark.sequence} · {bookmark.event.label} · SIMULATED</p><h3>{bookmark.event.batter || bookmark.event.bowler || bookmark.event.eventType}</h3><p>{bookmark.event.description}</p><small>{bookmark.match.teamA.name} vs {bookmark.match.teamB.name}</small></div>
                  <button type="button" className="memory-remove-bookmark" onClick={() => void removeBookmark(bookmark.id)} disabled={removingBookmark === bookmark.id} aria-label={`Remove bookmark for event ${bookmark.sequence}`} title="Remove bookmark">{removingBookmark === bookmark.id ? <LoaderCircle size={15} className="animate-spin" /> : <Trash2 size={15} />}</button>
                </article>
              )) : (
                <div className="memory-empty surface-card"><div className="recap-empty-icon"><Bookmark size={20} /></div><h3>No bookmarked moments yet</h3><p>Bookmark a turning point from Butterfly Effect to find it here later.</p><Link to="/butterfly-effect" className="inline-arrow">Explore turning points <ArrowRight size={14} /></Link></div>
              )}
            </section>
          </div>
        </>
      )}
    </motion.div>
  );
}
