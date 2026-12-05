import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, LoaderCircle, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import Brand from "../components/Brand.jsx";
import Button from "../components/Button.jsx";
import { FanLevelChoices, PlayerChoices, RecapStyleChoices, SportChoices, TeamChoices } from "../components/PreferenceChoices.jsx";
import { fanLevels, recapStyles, teams } from "../data/fanOptions.js";

const initialProfile = {
  displayName: "Riley Fan",
  sport: "cricket",
  team: "India",
  players: [],
  fanLevel: "casual",
  recapStyle: "quick",
};

const stepTitles = [
  { eyebrow: "YOUR WORLD, YOUR SPORT", title: "First, what’s your game?", description: "We’re starting with cricket. More sports are on their way." },
  { eyebrow: "PICK YOUR SIDE", title: "Who do you root for?", description: "Choose the team that makes every ball feel bigger." },
  { eyebrow: "THE PLAYERS YOU FOLLOW", title: "Who do you watch?", description: "We’ll keep an extra eye on the players you care about." },
  { eyebrow: "YOUR LEVEL, YOUR LANGUAGE", title: "How deep should we go?", description: "We’ll match the explanation to the way you follow cricket." },
  { eyebrow: "YOUR PERFECT CATCH-UP", title: "Make the story yours.", description: "Choose the kind of recap you’ll actually want to read." },
];

export default function OnboardingPage() {
  const [profile, setProfile] = useState(initialProfile);
  const [step, setStep] = useState(0);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    fetch("/api/profile")
      .then(async (response) => {
        if (!response.ok) throw new Error("Your saved preferences could not be loaded.");
        return response.json();
      })
      .then((saved) => {
        if (!active) return;
        setProfile({
          displayName: saved.displayName || initialProfile.displayName,
          sport: saved.sport || "cricket",
          team: saved.team || "India",
          players: Array.isArray(saved.players) ? saved.players : [],
          fanLevel: saved.fanLevel || "casual",
          recapStyle: saved.recapStyle === "balanced" ? "quick" : saved.recapStyle || "quick",
        });
      })
      .catch((issue) => {
        if (active) setError(`${issue.message} You can still set your preferences and try saving.`);
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
    return () => { active = false; };
  }, []);

  function update(key, value) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  function selectTeam(team) {
    setProfile((current) => ({ ...current, team, players: [] }));
  }

  async function saveProfile() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...profile,
          displayName: profile.displayName.trim() || "Fan",
          sport: "cricket",
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Your preferences could not be saved.");
      navigate("/match-dna");
    } catch (issue) {
      setError(issue.message);
    } finally {
      setSaving(false);
    }
  }

  const currentStep = stepTitles[step];
  const selectedTeam = teams.find((team) => team.name === profile.team);
  const selectedLevel = fanLevels.find((level) => level.id === profile.fanLevel);
  const selectedStyle = recapStyles.find((style) => style.id === profile.recapStyle);

  return (
    <div className="onboarding onboarding-flow">
      <header className="onboarding-header">
        <Brand />
        <div className="onboarding-header-right"><span>YOUR MATCH DNA, STARTS HERE</span><Link to="/" className="landing-nav-link"><ArrowLeft size={15} /> Back to home</Link></div>
      </header>
      <main className="onboarding-main onboarding-flow-main">
        <div className="onboarding-progress" aria-label={`Step ${step + 1} of ${stepTitles.length}`}>
          {stepTitles.map((item, index) => <span key={item.eyebrow} className={index <= step ? "progress-active" : ""} />)}
        </div>
        <div className="onboarding-step-count"><span>0{step + 1}</span> / 05 <span className="step-count-label">PERSONALISE YOUR EXPERIENCE</span></div>
        <AnimatePresence mode="wait">
          <motion.section
            key={step}
            className="onboarding-step"
            initial={{ opacity: 0, x: 15 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.22 }}
          >
            <p className="eyebrow">{currentStep.eyebrow}</p>
            <h1>{currentStep.title}</h1>
            <p className="onboarding-step-description">{currentStep.description}</p>
            {loadingProfile ? (
              <div className="loading-state onboarding-loading"><LoaderCircle size={17} className="animate-spin text-lime" /> Loading your saved preferences…</div>
            ) : (
              <div className="onboarding-choice-area">
                {step === 0 && (
                  <>
                    <SportChoices value={profile.sport} onChange={(value) => update("sport", value)} />
                    <label className="onboarding-name-field"><span className="form-label">WHAT SHOULD WE CALL YOU?</span><input className="text-input" value={profile.displayName} onChange={(event) => update("displayName", event.target.value)} placeholder="Your name" maxLength={50} /></label>
                  </>
                )}
                {step === 1 && <TeamChoices value={profile.team} onChange={selectTeam} />}
                {step === 2 && <PlayerChoices team={profile.team} value={profile.players} onChange={(value) => update("players", value)} />}
                {step === 3 && <FanLevelChoices value={profile.fanLevel} onChange={(value) => update("fanLevel", value)} />}
                {step === 4 && (
                  <>
                    <RecapStyleChoices value={profile.recapStyle} onChange={(value) => update("recapStyle", value)} />
                    <div className="onboarding-summary">
                      <div className="summary-team-mark" style={{ "--team-accent": selectedTeam?.accent || "#c5ff54" }}>{selectedTeam?.short || "CR"}</div>
                      <div className="summary-copy"><span>YOUR MATCH MEMORY, SO FAR</span><b>{profile.team} · {selectedLevel?.title} · {selectedStyle?.title}</b><small>{profile.players.length ? profile.players.join(", ") : "No favourite players selected yet"}</small></div>
                      <Check size={17} />
                    </div>
                  </>
                )}
              </div>
            )}
          </motion.section>
        </AnimatePresence>
        {error && <p role="alert" className="onboarding-error">{error}</p>}
        <div className="onboarding-flow-footer">
          <button type="button" className="onboarding-back" onClick={() => { setError(""); setStep(Math.max(0, step - 1)); }} disabled={step === 0 || saving}>
            <ChevronLeft size={15} /> Back
          </button>
          <div className="onboarding-footer-note"><Sparkles size={14} /> Your choices shape every recap.</div>
          {step < stepTitles.length - 1 ? (
            <Button onClick={() => { setError(""); setStep(step + 1); }} disabled={loadingProfile} icon={false} className="onboarding-next">Continue <ArrowRight size={16} /></Button>
          ) : (
            <Button onClick={saveProfile} loading={saving} icon={false} className="onboarding-next">Save my Match DNA <ArrowRight size={16} /></Button>
          )}
        </div>
      </main>
    </div>
  );
}
