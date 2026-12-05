import { Check, LockKeyhole } from "lucide-react";
import { fanLevels, recapStyles, sports, teams } from "../data/fanOptions.js";

export function SportChoices({ value, onChange }) {
  return (
    <div className="preference-block">
      <div className="preference-block-heading">
        <p className="form-label">CHOOSE YOUR SPORT</p>
        <span>Cricket is ready to play</span>
      </div>
      <div className="sport-choice-grid">
        {sports.map((sport) => (
          <button
            key={sport.id}
            type="button"
            disabled={!sport.available}
            aria-pressed={value === sport.id}
            onClick={() => onChange(sport.id)}
            className={`sport-choice ${value === sport.id ? "choice-active" : ""} ${!sport.available ? "choice-disabled" : ""}`}
          >
            <span className="sport-monogram">{sport.initials}</span>
            <span className="sport-choice-name">{sport.name}</span>
            {!sport.available && <span className="coming-soon"><LockKeyhole size={10} /> SOON</span>}
            {sport.available && value === sport.id && <Check className="sport-selected-check" size={14} />}
          </button>
        ))}
      </div>
      <p className="picker-footnote">Football, basketball and tennis are coming soon. Your preferences will be ready when they arrive.</p>
    </div>
  );
}

export function TeamChoices({ value, onChange }) {
  return (
    <div className="preference-block">
      <div className="preference-block-heading">
        <p className="form-label">PICK YOUR SIDE</p>
        <span>International cricket</span>
      </div>
      <div className="team-choice-grid">
        {teams.map((team) => (
          <button
            key={team.name}
            type="button"
            aria-pressed={value === team.name}
            onClick={() => onChange(team.name)}
            className={`team-choice ${value === team.name ? "choice-active" : ""}`}
          >
            <span className="team-choice-badge" style={{ "--team-accent": team.accent }}>{team.short}</span>
            <span>{team.name}</span>
            {value === team.name && <Check className="team-selected-check" size={14} />}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PlayerChoices({ team, value = [], onChange }) {
  const selected = new Set(value);
  const roster = teams.find((item) => item.name === team)?.players || [];

  function togglePlayer(player) {
    const updated = selected.has(player)
      ? value.filter((name) => name !== player)
      : [...value, player];
    onChange(updated);
  }

  return (
    <div className="preference-block">
      <div className="preference-block-heading">
        <p className="form-label">WHO DO YOU LOVE TO WATCH?</p>
        <span>{selected.size ? `${selected.size} selected` : "Choose any that you follow"}</span>
      </div>
      <div className="player-choice-grid">
        {roster.map((player, index) => (
          <button
            key={player}
            type="button"
            aria-pressed={selected.has(player)}
            onClick={() => togglePlayer(player)}
            className={`player-choice ${selected.has(player) ? "choice-active" : ""}`}
          >
            <span className="player-initial">{player.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span>
            <span className="player-name">{player}</span>
            <span className="player-number">{String(index + 1).padStart(2, "0")}</span>
            {selected.has(player) && <Check className="player-check" size={14} />}
          </button>
        ))}
      </div>
      <p className="picker-footnote">Your player insights use the available match feed. Pick as many as you like, or skip for now.</p>
    </div>
  );
}

export function FanLevelChoices({ value, onChange }) {
  return (
    <div className="preference-block">
      <p className="form-label">HOW DEEP SHOULD WE GO?</p>
      <div className="level-choice-grid">
        {fanLevels.map((level) => (
          <button
            key={level.id}
            type="button"
            aria-pressed={value === level.id}
            onClick={() => onChange(level.id)}
            className={`level-choice ${value === level.id ? "choice-active" : ""}`}
          >
            <span className="choice-radio">{value === level.id && <i />}</span>
            <span className="level-choice-copy"><b>{level.title}</b><small>{level.subtitle}</small><span>{level.description}</span></span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function RecapStyleChoices({ value, onChange }) {
  return (
    <div className="preference-block">
      <p className="form-label">YOUR IDEAL CATCH-UP</p>
      <div className="recap-style-grid">
        {recapStyles.map((style) => (
          <button
            key={style.id}
            type="button"
            aria-pressed={value === style.id}
            onClick={() => onChange(style.id)}
            className={`recap-style-choice ${value === style.id ? "choice-active" : ""}`}
          >
            <span className="style-check">{value === style.id && <Check size={12} />}</span>
            <b>{style.title}</b>
            <small>{style.description}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
