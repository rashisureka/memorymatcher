import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, ArrowRight, AudioLines, Brain, Clock3, LoaderCircle, Radio, RefreshCw, Sparkles, Target, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "../components/Button.jsx";
import FeatureCard from "../components/FeatureCard.jsx";
import SectionHeading from "../components/SectionHeading.jsx";

const accessCards = [
  { to: "/recap", icon: Sparkles, title: "Generate a Match Recap", description: "Get the story behind the score, shaped around you." },
  { to: "/butterfly-effect", icon: AudioLines, title: "Explore Butterfly Effect", description: "See how a turning point changed the match story." },
  { to: "/whats-next", icon: Activity, title: "What's Next?", description: "See the next situations to watch, based on the match state." },
  { to: "/match-dna", icon: Brain, title: "View My Match DNA", description: "Tune the details and voice of your recaps." },
  { to: "/memory", icon: Clock3, title: "My Sports Memory", description: "Revisit the stories worth keeping." },
];

async function getJson(url) {
  const response = await fetch(url);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The dashboard could not be loaded.");
  return payload;
}

function Scoreboard({ match, featured = false }) {
  return (
    <div className={`match-scoreboard ${featured ? "match-scoreboard-featured" : ""}`}>
      <div className="scoreboard-side" style={{ "--team-accent": match.teamA.accent }}>
        <span className="score-team-badge">{match.teamA.short}</span>
        <span className="score-team-name">{match.teamA.name}</span>
        <strong>{match.score.battingTeam === match.teamA.name ? `${match.score.runs}/${match.score.wickets}` : "—"}</strong>
      </div>
      <div className="scoreboard-separator"><span>VS</span><small>{match.score.overs} OV</small></div>
      <div className="scoreboard-side" style={{ "--team-accent": match.teamB.accent }}>
        <span className="score-team-badge">{match.teamB.short}</span>
        <span className="score-team-name">{match.teamB.name}</span>
        <strong>{match.score.battingTeam === match.teamB.name ? `${match.score.runs}/${match.score.wickets}` : "—"}</strong>
      </div>
    </div>
  );
}

function DemoMatchCard({ match }) {
  return (
    <Link className="demo-match-card" to={`/tracking?match=${encodeURIComponent(match.id)}`}>
      <div className="demo-match-card-top"><span className="demo-status"><i /> {match.statusLabel}</span><ArrowRight size={15} /></div>
      <p className="demo-match-tournament">{match.tournament} · {match.format}</p>
      <Scoreboard match={match} />
      <p className="demo-match-status">{match.status}</p>
      <div className="demo-match-card-bottom"><span>{match.trackingAvailable ? <><Radio size={12} /> BALL-BY-BALL FEED</> : <><Activity size={12} /> SUMMARY PREVIEW ONLY</>}</span><span>SIMULATED</span></div>
    </Link>
  );
}

