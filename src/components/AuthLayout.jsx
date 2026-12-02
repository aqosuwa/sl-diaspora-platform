import { useState } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon";
import Flag from "./Flag";
import { PHOTOS } from "../data/photos";

const FACE_COLOURS = ["#e3b341", "#0a4d36", "#0f6aa6", "#14a6a0", "#c98a2e", "#7b2d8e"];

/*
  Split-screen layout for the sign-in and register pages.
  side: { eyebrow, headline, body, points: [{ icon, text }], card }
*/
export default function AuthLayout({ side, icon, eyebrow, title, sub, children, footer }) {
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Dark panel */}
      <aside className="night relative text-white lg:sticky lg:top-0 lg:h-screen">
        <img
          src={PHOTOS[side.photo || "skyline"].src}
          alt=""
          className="pointer-events-none absolute inset-0 hidden h-full w-full object-cover opacity-25 mix-blend-luminosity lg:block"
        />
        <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-[#06301f] via-[#06301f]/70 to-[#06301f]/30 lg:block" aria-hidden="true" />
        <span className="grid-tile bright hidden lg:block" style={{ left: 64 * 6, top: 64 * 2 }} />
        <span className="grid-tile hidden lg:block" style={{ left: 64 * 2, top: 64 * 7 }} />
        <span className="grid-tile hidden lg:block" style={{ left: 64 * 7, top: 64 * 9 }} />
        <div className="no-scrollbar relative flex h-full flex-col px-5 py-5 sm:px-8 lg:overflow-y-auto lg:px-12 lg:py-10 [@media(max-height:720px)]:lg:py-6">
          <Link to="/" className="flex items-center gap-2.5 self-start">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-gold ring-1 ring-white/15">
              <Icon name="shield" size={17} />
            </span>
            <span className="leading-tight">
              <span className="block font-display text-[15px] font-semibold tracking-tight">Diaspora Connect</span>
              <span className="block text-[11px] text-white/55">Sierra Leone High Commission, UK</span>
            </span>
          </Link>

          <div className="hidden flex-1 flex-col justify-center py-10 lg:flex [@media(max-height:720px)]:py-6">
            <span className="eyebrow eyebrow-dark self-start">{side.eyebrow}</span>
            <h2 className="mt-5 max-w-md text-[2.6rem] leading-[1.05]">{side.headline}</h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/70">{side.body}</p>
            <ul className="mt-8 space-y-3.5">
              {side.points.map((p) => (
                <li key={p.text} className="flex items-center gap-3 text-sm text-white/85">
                  <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/[0.07] text-gold ring-1 ring-white/10">
                    <Icon name={p.icon} size={15} />
                  </span>
                  {p.text}
                </li>
              ))}
            </ul>
            {side.card && <div className="mt-10 max-w-sm [@media(max-height:720px)]:hidden">{side.card}</div>}
          </div>

          <p className="hidden items-center gap-2 text-xs text-white/45 lg:flex"><Flag width={18} rounded={2} /> &copy; 2026 Sierra Leone High Commission, UK</p>
        </div>
      </aside>

      {/* Form side */}
      <main className="flex items-start justify-center px-5 py-8 sm:px-8 sm:py-12 lg:items-center lg:py-16">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition hover:text-green">
            <Icon name="arrowRight" size={13} className="rotate-180" /> Back to the main site
          </Link>
          {icon && (
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-dark text-gold">
              <Icon name={icon} size={22} />
            </span>
          )}
          {eyebrow && <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-dark">{eyebrow}</p>}
          <h1 className="mt-1.5 text-[2rem] leading-tight text-charcoal sm:text-[2.3rem]">{title}</h1>
          {sub && <p className="mt-2 text-[15px] leading-relaxed text-muted">{sub}</p>}
          <div className="mt-7">{children}</div>
          {footer && <p className="mt-8 text-center text-sm text-muted">{footer}</p>}
        </div>
      </main>
    </div>
  );
}

/* "Quick sign in" list of existing accounts. */
export function QuickPick({ title = "Quick sign in", sub, items }) {
  return (
    <div className="mt-8">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-green-dark/10" />
        <span className="text-xs font-medium text-muted">{title}</span>
        <span className="h-px flex-1 bg-green-dark/10" />
      </div>
      {sub && <p className="mt-2 text-center text-xs text-muted">{sub}</p>}
      <div className="mt-4 grid gap-2">
        {items.map((it, i) => (
          <button
            key={it.key}
            type="button"
            onClick={it.onClick}
            className="group flex items-center gap-3 rounded-2xl bg-[#f5f8f6] px-3 py-2.5 text-left ring-1 ring-green-dark/[0.05] transition hover:bg-green-50 hover:ring-green/25"
          >
            <span
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
              style={{ background: FACE_COLOURS[i % FACE_COLOURS.length], color: i % 6 === 1 || i % 6 === 5 ? "#fff" : "#06301f" }}
            >
              {it.name.trim()[0]}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-charcoal">{it.name}</span>
              <span className="block truncate text-xs text-muted">{it.sub}</span>
            </span>
            {it.meta && <span className="hidden whitespace-nowrap text-[11px] font-medium text-muted min-[400px]:inline">{it.meta}</span>}
            <Icon name="arrowRight" size={14} className="flex-shrink-0 text-green opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
          </button>
        ))}
      </div>
    </div>
  );
}

/* Small floating card shown on the dark panel. */
export function SideCard({ label, value, children }) {
  return (
    <div className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/12 backdrop-blur">
      <p className="text-[11px] font-medium text-white/60">{label}</p>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <span className="font-display text-2xl font-semibold tracking-tight">{value}</span>
        {children}
      </div>
    </div>
  );
}

/* Password input with a show / hide toggle. */
export function PasswordInput({ value, onChange, placeholder = "Your password", autoComplete = "current-password", id }) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="w-full rounded-xl border border-green-dark/[0.1] bg-[#f7faf8] py-2.5 pl-3.5 pr-16 text-sm text-charcoal outline-none transition placeholder:text-muted/60 hover:border-green-dark/25 focus:border-green focus:bg-white focus:ring-4 focus:ring-green/10"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-green hover:bg-green-50"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? "Hide" : "Show"}
      </button>
    </span>
  );
}

/* Confirmation panel, e.g. "check your email". */
export function Notice({ title, children }) {
  return (
    <div className="rounded-2xl bg-green-50 p-5 ring-1 ring-green/15">
      <p className="font-semibold text-green-dark">{title}</p>
      <div className="mt-1 text-sm leading-relaxed text-charcoal">{children}</div>
    </div>
  );
}
