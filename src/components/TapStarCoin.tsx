// The TapStar coin: a minted gold coin with a raised, bevelled star,
// matching the TapStar brand artwork.
import { useId } from "react";

// Five-point star centred on (100,104).
const OUTER = 58;
const INNER = 24;
function starPoints(cx: number, cy: number, outer: number, inner: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}
const STAR = starPoints(100, 104, OUTER, INNER);
const STAR_PATH = STAR.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ") + "Z";

// Each star point is split into a lit and a shaded facet for a bevelled look.
const FACETS = STAR.map(([x, y], i) => {
  const next = STAR[(i + 1) % 10];
  return { d: `M100 104 L${x.toFixed(2)} ${y.toFixed(2)} L${next[0].toFixed(2)} ${next[1].toFixed(2)}Z`, lit: i % 2 === 0 };
});

// Milled edge ridges around the rim.
const RIDGES = Array.from({ length: 72 }, (_, i) => (i * 360) / 72);

export function TapStarCoin({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`rim-${id}`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#FFF3B0" />
          <stop offset="35%" stopColor="#F9C93A" />
          <stop offset="75%" stopColor="#D98A0B" />
          <stop offset="100%" stopColor="#8A4B00" />
        </radialGradient>
        <linearGradient id={`bevel-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#B86A00" />
          <stop offset="50%" stopColor="#7A3E00" />
          <stop offset="100%" stopColor="#FFD54A" />
        </linearGradient>
        <radialGradient id={`face-${id}`} cx="40%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#FFE27A" />
          <stop offset="55%" stopColor="#F6B521" />
          <stop offset="100%" stopColor="#C97A06" />
        </radialGradient>
        <linearGradient id={`starLit-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFBE0" />
          <stop offset="100%" stopColor="#FFD23F" />
        </linearGradient>
        <linearGradient id={`starShade-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F7B21E" />
          <stop offset="100%" stopColor="#D27F05" />
        </linearGradient>
        <linearGradient id={`shine-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <filter id={`starShadow-${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#6B3500" floodOpacity="0.55" />
        </filter>
      </defs>

      {/* Rim with milled edge */}
      <circle cx="100" cy="100" r="98" fill={`url(#rim-${id})`} />
      <g stroke="#9A5600" strokeOpacity="0.45" strokeWidth="1.6">
        {RIDGES.map((deg) => (
          <line key={deg} x1="100" y1="3" x2="100" y2="10" transform={`rotate(${deg} 100 100)`} />
        ))}
      </g>

      {/* Bevelled inner ring and face */}
      <circle cx="100" cy="100" r="84" fill={`url(#bevel-${id})`} />
      <circle cx="100" cy="100" r="80" fill={`url(#face-${id})`} />
      <circle cx="100" cy="100" r="72" fill="none" stroke="#FFF1A8" strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="100" cy="100" r="70" fill="none" stroke="#A65F00" strokeOpacity="0.35" strokeWidth="1.5" />

      {/* Raised star */}
      <g filter={`url(#starShadow-${id})`}>
        <path d={STAR_PATH} fill={`url(#starShade-${id})`} />
        {FACETS.map((f, i) => (
          <path key={i} d={f.d} fill={f.lit ? `url(#starLit-${id})` : `url(#starShade-${id})`} />
        ))}
        <path d={STAR_PATH} fill="none" stroke="#B86A00" strokeWidth="1.5" strokeLinejoin="round" />
      </g>

      {/* Glossy highlight */}
      <ellipse cx="78" cy="52" rx="52" ry="26" fill={`url(#shine-${id})`} transform="rotate(-20 78 52)" />
    </svg>
  );
}