function LiveMatchCard({ match }) {
  const startTime = match.startsAt ? new Date(match.startsAt) : null;
  const startLabel = startTime && Number.isFinite(startTime.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(startTime)
    : "Start time unavailable";
  const scoreLabel = (team) => {
    if (!team.score) return match.isLive ? "Yet to bat" : "Awaiting start";
    const wicketCount = team.score.wickets == null ? "" : `/${team.score.wickets}`;
    const overs = team.score.overs ? ` · ${team.score.overs} ov` : "";
    return `${team.score.runs}${wicketCount}${overs}`;
  };

  return (
    <article className="live-match-card">
      <div className="live-match-card-top">
        <span className={`live-match-pill ${match.isLive ? "live-match-pill-active" : ""}`}><i />{match.isLive ? "LIVE NOW" : "UPCOMING"}</span>
        <span>{match.format}</span>
      </div>
      <p className="live-match-competition">{match.competition}</p>
      <div className="live-match-teams">
        <div><span>{match.teamA.name}</span><strong>{scoreLabel(match.teamA)}</strong></div>
        <span className="live-match-vs">VS</span>
        <div><span>{match.teamB.name}</span><strong>{scoreLabel(match.teamB)}</strong></div>
      </div>
      <p className="live-match-status">{match.isLive ? match.status : `${match.status} · ${startLabel}`}</p>
      {match.note && <p className="live-match-note">{match.note}</p>}
      <div className="live-match-source">LIVE SPORTS DATA · SPORTMONKS</div>
    </article>
  );
}

function ResumeCard({ session }) {
  const match = session.match;
  const href = `/tracking?match=${encodeURIComponent(session.matchId)}&left=${session.leftSequence}&return=${session.returnSequence}`;
  return (
    <article className="resume-card">
      <div className="resume-card-icon"><Clock3 size={17} /></div>
      <div className="resume-card-copy"><span className="eyebrow">{match.teamA.short} VS {match.teamB.short} · SIMULATED</span><h3>{match.teamA.name} vs {match.teamB.name}</h3><p>Saved at {session.overs} overs · {session.score}</p></div>
      <Link to={href} className="resume-link">Resume <ArrowRight size={14} /></Link>
    </article>
  );
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [liveFeed, setLiveFeed] = useState(null);
  const [liveLoading, setLiveLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [catalog, profile, sessions] = await Promise.all([
        getJson("/api/matches"),
        getJson("/api/profile"),
        getJson("/api/match-sessions"),
      ]);
      setDashboard({ catalog, profile, sessions });
    } catch (issue) {
      setError(issue.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadLiveMatches = useCallback(async () => {
    setLiveLoading(true);
    try {
      setLiveFeed(await getJson("/api/live-matches"));
    } catch (issue) {
      setLiveFeed({ configured: false, matches: [], error: issue.message });
    } finally {
      setLiveLoading(false);
    }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);
  useEffect(() => { loadLiveMatches(); }, [loadLiveMatches]);

  if (loading) return <div className="loading-state"><LoaderCircle size={18} className="animate-spin text-lime" /> Loading your match stories…</div>;
  if (error || !dashboard) return <div className="error-notice" role="alert"><TriangleAlert size={17} /><span>{error || "The dashboard could not be loaded."}</span><button className="dashboard-retry" onClick={loadDashboard}>Retry</button></div>;

  const { catalog, profile, sessions } = dashboard;
  const featured = catalog.matches.find((match) => match.id === catalog.featuredMatchId);
  const otherMatches = catalog.matches.filter((match) => match.id !== catalog.featuredMatchId);
  const firstName = profile.displayName?.trim().split(/\s+/)[0] || "Fan";
  const preferredTeamMatch = catalog.matches.find((match) => match.teamA.name === profile.team || match.teamB.name === profile.team);

  return (
    <motion.div className="page-enter dashboard-home" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <SectionHeading eyebrow="YOUR MATCH MEMORY" title={`Welcome back, ${firstName}.`} description="Your match stories are waiting." action={<span className="demo-pill"><span /> SIMULATED MATCHES</span>} />

      {featured && (
        <section className="featured-match">
          <div className="featured-match-glow" />
          <div className="featured-match-copy">
            <div className="eyebrow">FEATURED MATCH <span className="featured-divider">/</span> {featured.tournament.toUpperCase()}</div>
            <h2>Every over has<br /><span>a story to tell.</span></h2>
            <p>{featured.note}</p>
            <Button to={`/tracking?match=${encodeURIComponent(featured.id)}`}>View Match</Button>
          </div>
          <div className="featured-score-panel">
            <div className="featured-score-top"><span>{featured.format} · SIMULATED</span><span className="demo-status"><i /> {featured.statusLabel}</span></div>
            <Scoreboard match={featured} featured />
            <div className="featured-score-foot"><span>{featured.status}</span><span>{featured.score.runRate.toFixed(2)} RUN RATE</span></div>
          </div>
          <div className="featured-orbit" aria-hidden="true" />
        </section>
      )}

      <section className="dashboard-section live-match-section">
        <div className="dashboard-section-heading">
          <div><p className="eyebrow">REAL-TIME CRICKET</p><h2>Matches to watch</h2></div>
          <button className="live-match-refresh" type="button" onClick={loadLiveMatches} disabled={liveLoading}>
            <RefreshCw size={13} className={liveLoading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
        {liveLoading ? (
          <div className="live-feed-message"><LoaderCircle size={15} className="animate-spin text-lime" /> Checking the live cricket feed…</div>
        ) : liveFeed?.matches?.length ? (
          <>
            <div className="live-match-grid">{liveFeed.matches.map((match) => <LiveMatchCard key={match.id} match={match} />)}</div>
            {liveFeed.warnings?.length > 0 && <p className="live-feed-warning">{liveFeed.warnings.join(" ")}</p>}
          </>
        ) : (
          <div className="live-feed-message" role="status">
            <Radio size={15} />
            <span>{liveFeed?.error || "No live or upcoming fixtures were found in your provider’s coverage for the next 7 days."} Live scores require a SportMonks cricket token; simulated showcase matches remain below.</span>
          </div>
        )}
      </section>

      <section className="dashboard-section">
        <div className="dashboard-section-heading"><div><p className="eyebrow">THE SHOWCASE</p><h2>Available demo matches</h2></div><span>ALL SCORES ARE SIMULATED</span></div>
        <div className="demo-match-grid">{otherMatches.map((match) => <DemoMatchCard key={match.id} match={match} />)}</div>
      </section>

      <section className="dashboard-section resume-section">
        <div className="dashboard-section-heading"><div><p className="eyebrow">YOUR LAST SEAT</p><h2>Resume your match</h2></div><span>{sessions.length ? `${sessions.length} SAVED SESSION${sessions.length === 1 ? "" : "S"}` : "PICK UP WHERE YOU LEFT OFF"}</span></div>
        {sessions.length ? (
          <div className="resume-list">{sessions.filter((session) => session.match).map((session) => <ResumeCard key={session.matchId} session={session} />)}</div>
        ) : (
          <div className="resume-empty"><div className="resume-empty-icon"><Target size={18} /></div><div><h3>No saved match sessions yet</h3><p>Start tracking a simulated match. Your last viewed checkpoint will appear here.</p></div><Link to={`/tracking?match=${encodeURIComponent(featured?.id || "demo-ind-aus")}`} className="resume-link">Start tracking <ArrowRight size={14} /></Link></div>
        )}
      </section>

      <section className="dashboard-section access-section">
        <div className="dashboard-section-heading"><div><p className="eyebrow">YOUR MATCH, YOUR WAY</p><h2>Pick up the story.</h2></div><span>{preferredTeamMatch ? `${profile.team.toUpperCase()} IN YOUR CORNER` : "BUILT AROUND YOUR GAME"}</span></div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{accessCards.map((card) => <FeatureCard key={card.to} {...card} />)}</div>
      </section>
      <div className="dashboard-bottom-note"><Sparkles size={14} /> {profile.team ? `Your ${profile.team} preference is loaded from Match DNA.` : "Your Match DNA preferences are loaded."} Demo fixtures are simulated, not live sports data.</div>
    </motion.div>
  );
}
