"use client";

import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";

const steps = ["Trainee", "Admin", "Developer", "Sr Developer", "Architect"];

/** The career climb: a staircase that draws itself, with the learner's marker heading for the Architect summit. */
export function HeroIllustration() {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 460 380" className="h-auto w-full" role="img" aria-label="A staircase of career steps from Trainee to Architect">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eef4ff" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
        <linearGradient id="step" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b6cf5" />
          <stop offset="1" stopColor="#1b41b8" />
        </linearGradient>
      </defs>
      <rect x="10" y="10" width="440" height="360" rx="28" fill="url(#sky)" />
      {/* grid dots */}
      {Array.from({ length: 8 }).map((_, r) =>
        Array.from({ length: 12 }).map((_, c) => <circle key={`${r}-${c}`} cx={40 + c * 35} cy={40 + r * 40} r="1.5" fill="#c5d1e8" />),
      )}
      {/* steps */}
      {steps.map((s, i) => {
        const x = 40 + i * 78;
        const h = 50 + i * 52;
        const y = 330 - h;
        const top = i === steps.length - 1;
        return (
          <m.g
            key={s}
            initial={reduce ? false : { opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + i * 0.15, duration: 0.5, ease: "easeOut" }}
          >
            <rect x={x} y={y} width="70" height={h} rx="10" fill={top ? "#e09b1a" : "url(#step)"} opacity={top ? 1 : 0.55 + i * 0.1} />
            <text x={x + 35} y={y + 22} textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff" fontFamily="system-ui, sans-serif">
              {s}
            </text>
          </m.g>
        );
      })}
      {/* path */}
      <m.path
        d="M75 270 C 110 240, 140 230, 153 218 S 210 175, 231 166 S 290 125, 309 114 S 370 70, 387 62"
        fill="none"
        stroke="#0f1b33"
        strokeWidth="2.5"
        strokeDasharray="6 6"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay: 0.9, duration: 1.6, ease: "easeInOut" }}
      />
      {/* flag on summit */}
      <m.g initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 2.4, type: "spring" }} style={{ transformOrigin: "387px 62px" }}>
        <line x1="387" y1="62" x2="387" y2="22" stroke="#0f1b33" strokeWidth="2.5" />
        <path d="M387 22 L417 30 L387 40 Z" fill="#e09b1a" />
      </m.g>
      {/* learner marker */}
      <g className="animate-float">
        <circle cx="153" cy="200" r="13" fill="#fff" stroke="#2453e0" strokeWidth="3" />
        <circle cx="153" cy="200" r="5" fill="#2453e0" />
        <rect x="118" y="160" width="70" height="22" rx="11" fill="#0f1b33" />
        <text x="153" y="175" textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff" fontFamily="system-ui, sans-serif">
          You
        </text>
      </g>
      {/* floating badges */}
      <g className="animate-float" style={{ animationDelay: "1.5s" }}>
        <circle cx="70" cy="80" r="22" fill="#fff" stroke="#e3e9f5" />
        <text x="70" y="86" textAnchor="middle" fontSize="18">🏅</text>
      </g>
      <g className="animate-float" style={{ animationDelay: "3s" }}>
        <circle cx="250" cy="60" r="20" fill="#fff" stroke="#e3e9f5" />
        <text x="250" y="66" textAnchor="middle" fontSize="16">⚡</text>
      </g>
    </svg>
  );
}
