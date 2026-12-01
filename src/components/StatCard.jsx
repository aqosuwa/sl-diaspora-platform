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

