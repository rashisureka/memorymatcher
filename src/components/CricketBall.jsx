import { useCallback } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

const particles = [
  { x: "13%", y: "20%", delay: "0s", size: 3 },
  { x: "83%", y: "12%", delay: "-1.2s", size: 2 },
  { x: "91%", y: "47%", delay: "-2.4s", size: 3 },
  { x: "73%", y: "84%", delay: "-.7s", size: 2 },
  { x: "16%", y: "78%", delay: "-1.8s", size: 2 },
  { x: "7%", y: "51%", delay: "-2.9s", size: 2 },
  { x: "50%", y: "6%", delay: "-.4s", size: 2 },
  { x: "95%", y: "69%", delay: "-1.5s", size: 2 },
];

export default function CricketBall() {
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 65, damping: 22, mass: 0.8 });
  const smoothY = useSpring(pointerY, { stiffness: 65, damping: 22, mass: 0.8 });
  const x = useTransform(smoothX, [-1, 1], [-13, 13]);
  const y = useTransform(smoothY, [-1, 1], [-10, 10]);
  const rotateY = useTransform(smoothX, [-1, 1], [-5, 5]);
  const rotateX = useTransform(smoothY, [-1, 1], [4, -4]);

  const handlePointerMove = useCallback((event) => {
    if (event.pointerType === "touch") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerX.set(((event.clientX - bounds.left) / bounds.width - 0.5) * 2);
    pointerY.set(((event.clientY - bounds.top) / bounds.height - 0.5) * 2);
  }, [pointerX, pointerY]);

  const resetPointer = useCallback(() => {
    pointerX.set(0);
    pointerY.set(0);
  }, [pointerX, pointerY]);

  return (
    <div
      className="ball-stage"
      role="img"
      aria-label="A red cricket ball spinning through a lit stadium"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
    >
      <div className="stadium-light stadium-light-left" />
      <div className="stadium-light stadium-light-right" />
      <div className="ball-halo" />
      <div className="ball-orbit ball-orbit-one" />
      <div className="ball-orbit ball-orbit-two" />
      <svg className="ball-trail" viewBox="0 0 580 380" aria-hidden="true">
        <defs>
          <linearGradient id="trajectory" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#c5ff54" stopOpacity="0" />
            <stop offset="53%" stopColor="#c5ff54" stopOpacity=".5" />
            <stop offset="100%" stopColor="#c5ff54" stopOpacity=".02" />
          </linearGradient>
        </defs>
        <path d="M39 319 C112 286 148 132 259 144 C364 155 393 270 539 61" fill="none" stroke="url(#trajectory)" strokeWidth="2" strokeDasharray="3 8" />
        <path d="M27 337 C131 304 171 170 260 176" fill="none" stroke="#c5ff54" strokeOpacity=".12" strokeWidth="1" />
      </svg>
      {particles.map((particle, index) => (
        <i
          key={index}
          className="ball-particle"
          style={{
            left: particle.x,
            top: particle.y,
            width: particle.size,
            height: particle.size,
            animationDelay: particle.delay,
          }}
        />
      ))}
      <motion.div className="ball-parallax" style={{ x, y, rotateX, rotateY }}>
        <div className="ball-float">
          <div className="cricket-ball">
            <div className="ball-highlight" />
            <svg className="ball-stitching" viewBox="0 0 240 240" aria-hidden="true">
              <path className="seam-shadow" d="M46 20 C104 56 160 60 207 21 C220 66 217 153 197 215 C146 177 89 178 35 218 C16 158 17 77 46 20Z" />
              <path className="seam-edge" d="M46 20 C104 56 160 60 207 21 C220 66 217 153 197 215 C146 177 89 178 35 218 C16 158 17 77 46 20Z" />
              <path className="seam-thread" d="M46 20 C104 56 160 60 207 21 C220 66 217 153 197 215 C146 177 89 178 35 218 C16 158 17 77 46 20Z" />
            </svg>
            <span className="ball-specular" />
          </div>
        </div>
      </motion.div>
      <div className="ball-label ball-label-top"><span className="ball-label-dot" /> EVERY BALL HAS A STORY</div>
      <div className="ball-label ball-label-bottom"><span>MM</span> THE MATCH, REBUILT</div>
    </div>
  );
}
