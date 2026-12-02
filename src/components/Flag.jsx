// The flag of Sierra Leone: green, white and blue in equal horizontal bands.
export const SL_GREEN = "#1EB53A";
export const SL_BLUE = "#0072C6";

// A small flat flag, e.g. in a badge.
export default function Flag({ width = 24, rounded = 3, className = "", title = "Flag of Sierra Leone" }) {
  const h = (width * 2) / 3;
  return (
    <svg width={width} height={h} viewBox="0 0 30 20" className={className} role="img" aria-label={title}>
      <defs>
        <clipPath id={`flag-clip-${rounded}`}>
          <rect width="30" height="20" rx={rounded} />
        </clipPath>
      </defs>
      <g clipPath={`url(#flag-clip-${rounded})`}>
        <rect width="30" height="6.67" fill={SL_GREEN} />
        <rect y="6.67" width="30" height="6.66" fill="#fff" />
        <rect y="13.33" width="30" height="6.67" fill={SL_BLUE} />
      </g>
      <rect width="30" height="20" rx={rounded} fill="none" stroke="rgba(0,0,0,.12)" strokeWidth=".6" />
    </svg>
  );
}

// A flag waving on a pole, drawn for hero areas and cards.
export function WavingFlag({ className = "", width = 160 }) {
  const wave = (y) =>
    `M10 ${y} C 45 ${y - 10}, 75 ${y + 10}, 110 ${y} S 150 ${y - 10}, 150 ${y - 4}`;
  return (
    <svg viewBox="0 0 160 120" width={width} className={className} aria-hidden="true">
      <defs>
        <linearGradient id="flag-shade" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset=".35" stopColor="#000" stopOpacity=".12" />
          <stop offset=".6" stopColor="#000" stopOpacity="0" />
          <stop offset=".85" stopColor="#000" stopOpacity=".14" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
        <clipPath id="flag-wave">
          <path d={`${wave(14)} L150 78 C 115 88, 80 64, 45 76 S 10 82, 10 74 Z`} />
        </clipPath>
      </defs>
      <rect x="6" y="8" width="4" height="108" rx="2" fill="#c9a24a" />
      <circle cx="8" cy="7" r="4" fill="#e3b341" />
      <g clipPath="url(#flag-wave)">
        <rect x="0" y="0" width="160" height="34" fill={SL_GREEN} />
        <rect x="0" y="34" width="160" height="20" fill="#fff" />
        <rect x="0" y="54" width="160" height="40" fill={SL_BLUE} />
        <rect x="0" y="0" width="160" height="100" fill="url(#flag-shade)" />
      </g>
    </svg>
  );
}

// Thin green-white-blue ribbon, used as a divider or card edge.
export function FlagRibbon({ className = "" }) {
  return (
    <div className={`flex h-1.5 overflow-hidden rounded-full ${className}`} aria-hidden="true">
      <span className="flex-1" style={{ background: SL_GREEN }} />
      <span className="flex-1 bg-white" />
      <span className="flex-1" style={{ background: SL_BLUE }} />
    </div>
  );
}

// The flag filling a whole area, rippling like fabric, for the homepage header.
// A dark layer on top keeps white text readable.
export function FlagBackdrop({ className = "" }) {
  // Each band edge follows the same gentle wave so the stripes ripple together.
  const edge = (y) =>
    `M0 ${y} C 160 ${y - 26}, 320 ${y + 26}, 480 ${y} S 800 ${y - 26}, 960 ${y} S 1280 ${y + 26}, 1440 ${y} S 1760 ${y - 26}, 1920 ${y}`;
  return (
    <div
      className={`pointer-events-none absolute inset-x-0 top-0 overflow-hidden ${className}`}
      style={{ maskImage: "linear-gradient(to bottom, #000 78%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, #000 78%, transparent)" }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 1920 1080" preserveAspectRatio="none" className="h-full w-full">
        <defs>
          <linearGradient id="flag-folds" x1="0" x2="1" y1="0" y2="0.15">
            <stop offset="0" stopColor="#000" stopOpacity=".28" />
            <stop offset=".12" stopColor="#fff" stopOpacity=".10" />
            <stop offset=".25" stopColor="#000" stopOpacity=".26" />
            <stop offset=".38" stopColor="#fff" stopOpacity=".12" />
            <stop offset=".52" stopColor="#000" stopOpacity=".24" />
            <stop offset=".66" stopColor="#fff" stopOpacity=".10" />
            <stop offset=".8" stopColor="#000" stopOpacity=".26" />
            <stop offset=".92" stopColor="#fff" stopOpacity=".08" />
            <stop offset="1" stopColor="#000" stopOpacity=".3" />
          </linearGradient>
        </defs>
        <rect width="1920" height="1080" fill={SL_GREEN} />
        <path d={`${edge(360)} L1920 1080 L0 1080 Z`} fill="#fff" />
        <path d={`${edge(720)} L1920 1080 L0 1080 Z`} fill={SL_BLUE} />
        <rect width="1920" height="1080" fill="url(#flag-folds)" />
      </svg>
    </div>
  );
}
