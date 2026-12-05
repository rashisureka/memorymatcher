import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, BadgeCheck, Brain, Check, ChevronRight, LoaderCircle, Pencil, RotateCw, Sparkles, Target, Users } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "../components/Button.jsx";
import SectionHeading from "../components/SectionHeading.jsx";
import { FanLevelChoices, PlayerChoices, RecapStyleChoices, SportChoices, TeamChoices } from "../components/PreferenceChoices.jsx";
import { fanLevels, recapStyles, teams } from "../data/fanOptions.js";

const emptyProfile = {
  displayName: "Fan",
  sport: "cricket",
  team: "India",
  players: [],
  fanLevel: "casual",
  recapStyle: "quick",
};

function normaliseProfile(data) {
  return {
    displayName: data.displayName || emptyProfile.displayName,
    sport: data.sport || "cricket",
    team: data.team || "India",
    players: Array.isArray(data.players) ? data.players : [],
    fanLevel: data.fanLevel || "casual",
    recapStyle: data.recapStyle === "balanced" ? "quick" : data.recapStyle || "quick",
  };
}

function PreferenceTile({ icon: Icon, label, value, detail, children }) {
  return (
    <article className="dna-preference-tile">
      <div className="dna-tile-icon"><Icon size={17} /></div>
      <div className="dna-tile-copy"><span>{label}</span><b>{value}</b>{detail && <small>{detail}</small>}{children}</div>
    </article>
  );
}

