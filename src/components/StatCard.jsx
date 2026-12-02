import { Link } from "react-router-dom";
import Icon from "./Icon";

/* Dotted map with arcs between London and Freetown, used on the dark stat card. */
export function RouteArt() {
  const dots = [];
  for (let y = 0; y < 9; y++) for (let x = 0; x < 16; x++) {
    if ((x * 7 + y * 3) % 5 === 0 || (x > 3 && x < 12 && y > 1 && y < 7 && (x + y) % 2 === 0)) dots.push([x * 9 + 4, y * 9 + 4]);
  }
  return (
    <svg viewBox="0 0 148 84" className="h-full w-full" aria-hidden="true">
      {dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.1" fill="rgba(255,255,255,.22)" />)}
      <path d="M40 20 Q 70 -6 108 60" fill="none" stroke="#e3b341" strokeWidth="1.3" strokeDasharray="3 3" />
      <path d="M40 20 Q 60 40 108 60" fill="none" stroke="#e3b341" strokeOpacity=".5" strokeWidth="1" />
      <path d="M40 20 Q 96 18 132 34" fill="none" stroke="#e3b341" strokeOpacity=".35" strokeWidth="1" />
      <circle cx="40" cy="20" r="3" fill="#e3b341" />
      <circle cx="108" cy="60" r="3" fill="#e3b341" />
      <circle cx="132" cy="34" r="2.2" fill="#e3b341" fillOpacity=".7" />
    </svg>
  );
}

/* A passport with a stamp and a small plane, used on the gold consular card. */
export function PassportArt() {
  return (
    <svg viewBox="0 0 148 84" className="h-full w-full" aria-hidden="true">
      <g transform="rotate(-12 92 50)">
        <rect x="66" y="12" width="52" height="70" rx="6" fill="#0f3d2e" />
        <rect x="70" y="16" width="44" height="62" rx="4" fill="none" stroke="#e3b341" strokeOpacity=".55" strokeWidth="1" />
        <circle cx="92" cy="40" r="11" fill="none" stroke="#e3b341" strokeWidth="1.4" />
        <path d="M81 40h22M92 29c-4 4-4 18 0 22M92 29c4 4 4 18 0 22" fill="none" stroke="#e3b341" strokeWidth="1" />
        <rect x="80" y="60" width="24" height="2.4" rx="1.2" fill="#e3b341" fillOpacity=".7" />
        <rect x="84" y="66" width="16" height="2" rx="1" fill="#e3b341" fillOpacity=".45" />
      </g>
      <circle cx="128" cy="62" r="13" fill="none" stroke="#0f3d2e" strokeOpacity=".35" strokeWidth="1.4" strokeDasharray="2 2" />
      <path d="M20 30 Q 45 8 66 22" fill="none" stroke="#0f3d2e" strokeOpacity=".35" strokeWidth="1.2" strokeDasharray="3 3" />
      <path d="M14 33l9-3 4-8 3 1-2 7 7-2 2-3 2 1-1 4 4 1-1 2-4-1-2 3-2-1 1-3-7 2 1 7-3 1-4-7-9 1z" fill="#0f3d2e" fillOpacity=".55" />
    </svg>
  );
}

/* A shield with a handshake tick, used on the green referrals card. */
export function ShieldArt() {
  return (
    <svg viewBox="0 0 148 84" className="h-full w-full" aria-hidden="true">
      <circle cx="104" cy="44" r="34" fill="#fff" fillOpacity=".08" />
      <path d="M104 14l24 9v18c0 17-11 28-24 33-13-5-24-16-24-33V23z" fill="#fff" fillOpacity=".16" stroke="#fff" strokeOpacity=".5" strokeWidth="1.3" />
      <path d="M93 44l8 8 15-16" fill="none" stroke="#e3b341" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="44" cy="30" r="6" fill="#fff" fillOpacity=".3" />
      <path d="M34 50c0-6 4.5-10 10-10s10 4 10 10" fill="#fff" fillOpacity=".3" />
      <path d="M54 38h18" stroke="#fff" strokeOpacity=".35" strokeWidth="1.2" strokeDasharray="2 3" />
    </svg>
  );
}

export default function StatCard({ to, tone, label, value, hint, icon, art }) {
  const tones = {
    gold: "bg-gold text-green-dark",
    green: "bg-green text-white",
    night: "bg-green-dark text-white",
    white: "bg-white text-charcoal",
  };
  return (
    <Link to={to} className={`group relative flex min-h-[8.5rem] overflow-hidden rounded-[1.4rem] p-4 sm:p-5 transition hover:-translate-y-0.5 hover:shadow-lift ${tones[tone]}`}>
      <div className="relative z-10 flex flex-col">
        <span className={`text-[12px] font-medium ${tone === "gold" ? "text-green-dark/70" : tone === "white" ? "text-muted" : "text-white/65"}`}>{label}</span>
        <span className="mt-1 font-display text-[2.1rem] font-semibold leading-none tracking-tight">{value}</span>
        <span className={`mt-auto pt-4 text-xs font-medium ${tone === "gold" ? "text-green-dark/75" : tone === "white" ? "text-muted" : "text-white/70"}`}>{hint}</span>
      </div>
      <div className="pointer-events-none absolute -bottom-3 -right-3 h-28 w-40 opacity-50 sm:opacity-90">
        {art || (
          <span className={`absolute bottom-3 right-4 ${tone === "gold" ? "text-green-dark/15" : tone === "white" ? "text-green/10" : "text-white/15"}`}>
            <Icon name={icon} size={96} strokeWidth={1.2} />
          </span>
        )}
      </div>
    </Link>
  );
}

