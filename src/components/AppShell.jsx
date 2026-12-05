import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Activity, AudioLines, Radio, Sparkles } from "lucide-react";
import Brand from "./Brand.jsx";

const primaryLinks = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/match-dna", label: "My Match DNA" },
  { to: "/memory", label: "My Sports Memory" },
];
const matchLinks = [
  { to: "/tracking", label: "Match tracking", icon: Radio },
  { to: "/recap", label: "AI recap", icon: Sparkles },
  { to: "/butterfly-effect", label: "Butterfly effect", icon: AudioLines },
  { to: "/whats-next", label: "What's next?", icon: Activity },
];

function HeaderLink({ to, label, icon: Icon }) {
  return (
    <NavLink to={to} className={({ isActive }) => `app-nav-link ${isActive ? "app-nav-link-active" : ""}`}>
      {Icon && <Icon size={14} strokeWidth={1.8} />}
      <span>{label}</span>
    </NavLink>
  );
}

export default function AppShell() {
  const [displayName, setDisplayName] = useState("Fan");
  const [profileError, setProfileError] = useState("");
  const location = useLocation();

  useEffect(() => {
    let active = true;
    fetch("/api/profile")
      .then(async (response) => {
        if (!response.ok) throw new Error("Profile could not be loaded.");
        return response.json();
      })
      .then((profile) => {
        if (active && profile.displayName) setDisplayName(profile.displayName);
      })
      .catch((issue) => {
        if (active) setProfileError(issue.message);
      });
    return () => { active = false; };
  }, []);

  const initial = displayName.trim().charAt(0).toUpperCase() || "F";

  return (
    <div className="app-shell">
      <header className="app-nav-shell">
        <div className="app-nav-primary">
          <Brand />
          <nav className="app-primary-links" aria-label="Main navigation">
            {primaryLinks.map((link) => <HeaderLink key={link.to} {...link} />)}
          </nav>
          <NavLink to="/match-dna" className="app-profile-link" aria-label={`Profile: ${displayName}`}>
            <span className="avatar avatar-small">{initial}</span>
            <span>Profile</span>
          </NavLink>
        </div>
        <div className="app-nav-secondary">
          <nav className="app-match-links" aria-label="Match tools">
            {matchLinks.map((link) => <HeaderLink key={link.to} {...link} />)}
          </nav>
          <div className="app-nav-status">{profileError && <span className="nav-profile-error" role="status">Profile unavailable</span>}<span className="date-label">{new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date())}</span><span className="nav-demo-label"><i /> SIMULATED DATA · NOT LIVE</span></div>
        </div>
      </header>
      <main className="page-content" key={location.pathname}><Outlet /></main>
      <footer className="app-footer"><span>MADE FOR FANS WHO MISS A BALL</span><span>DEMO MATCH DATA · NOT LIVE</span></footer>
    </div>
  );
}
