import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView } from "framer-motion";
import { ArrowRight, ArrowUpRight, AudioLines, Brain, CirclePlay, Clock3, Instagram, Sparkles, Target, Youtube } from "lucide-react";
import { Link } from "react-router-dom";
import Brand from "../components/Brand.jsx";
import Button from "../components/Button.jsx";
import CricketBall from "../components/CricketBall.jsx";

const steps = [
  { number: "01", title: "Leave the match.", text: "Life takes you away. Pick the last moment you saw, then get back to what matters.", to: "/tracking" },
  { number: "02", title: "We keep the story.", text: "MATCH MEMORY follows every delivery, turning point and player moment while you’re gone.", to: "/tracking" },
  { number: "03", title: "Come back in the know.", text: "Get a personal, AI-powered recap that makes the whole match make sense again.", to: "/recap" },
];

const features = [
  { icon: Sparkles, number: "01", title: "AI Match Recap", text: "The story behind the score, told in a way that feels like yours.", to: "/recap", link: "Catch up on the match" },
  { icon: AudioLines, number: "02", title: "Butterfly Effect", text: "Explore how one defining moment could have changed the match.", to: "/butterfly-effect", link: "Explore a turning point" },
  { icon: Brain, number: "03", title: "Match DNA", text: "Discover what you notice, who you follow and how you see the game.", to: "/match-dna", link: "Meet your match DNA" },
  { icon: Target, number: "04", title: "What’s Next", text: "See the situation now: what’s at stake and what to watch for next.", to: "/whats-next", link: "See the match situation" },
];

function ScoreCounter({ value, suffix = "" }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "0px 0px -60px 0px" });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isInView) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCount(value);
      return undefined;
    }
    const controls = animate(0, value, {
      duration: 1.4,
      ease: "easeOut",
      onUpdate: (latest) => setCount(Math.round(latest)),
    });
    return () => controls.stop();
  }, [isInView, value]);

  return <span ref={ref}>{count}{suffix}</span>;
}

