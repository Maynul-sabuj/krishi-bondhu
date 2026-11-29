// Original hand-built SVG illustrations of rural Bangladesh (no external images).

function Palm({ x, y, s = 1, c = "#173d1d" }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={c}>
      <path d="M-3 0 Q-1 -60 3 -120 L7 -120 Q3 -60 5 0 Z" />
      <g transform="translate(5 -120)">
        <path d="M0 0 Q-30 -18 -62 6 Q-30 -6 0 4Z" /><path d="M0 0 Q30 -18 62 6 Q30 -6 0 4Z" />
        <path d="M0 0 Q-18 -30 -44 -30 Q-20 -20 0 3Z" /><path d="M0 0 Q18 -30 44 -30 Q20 -20 0 3Z" />
        <path d="M0 0 Q-4 -30 -10 -44 Q2 -28 3 2Z" />
      </g>
    </g>
  );
}

function Tree({ x, y, s = 1, c = "#1d4a23" }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={c}>
      <rect x="-3" y="-30" width="6" height="30" />
      <circle cx="0" cy="-48" r="26" /><circle cx="-20" cy="-36" r="18" /><circle cx="20" cy="-36" r="18" />
    </g>
  );
}

function Hut({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-34" y="-34" width="68" height="34" fill="#8a5a33" />
      <rect x="-8" y="-24" width="16" height="24" fill="#4a2f1a" />
      <path d="M-46 -32 L0 -62 L46 -32 Z" fill="#9aa5ad" /><path d="M-46 -32 L0 -62 L0 -58 L-40 -32Z" fill="#c3ccd2" />
    </g>
  );
}

function Farmer({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-6 0 L-4 -26 L4 -26 L6 0Z" fill="#2f4d7a" />
      <path d="M-8 -26 Q0 -48 8 -26Z" fill="#f1f5f9" />
      <circle cx="0" cy="-50" r="6" fill="#7a4a2a" />
      <path d="M-16 -52 L0 -64 L16 -52Z" fill="#e7b63c" />
      <path d="M6 -40 L22 -20" stroke="#7a4a2a" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 -20 L24 2" stroke="#5b3b22" strokeWidth="2.5" />
    </g>
  );
}

export function FarmScene({ className = "", night = false }) {
  const rows = Array.from({ length: 9 });
  return (
    <svg viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" className={`scene-fade ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id="sunGlow"><stop offset="0" stopColor="#fff3c4" /><stop offset=".35" stopColor="#ffd769" stopOpacity=".9" /><stop offset="1" stopColor="#ffd769" stopOpacity="0" /></radialGradient>
        <linearGradient id="field1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7cbf4a" /><stop offset="1" stopColor="#3f9142" /></linearGradient>
        <linearGradient id="field2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c7d94a" /><stop offset="1" stopColor="#8fb33a" /></linearGradient>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bfe3e8" /><stop offset="1" stopColor="#7fb8c4" /></linearGradient>
      </defs>
      {!night && <circle cx="1080" cy="190" r="130" fill="url(#sunGlow)" />}
      <circle cx="1080" cy="190" r="40" fill={night ? "#f6f1d1" : "#ffe28a"} />
      <g className="drift" fill="#fff" opacity=".55">
        <ellipse cx="260" cy="150" rx="70" ry="16" /><ellipse cx="300" cy="138" rx="44" ry="18" />
        <ellipse cx="760" cy="120" rx="60" ry="12" /><ellipse cx="790" cy="112" rx="34" ry="14" />
      </g>
      <path d="M0 250 Q180 200 360 230 T720 220 T1080 215 T1440 230 V420 H0Z" fill="#5f9e57" opacity=".55" />
      <path d="M0 270 Q240 235 480 258 T960 250 T1440 262 V420 H0Z" fill="#3f7f3e" opacity=".8" />
      {[60, 140, 190, 420, 470, 980, 1250, 1320, 1390].map((x, i) => <Palm key={x} x={x} y={262 - (i % 3) * 4} s={0.55 + (i % 3) * 0.12} />)}
      {[300, 620, 880, 1180].map((x) => <Tree key={x} x={x} y={262} s={0.7} />)}
      <Hut x={560} y={268} s={0.9} />
      <path d="M0 285 Q360 268 720 282 T1440 280 V420 H0Z" fill="url(#field2)" />
      <path d="M0 300 C300 290 520 320 760 330 S1200 300 1440 310 V340 C1200 335 980 360 760 360 S300 320 0 330Z" fill="url(#water)" opacity=".9" />
      <path d="M0 330 Q720 300 1440 330 V420 H0Z" fill="url(#field1)" />
      <g className="sway" stroke="#2f7634" strokeWidth="2" opacity=".55">
        {rows.map((_, r) =>
          Array.from({ length: 48 }).map((__, i) => {
            const y = 345 + r * 9, x = i * 31 + (r % 2) * 15;
            return <path key={`${r}-${i}`} d={`M${x} ${y} l-3 -${6 + r} M${x} ${y} l0 -${8 + r} M${x} ${y} l3 -${6 + r}`} />;
          })
        )}
      </g>
      <Farmer x={1010} y={352} s={1.1} />
      <Farmer x={1110} y={366} s={1.25} />
    </svg>
  );
}