export default function DnaPage() {
  const [profile, setProfile] = useState(emptyProfile);
  const [savedProfile, setSavedProfile] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/profile");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your match DNA could not be loaded.");
      const normalised = normaliseProfile(data);
      setProfile(normalised);
      setSavedProfile(normalised);
    } catch (issue) {
      setError(issue.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  function update(key, value) {
    setProfile((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  function selectTeam(team) {
    setProfile((current) => ({ ...current, team, players: [] }));
    setSaved(false);
  }

  async function savePreferences() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...profile, displayName: profile.displayName.trim() || "Fan", sport: "cricket" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your preferences could not be saved.");
      const normalised = normaliseProfile(data);
      setProfile(normalised);
      setSavedProfile(normalised);
      setEditing(false);
      setSaved(true);
    } catch (issue) {
      setError(issue.message);
    } finally {
      setSaving(false);
    }
  }

  function cancelEdit() {
    setProfile(savedProfile);
    setEditing(false);
    setError("");
    setSaved(false);
  }

  const team = teams.find((item) => item.name === profile.team) || teams[0];
  const level = fanLevels.find((item) => item.id === profile.fanLevel) || fanLevels[1];
  const style = recapStyles.find((item) => item.id === profile.recapStyle) || recapStyles[0];
  const playerCount = profile.players.length;
  const playerSummary = playerCount
    ? `${playerCount} ${playerCount === 1 ? "player" : "players"} in your corner`
    : "No favourite players selected";
  const playerDetail = playerCount
    ? "Player performance is highlighted when it’s available in the match feed."
    : "Choose the players you want us to keep an eye on.";

  return (
    <motion.div className="page-enter" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <SectionHeading
        eyebrow="A LITTLE MORE YOU, EVERY MATCH"
        title="My Match DNA"
        description="Your preferences shape what we notice, what we explain and how we tell the match story."
        action={editing
          ? <span className="dna-editing-pill"><Pencil size={12} /> EDITING YOUR PROFILE</span>
          : <Button variant="secondary" icon={false} onClick={() => { setEditing(true); setSaved(false); }}><Pencil size={14} /> Edit preferences</Button>}
      />

      {error && <div role="alert" className="error-notice"><span>{error}</span>{!loading && !editing && <button onClick={loadProfile} className="dna-retry"><RotateCw size={13} /> Retry</button>}</div>}
      {saved && <div className="dna-saved-note" role="status"><BadgeCheck size={16} /> Your Match DNA is saved. Future recaps will use these preferences.</div>}

      {loading ? (
        <div className="loading-state"><LoaderCircle size={18} className="animate-spin text-lime" /> Loading your Match DNA…</div>
      ) : editing ? (
        <section className="dna-editor surface-card">
          <div className="dna-editor-heading"><span className="eyebrow">EDIT YOUR MATCH DNA</span><p>Your updated choices will be used in the next recap you generate.</p></div>
          <div className="dna-editor-section"><SportChoices value={profile.sport} onChange={(value) => update("sport", value)} /></div>
          <div className="dna-editor-section"><TeamChoices value={profile.team} onChange={selectTeam} /></div>
          <div className="dna-editor-section"><PlayerChoices team={profile.team} value={profile.players} onChange={(value) => update("players", value)} /></div>
          <div className="dna-editor-section"><FanLevelChoices value={profile.fanLevel} onChange={(value) => update("fanLevel", value)} /></div>
          <div className="dna-editor-section"><RecapStyleChoices value={profile.recapStyle} onChange={(value) => update("recapStyle", value)} /></div>
          <div className="dna-editor-actions"><button className="onboarding-back" onClick={cancelEdit} disabled={saving}>Cancel</button><Button onClick={savePreferences} loading={saving} icon={false}><Check size={15} /> Save changes</Button></div>
        </section>
      ) : (
        <>
          <section className="dna-profile-hero">
            <div className="dna-profile-glow" />
            <div className="dna-identity">
              <div className="dna-avatar" style={{ "--team-accent": team.accent }}>{profile.displayName.trim().charAt(0).toUpperCase() || "F"}</div>
              <div><p className="eyebrow">YOUR FAN PROFILE</p><h2>{profile.displayName}</h2><p>{team.name} supporter <span>·</span> {level.title}</p></div>
            </div>
            <div className="dna-profile-mark" style={{ "--team-accent": team.accent }}><span>{team.short}</span><small>YOUR SIDE</small></div>
            <div className="dna-profile-foot"><span><span className="dna-live-dot" /> MATCH MEMORY IS PERSONALIZED FOR YOU</span><span>PROFILE / 01</span></div>
          </section>

          <div className="dna-section-heading"><div><p className="eyebrow">THE DETAILS THAT MAKE IT YOURS</p><h2>Your match settings</h2></div><span>05 PREFERENCES</span></div>
          <section className="dna-preference-grid">
            <PreferenceTile icon={Target} label="FAVOURITE SPORT" value="Cricket" detail="Your match feed is ready." />
            <PreferenceTile icon={Users} label="FAVOURITE TEAM" value={team.name} detail="Your team gets the context it deserves." />
            <PreferenceTile icon={Brain} label="FAN KNOWLEDGE" value={level.title} detail={level.description} />
            <PreferenceTile icon={Sparkles} label="RECAP STYLE" value={style.title} detail={style.description} />
            <PreferenceTile icon={Users} label="FAVOURITE PLAYERS" value={playerSummary} detail={playerDetail}>
              {profile.players.length > 0 && <div className="dna-player-chips">{profile.players.map((player) => <span key={player}>{player}</span>)}</div>}
            </PreferenceTile>
          </section>

          <section className="dna-personalization">
            <div className="dna-personalization-icon"><Sparkles size={18} /></div>
            <div className="dna-personalization-copy"><p className="eyebrow">HOW YOUR RECAP ADAPTS</p><h3>{level.title === "Beginner" ? "Clear context, no jargon." : level.title === "Hardcore Fan" ? "Details that go beyond the scoreboard." : "The moments, with the right context."}</h3><p>{level.title === "Beginner" ? "Cricket terms are explained simply and stats get a little more context." : level.title === "Hardcore Fan" ? "Expect deeper explanations of tactics, matchups and shifts in momentum." : "Get the decisive events, with enough detail to follow the flow of play."} {profile.players.length ? `We’ll also bring ${profile.players.join(", ")} into focus when they feature in the match.` : "Add a favourite player anytime to make it even more personal."}</p></div>
            <Link to="/recap" className="inline-arrow">Preview your recap <ChevronRight size={15} /></Link>
          </section>
        </>
      )}
    </motion.div>
  );
}