function Reveal({ children, className = "", delay = 0 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.62, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function RecapPreview() {
  return (
    <motion.article
      className="recap-preview-card"
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="preview-topline">
        <span className="preview-match-label"><i /> MATCH MEMORY SHOWCASE</span>
        <span className="preview-demo-tag">SIMULATED MATCH</span>
      </div>
      <div className="preview-scoreboard">
        <div className="preview-team">
          <span className="team-badge india">IN</span>
          <div><small>INDIA</small><strong><ScoreCounter value={126} /><span> / <ScoreCounter value={4} /></span></strong></div>
        </div>
        <div className="preview-score-center"><span>15.0</span><small>OVERS</small></div>
        <div className="preview-team preview-team-away">
          <span className="team-badge australia">AU</span>
          <div><small>AUSTRALIA</small><strong className="preview-score-muted">— / —</strong></div>
        </div>
      </div>
      <div className="preview-away-row">
        <span>WHILE YOU WERE AWAY</span>
        <div className="preview-away-stats"><b>+<ScoreCounter value={44} /> runs</b><i /><b><ScoreCounter value={3} /> wickets</b><i /><b><ScoreCounter value={6} /> overs</b></div>
      </div>
      <div className="preview-story">
        <div className="preview-story-icon"><Sparkles size={16} /></div>
        <div><span className="eyebrow">THE MOMENT THAT SHIFTED IT</span><p>A set batter fell just as India started to find its rhythm. Australia were back in the game.</p></div>
      </div>
      <div className="preview-timeline"><span>09.0 <b>82 / 1</b></span><i /><i /><i className="preview-wicket" /><i /><i /><span>15.0 <b>126 / 4</b></span></div>
      <div className="preview-card-footer"><span>EVERY FIGURE FROM THE MATCH FEED</span><Link to="/recap">Read the sample recap <ArrowUpRight size={14} /></Link></div>
    </motion.article>
  );
}

export default function LandingPage() {
  return (
    <div className="landing-page landing-v2">
      <div className="landing-noise" />
      <header className="landing-header">
        <Brand />
        <nav className="landing-main-nav" aria-label="Main navigation">
          <a className="landing-nav-link" href="#how-it-works">How it works</a>
          <a className="landing-nav-link" href="#features">Features</a>
          <a className="landing-nav-link" href="#sample-recap">Match preview</a>
        </nav>
        <Link to="/dashboard" className="landing-login">Open dashboard <ArrowUpRight size={14} /></Link>
      </header>

      <main>
        <section className="match-hero">
          <div className="stadium-backdrop" />
          <div className="match-hero-grid" />
          <div className="match-hero-content">
            <motion.div
              className="hero-v2-copy"
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="hero-kicker"><span className="live-indicator" /> YOUR PERSONAL MATCH COMPANION</div>
              <h1>You left the<br /><span>match.</span><br />We kept the<br /><em>story.</em></h1>
              <p className="hero-description">Never lose the story of a match again. Get an AI-powered reconstruction of everything that happened while you were away.</p>
              <div className="hero-actions">
                <Button to="/onboarding" className="hero-primary">Explore Match Memory</Button>
                <a className="watch-link" href="#how-it-works"><CirclePlay size={17} /> See How It Works</a>
              </div>
              <div className="hero-caption"><span className="caption-line" /> THE GAME, IN CONTEXT <span className="caption-separator">·</span> ALWAYS YOURS</div>
            </motion.div>
            <motion.div
              className="hero-ball-column"
              initial={{ opacity: 0, scale: 0.94, x: 18 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              transition={{ duration: 0.9, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            >
              <CricketBall />
              <div className="hero-ball-caption"><span className="caption-ball-dot" /> THE MOMENT NEVER STOPS MOVING</div>
            </motion.div>
          </div>
          <a href="#how-it-works" className="hero-scroll-v2"><span>SCROLL TO FEEL THE GAME</span><span className="scroll-stem" /></a>
          <div className="hero-index"><span>MM</span> / 001</div>
        </section>

        <section id="how-it-works" className="how-section">
          <Reveal className="section-intro">
            <p className="eyebrow">THREE STEPS. ZERO SPOILERS.</p>
            <h2>Life moves.<br /><span>The match story stays.</span></h2>
            <p>Pick up exactly where the game left you. We’ll take care of the in-between.</p>
          </Reveal>
          <div className="steps-grid">
            {steps.map((step, index) => (
              <Reveal key={step.number} delay={index * 0.1}>
                <Link to={step.to} className="step-card">
                  <div className="step-top"><span>{step.number}</span><ArrowUpRight size={16} /></div>
                  <div className={`step-illustration step-illustration-${index + 1}`}>
                    {index === 0 && <><span className="step-phone"><i /><i /><i /></span><span className="step-signal signal-one" /><span className="step-signal signal-two" /></>}
                    {index === 1 && <><span className="step-pulse" /><span className="step-trail" /><span className="step-ball">MM</span></>}
                    {index === 2 && <><span className="step-score">126<span>/4</span></span><span className="step-check">✓</span></>}
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                  <span className="step-link">DISCOVER THE FLOW <ArrowRight size={13} /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="features" className="feature-section">
          <div className="feature-section-glow" />
          <Reveal className="section-intro feature-intro">
            <p className="eyebrow">A BETTER WAY TO BE A FAN</p>
            <h2>More than what.<br /><span>Understand why.</span></h2>
            <p>Four ways to feel closer to every match, even the ones you had to step away from.</p>
          </Reveal>
          <div className="feature-grid">
            {features.map(({ icon: Icon, number, title, text, to, link }, index) => (
              <Reveal key={title} delay={index * 0.075}>
                <Link to={to} className="landing-feature-card">
                  <div className="feature-card-top"><div className="feature-icon"><Icon size={19} /></div><span>{number}</span></div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                  <span className="landing-feature-link">{link}<ArrowRight size={14} /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="sample-recap" className="sample-section">
          <Reveal className="sample-copy">
            <p className="eyebrow">A LITTLE LOOK AT WHAT YOU MISSED</p>
            <h2>Not just a score.<br /><span>The whole feeling.</span></h2>
            <p>See how the story comes together: the runs, the turning point, the moment the match changed its mind.</p>
            <Button to="/recap" variant="secondary" className="sample-cta">Explore the sample recap</Button>
            <p className="sample-disclaimer"><Clock3 size={13} /> A simulated match. A real sense of the experience.</p>
          </Reveal>
          <RecapPreview />
        </section>

        <section className="closing-cta">
          <div className="closing-glow" />
          <Reveal className="closing-copy">
            <p className="eyebrow">WHEN YOU’RE READY, WE’RE HERE</p>
            <h2>The match is yours.<br /><span>Even when you’re away.</span></h2>
            <p>Make every comeback feel like you never left.</p>
            <Button to="/onboarding">Explore Match Memory</Button>
          </Reveal>
          <div className="closing-orbit" aria-hidden="true"><div /><div /><div /></div>
        </section>
      </main>

      <footer className="landing-footer landing-footer-v2">
        <div className="footer-brand-block"><Brand /><p>Never lose the story of a match again.</p></div>
        <nav className="footer-nav" aria-label="Footer navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#features">Features</a>
          <a href="#sample-recap">Match preview</a>
          <Link to="/dashboard">Dashboard</Link>
        </nav>
        <div className="footer-socials" aria-label="Social media">
          <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={16} /></a>
          <a href="https://www.youtube.com/" target="_blank" rel="noreferrer" aria-label="YouTube"><Youtube size={17} /></a>
          <a href="https://x.com/" target="_blank" rel="noreferrer" aria-label="X"><span>𝕏</span></a>
        </div>
        <div className="footer-bottom"><span>© 2026 MATCH MEMORY</span><span>DEMO MATCH DATA · NOT LIVE</span><a href="#top" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>BACK TO TOP ↑</a></div>
      </footer>
    </div>
  );
}