export function MarketArt({ className = "" }) {
  return (
    <svg viewBox="0 0 200 120" className={className} aria-hidden="true">
      <ellipse cx="100" cy="106" rx="86" ry="8" fill="#000" opacity=".08" />
      <rect x="20" y="40" width="100" height="56" rx="6" fill="#3f9142" /><rect x="20" y="40" width="100" height="10" rx="4" fill="#2f7634" />
      <path d="M120 56 h34 l20 22 v18 h-54Z" fill="#e7b63c" /><path d="M128 62 h22 l13 14 h-35Z" fill="#dff1f6" />
      <circle cx="50" cy="98" r="11" fill="#1f2937" /><circle cx="50" cy="98" r="4" fill="#cbd5e1" />
      <circle cx="150" cy="98" r="11" fill="#1f2937" /><circle cx="150" cy="98" r="4" fill="#cbd5e1" />
      <g transform="translate(30 14)"><rect width="26" height="26" rx="3" fill="#b9861a" /><circle cx="8" cy="6" r="6" fill="#e53935" /><circle cx="18" cy="5" r="6" fill="#e53935" /></g>
      <g transform="translate(60 18)"><rect width="26" height="22" rx="3" fill="#b9861a" /><ellipse cx="8" cy="3" rx="7" ry="5" fill="#6d28d9" /><ellipse cx="19" cy="3" rx="7" ry="5" fill="#6d28d9" /></g>
      <g transform="translate(90 20)"><rect width="24" height="20" rx="3" fill="#b9861a" /><path d="M4 2 q8 -10 16 0" fill="#3f9142" /></g>
      <text x="70" y="76" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff">KB</text>
    </svg>
  );
}

export function CreditArt({ className = "" }) {
  return (
    <svg viewBox="0 0 200 120" className={className} aria-hidden="true">
      <ellipse cx="100" cy="108" rx="80" ry="8" fill="#000" opacity=".08" />
      {[0, 1, 2, 3].map((i) => <ellipse key={i} cx="70" cy={100 - i * 9} rx="26" ry="8" fill={i % 2 ? "#e7b63c" : "#f4c95a"} stroke="#b9861a" />)}
      {[0, 1, 2, 3, 4, 5].map((i) => <ellipse key={i} cx="130" cy={100 - i * 9} rx="26" ry="8" fill={i % 2 ? "#e7b63c" : "#f4c95a"} stroke="#b9861a" />)}
      <path d="M130 48 C130 30 130 22 130 10" stroke="#2f7634" strokeWidth="4" fill="none" />
      <path d="M130 30 C112 28 104 16 104 6 C120 6 130 16 130 30Z" fill="#3f9142" />
      <path d="M130 22 C148 20 156 8 156 0 C140 0 130 10 130 22Z" fill="#7cbf4a" />
      <path d="M30 70 L60 50 L90 58 L120 34 L150 26" stroke="#255d2a" strokeWidth="3" fill="none" strokeDasharray="4 4" />
      <path d="M150 26 l-10 -2 l4 9Z" fill="#255d2a" />
    </svg>
  );
}

export function DoctorArt({ className = "" }) {
  return (
    <svg viewBox="0 0 200 120" className={className} aria-hidden="true">
      <ellipse cx="100" cy="110" rx="70" ry="7" fill="#000" opacity=".08" />
      <rect x="66" y="6" width="68" height="104" rx="12" fill="#1f2937" /><rect x="71" y="16" width="58" height="84" rx="6" fill="#e8f5e3" />
      <path d="M100 86 C76 76 76 40 100 24 C124 40 124 76 100 86Z" fill="#3f9142" /><path d="M100 86 V30" stroke="#255d2a" strokeWidth="2" />
      <circle cx="90" cy="52" r="5" fill="#8a5a33" opacity=".8" /><circle cx="108" cy="62" r="4" fill="#8a5a33" opacity=".8" />
      <rect x="71" y="48" width="58" height="3" fill="#e7b63c" className="scanline-svg" />
      <path d="M76 22 h10 M76 22 v10 M124 22 h-10 M124 22 v10 M76 94 h10 M76 94 v-10 M124 94 h-10 M124 94 v-10" stroke="#e7b63c" strokeWidth="3" />
      <g transform="translate(148 30)"><circle r="18" fill="#fff" stroke="#3f9142" strokeWidth="3" /><path d="M-8 0 l5 6 l11 -12" stroke="#3f9142" strokeWidth="4" fill="none" strokeLinecap="round" /></g>
      <g transform="translate(40 70)"><rect x="-22" y="-14" width="44" height="28" rx="8" fill="#fff" stroke="#e2e8f0" /><text y="5" textAnchor="middle" fontSize="12" fontWeight="700" fill="#255d2a">বাংলা</text></g>
    </svg>
  );
}
