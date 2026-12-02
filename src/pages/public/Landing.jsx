import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import Icon from "../../components/Icon";
import Flag, { WavingFlag } from "../../components/Flag";
import { PHOTOS } from "../../data/photos";
import { routeForQuery } from "../../lib/search";
import { CASE_TYPES } from "../../data/formSchemas";
import { FEES, PAYMENT_METHODS, SLE_PER_GBP, sle } from "../../data/payments";

const STEPS = [
  { title: "Apply", body: "Fill in the form once. We tell you which documents to bring and check the details before you submit." },
  { title: "Pay", body: "Pay the fee by card, Orange Money, Afrimoney or bank transfer, and get a receipt straight away." },
  { title: "Track", body: "Follow your application from review to issue, with an update at every step." },
];

const POPULAR = [
  { label: "Renew a passport", to: "/consular" },
  { label: "Renew a National ID card", to: "/consular" },
  { label: "Track an application", to: "/consular" },
  { label: "Request a referral", to: "/referrals" },
  { label: "Browse jobs", to: "/jobs" },
];

const FACES = [
  { i: "AK", c: "#e3b341" },
  { i: "MB", c: "#1eb53a" },
  { i: "FS", c: "#0f6aa6" },
  { i: "IT", c: "#f2f2f2" },
];

// Decorative grid squares in the hero, in 64px grid units from the centre.
const TILES = [
  { x: -7, y: 1 }, { x: -6, y: 4, b: true }, { x: -5, y: 6 }, { x: 5, y: 2, b: true },
  { x: 6, y: 5 }, { x: 4, y: 7 }, { x: -3, y: 8 }, { x: 7, y: 0 },
];

function Faces({ size = 32, ring = "ring-white" }) {
  return (
    <span className="flex -space-x-2" aria-hidden="true">
      {FACES.map((f) => (
        <span
          key={f.i}
          className={`flex items-center justify-center rounded-full text-[10px] font-bold text-green-dark ring-2 ${ring}`}
          style={{ background: f.c, width: size, height: size }}
        >
          {f.i}
        </span>
      ))}
    </span>
  );
}

/* A still picture of the member dashboard, shown under the hero. Purely illustrative. */
function ProductPreview() {
  const steps = ["Submitted", "Under review", "Processing", "Ready to collect"];
  return (
    <div aria-hidden="true" className="fade-bottom pointer-events-none select-none">
      <div className="rounded-t-[1.4rem] bg-white/10 p-1.5 pb-0 ring-1 ring-white/15 backdrop-blur">
        <div className="overflow-hidden rounded-t-[1.1rem] bg-white text-ink">
          {/* top bar */}
          <div className="flex items-center gap-3 border-b border-black/[0.06] px-4 py-3">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-green text-gold"><Icon name="shield" size={12} /></span>
            <span className="text-[12px] font-semibold">Diaspora Connect</span>
            <span className="ml-4 hidden flex-1 items-center gap-2 rounded-lg bg-cream px-3 py-1.5 text-[11px] text-muted sm:flex">
              <Icon name="search" size={11} /> Search anything
            </span>
            <span className="ml-auto flex items-center gap-2 text-[11px] font-semibold">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold text-[10px] text-green-dark">A</span>
              <span className="hidden sm:inline">Aminata Kamara</span>
            </span>
          </div>
          <div className="flex">
            {/* side nav */}
            <div className="hidden w-44 flex-shrink-0 border-r border-black/[0.06] p-3 md:block">
              {[["home", "Dashboard"], ["passport", "Consular"], ["shieldCheck", "Referrals"], ["briefcase", "Jobs"], ["calendar", "Events"], ["chat", "Community"]].map(([ic, l], i) => (
                <div key={l} className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11.5px] ${i === 1 ? "bg-green-50 font-semibold text-green" : "text-muted"}`}>
                  <Icon name={ic} size={13} /> {l}
                </div>
              ))}
            </div>
            {/* main */}
            <div className="min-w-0 flex-1 p-4 sm:p-5">
              <div className="text-[15px] font-semibold tracking-tight">Passport Renewal</div>
              <div className="font-mono text-[10px] text-muted">PSP-2026-1021</div>
              <div className="mt-4 grid grid-cols-4 gap-1.5">
                {steps.map((s, i) => (
                  <div key={s}>
                    <div className={`h-1.5 rounded-full ${i < 2 ? "bg-green" : i === 2 ? "bg-gold" : "bg-black/[0.07]"}`} />
                    <div className={`mt-1.5 text-[10px] leading-tight ${i <= 2 ? "font-semibold text-ink" : "text-muted"}`}>{s}</div>
                  </div>
                ))}
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-black/[0.06] p-3">
                  <div className="text-[10px] text-muted">Fee paid</div>
                  <div className="mt-1 text-lg font-semibold tracking-tight">£95.00</div>
                  <div className="mt-1 flex items-center gap-1.5 text-[10px] text-muted">
                    <span className="h-2 w-2 rounded-full" style={{ background: "#ff7900" }} /> Orange Money
                  </div>
                </div>
                <div className="rounded-xl border border-black/[0.06] p-3">
                  <div className="text-[10px] text-muted">Documents</div>
                  <div className="mt-1 text-lg font-semibold tracking-tight">3 of 3</div>
                  <div className="mt-1 text-[10px] text-green">All checked</div>
                </div>
                <div className="hidden rounded-xl border border-black/[0.06] p-3 sm:block">
                  <div className="text-[10px] text-muted">Caseworker</div>
                  <div className="mt-1 text-[13px] font-semibold">Hawa Sesay</div>
                  <div className="mt-1 text-[10px] text-muted">Replied 2 hours ago</div>
                </div>
              </div>
              <div className="mt-3 rounded-xl bg-cream p-3">
                <div className="flex items-end gap-1.5">
                  {[30, 42, 38, 55, 48, 62, 70, 58, 76, 84, 72, 90].map((h, i) => (
                    <div key={i} className={`flex-1 rounded-t ${i === 11 ? "bg-green" : "bg-green/20"}`} style={{ height: h * 0.6 }} />
                  ))}
                </div>
                <div className="mt-2 text-[10px] text-muted">Applications processed this year</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHead({ eyebrow, title, body, center = true }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-xl"}>
      <span className="eyebrow">{eyebrow}</span>
      <h2 className="mt-4 text-[2rem] leading-[1.1] sm:text-[2.6rem]">{title}</h2>
      {body && <p className={`mt-3 text-[15px] leading-relaxed text-muted ${center ? "mx-auto" : ""}`}>{body}</p>}
    </div>
  );
}

function Feature({ to, icon, title, body, tone = "light", className = "", image, children }) {
  const tones = {
    light: "bg-white ring-1 ring-green-dark/[0.07] text-ink",
    gold: "bg-[#fbf3dc] ring-1 ring-gold/30 text-ink",
    mint: "bg-green-50 ring-1 ring-green/10 text-ink",
  };
  return (
    <Link to={to} className={`group flex flex-col overflow-hidden rounded-3xl p-6 transition duration-200 hover:-translate-y-0.5 hover:shadow-lift ${tones[tone]} ${className}`}>
      {image && (
        <div className="-mx-6 -mt-6 mb-5 h-40 overflow-hidden">
          <img src={image.src} alt={image.alt} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
        </div>
      )}
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-green ring-1 ring-green-dark/[0.08]">
        <Icon name={icon} size={19} />
      </span>
      {children}
      <h3 className="mt-5 text-lg">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{body}</p>
      <span className="mt-auto flex items-center gap-1.5 pt-5 text-sm font-semibold text-green">
        Open <Icon name="arrowRight" size={14} className="transition group-hover:translate-x-1" />
      </span>
    </Link>
  );
}

export default function Landing() {
  const { currentMember, state } = useApp();
  const isAdmin = state.session.isAdmin;
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [audience, setAudience] = useState("member");

  function handleSearch(e) {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(routeForQuery(query));
  }

  const stats = [
    { n: CASE_TYPES.length, sup: "", label: "Consular services you can apply for and pay for online" },
    { n: PAYMENT_METHODS.length, sup: "", label: "Ways to pay, from mobile money to UK bank cards" },
    { n: "24/7", sup: "", label: "Track your application from anywhere, at any time" },
  ];

  return (
    <div>
      {/* ---------- Hero ---------- */}
      <section className="night -mt-px text-white">
        <img src={PHOTOS.skyline.src} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 -z-[2] h-full w-full object-cover opacity-[0.22] mix-blend-luminosity" />
        <WavingFlag width={120} className="pointer-events-none absolute right-6 top-10 hidden opacity-90 lg:block" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-white sm:h-40" aria-hidden="true" />
        {TILES.map((t, i) => (
          <span
            key={i}
            className={`grid-tile hidden sm:block ${t.b ? "bright" : ""}`}
            style={{ left: `calc(50% + ${t.x * 64}px)`, top: t.y * 64 }}
          />
        ))}

        <div className="mx-auto max-w-6xl px-4 pt-14 sm:px-6 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <Link
              to="/consular"
              className="rise inline-flex items-center gap-2 rounded-full bg-white/[0.06] py-1 pl-1 pr-3 text-xs font-medium text-white/80 ring-1 ring-white/15 transition hover:bg-white/10"
            >
              <span className="flex-shrink-0 whitespace-nowrap rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-green-dark">New</span>
              <Flag width={18} rounded={2} title="" />
              National ID renewals are now online
              <Icon name="arrowRight" size={12} />
            </Link>

            <h1 className="rise rise-2 mt-6 text-[2.15rem] leading-[1.06] min-[400px]:text-[2.5rem] sm:text-[3.6rem] lg:text-[4rem]">
              {state.siteSettings?.heroHeadline || "Passports, ID cards and visas, without the trip to the High Commission."}
            </h1>
            <p className="rise rise-3 mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-white/70 sm:text-lg">
              {state.siteSettings?.heroSub || "Apply online and follow every step."}
            </p>

            <div className="rise rise-4 mt-7 inline-flex rounded-full bg-white/[0.06] p-1 text-[13px] ring-1 ring-white/12" role="group" aria-label="I am">
              <button
                onClick={() => setAudience("member")}
                aria-pressed={audience === "member"}
                className={`rounded-full px-4 py-1.5 font-semibold transition ${audience === "member" ? "bg-gold text-green-dark" : "text-white/70 hover:text-white"}`}
              >
                I'm a member
              </button>
              <button
                onClick={() => setAudience("business")}
                aria-pressed={audience === "business"}
                className={`rounded-full px-4 py-1.5 font-semibold transition ${audience === "business" ? "bg-gold text-green-dark" : "text-white/70 hover:text-white"}`}
              >
                I run a business
              </button>
            </div>

            <div className="rise rise-4 mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {!currentMember && !isAdmin && audience === "member" && (
                <>
                  <Link to="/register" className="btn-light">Join the platform</Link>
                  <Link to="/login" className="btn-ghost-light">I already have an account <Icon name="arrowRight" size={14} /></Link>
                </>
              )}
              {!currentMember && !isAdmin && audience === "business" && (
                <>
                  <Link to="/register" className="btn-light">Register, then list your business</Link>
                  <Link to="/businesses" className="btn-ghost-light">Browse the directory <Icon name="arrowRight" size={14} /></Link>
                </>
              )}
              {currentMember && <Link to="/dashboard" className="btn-light">Go to my dashboard</Link>}
              {isAdmin && <Link to="/admin" className="btn-light">Go to admin dashboard</Link>}
            </div>

            <form onSubmit={handleSearch} className="rise rise-4 mx-auto mt-7 flex max-w-md items-center rounded-full bg-white/[0.06] p-1 ring-1 ring-white/12 focus-within:ring-white/35">
              <label className="flex min-w-0 flex-1 items-center gap-2 pl-4">
                <span className="text-white/50"><Icon name="search" size={15} /></span>
                <span className="sr-only">Search services</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search, e.g. “renew passport”"
                  className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white outline-none placeholder:text-white/45"
                />
              </label>
              <button type="submit" className="flex-shrink-0 rounded-full bg-white/10 px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-white/20">
                Search
              </button>
            </form>
          </div>

          {/* Preview with floating cards */}
          <div className="relative z-10 mx-auto mt-14 max-w-5xl">
            <div className="absolute -left-4 top-16 z-10 hidden rounded-2xl bg-white p-3.5 text-ink shadow-lift lg:block">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-flag-green" /> Members across the UK
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                <span className="font-display text-2xl font-semibold tracking-tight">12k+</span>
                <Faces size={26} />
              </div>
            </div>
            <div className="absolute -right-4 top-40 z-10 hidden rounded-2xl bg-white p-3.5 text-ink shadow-lift lg:block">
              <div className="text-[11px] font-medium text-muted">Payment received</div>
              <div className="mt-1 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-green-50 text-green"><Icon name="check" size={14} strokeWidth={2.2} /></span>
                <span className="font-display text-xl font-semibold tracking-tight">+ £95.00</span>
              </div>
            </div>
            <ProductPreview />
          </div>
        </div>
      </section>

      {/* ---------- Payment partners ---------- */}
      <section className="border-b border-green-dark/[0.07] bg-white">
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-2 sm:px-6">
          <p className="mx-auto text-center text-[13px] font-medium text-muted">Pay the way that works for you, in pounds or Leones</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            {["Orange Money", "Afrimoney", "Visa", "Mastercard", "Bank transfer"].map((n, i) => (
              <span key={n} className="flex items-center gap-2 font-display text-[15px] font-semibold tracking-tight text-ink/45">
                <span
                  className="h-4 w-4 rounded-full opacity-70"
                  style={{ background: ["#ff7900", "#7b2d8e", "#1a1f71", "#eb001b", "#0a4d36"][i] }}
                />
                {n}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Fees ---------- */}
      <section id="fees" className="scroll-mt-20 bg-white">
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16">
          <SectionHead
            eyebrow="Fees"
            title="Clear fees, paid online"
            body="What each consular service costs. Pay in pounds by card or bank transfer, or in Leones with Orange Money or Afrimoney."
          />
          <div className="mt-10 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5 sm:[&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1">
            {CASE_TYPES.map((t) => {
              const featured = t === "Passport Renewal";
              return (
                <Link
                  key={t}
                  to="/consular"
                  className={`group relative flex items-center gap-4 overflow-hidden rounded-3xl p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-lift sm:p-5 lg:flex-col lg:items-start lg:gap-0 ${
                    featured ? "night text-white" : "bg-cream text-ink ring-1 ring-green-dark/[0.06]"
                  }`}
                >
                  {featured && (
                    <span className="absolute right-3 top-3 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-green-dark lg:static lg:order-first lg:mb-3">
                      Most requested
                    </span>
                  )}
                  <span className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl ${featured ? "bg-white/10 text-gold ring-1 ring-white/15" : "bg-white text-green ring-1 ring-green-dark/[0.06]"}`}>
                    <Icon name={t.includes("ID") ? "idcard" : "passport"} size={20} />
                  </span>
                  <span className={`min-w-0 flex-1 lg:mt-5 lg:flex-none ${featured ? "pt-5 lg:pt-0" : ""}`}>
                    <span className={`block text-[14px] font-medium leading-snug ${featured ? "text-white/85" : "text-charcoal"}`}>{t}</span>
                    <span className={`mt-0.5 block text-xs ${featured ? "text-white/55" : "text-muted"}`}>≈ {sle(FEES[t])} by mobile money</span>
                  </span>
                  <span className={`flex-shrink-0 text-right lg:mt-auto lg:pt-5 lg:text-left ${featured ? "pt-5" : ""}`}>
                    <span className={`block font-display text-[1.9rem] font-semibold leading-none tracking-tight lg:text-[2.4rem] ${featured ? "text-white" : "text-green-dark"}`}>
                      £{FEES[t]}
                    </span>
                    <span className={`mt-1.5 hidden items-center gap-1 text-sm font-semibold lg:flex ${featured ? "text-gold" : "text-green"}`}>
                      Apply <Icon name="arrowRight" size={14} className="transition group-hover:translate-x-1" />
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
          <p className="mx-auto mt-6 max-w-2xl text-center text-xs leading-relaxed text-muted">
            Fees are in pounds sterling. Leone amounts are an estimate at £1 = Le {SLE_PER_GBP}; the exact amount is shown when you pay.
          </p>
        </div>
      </section>

      {/* ---------- Stats ---------- */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="grid gap-10 sm:grid-cols-3 sm:gap-0">
          {stats.map((s, i) => (
            <div key={s.label} className={`text-center sm:px-8 ${i > 0 ? "dash-divider sm:border-l" : ""}`}>
              <div className="font-display text-[4.2rem] font-light leading-none tracking-tighter text-green-dark sm:text-[5rem]">
                {s.n}
                <sup className="ml-1 align-super text-[0.4em] font-normal text-gold-dark">{s.sup}</sup>
              </div>
              <p className="mx-auto mt-3 max-w-[16rem] text-sm leading-relaxed text-muted">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Services bento ---------- */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
        <SectionHead
          eyebrow="Services"
          title="Everything the Commission offers, on one account"
          body="Consular services, trusted professionals, work and community, built for Sierra Leoneans in the UK."
        />

        <div className="mt-10 grid gap-4 lg:grid-cols-2">
          {/* Consular services */}
          <Link to="/consular" className="group flex flex-col rounded-3xl bg-white p-5 ring-1 ring-green-dark/[0.07] transition hover:-translate-y-0.5 hover:shadow-lift sm:p-7">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-50 text-green">
              <Icon name="passport" size={19} />
            </span>
            <h3 className="mt-5 text-xl">Consular services</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Apply for a new passport, renew a passport or National ID card, apply for a visa, or request an emergency travel
              certificate. Upload your documents, pay online and follow every step.
            </p>
            <div className="mt-6 rounded-2xl bg-cream p-4" aria-hidden="true">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-semibold text-charcoal">Passport Renewal</span>
                <span className="rounded-full bg-blue/10 px-2.5 py-1 text-[11px] font-semibold text-blue-dark">Processing</span>
              </div>
              <ol className="mt-4 space-y-3">
                {[
                  ["Submitted", "Payment of £95.00 confirmed", true],
                  ["Under review", "Documents checked", true],
                  ["Processing", "Sent to Freetown for issuance", true],
                  ["Ready to collect", "We will message you", false],
                ].map(([label, detail, done], i) => (
                  <li key={label} className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full ${
                        done ? (i === 2 ? "bg-gold text-green-dark" : "bg-green text-white") : "bg-white text-muted ring-1 ring-green-dark/15"
                      }`}
                    >
                      {done ? <Icon name="check" size={11} strokeWidth={2.6} /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                    </span>
                    <span>
                      <span className={`block text-[13px] font-medium ${done ? "text-charcoal" : "text-muted"}`}>{label}</span>
                      <span className="block text-xs text-muted">{detail}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <span className="mt-auto flex items-center gap-1.5 pt-6 text-sm font-semibold text-green">
              Start an application <Icon name="arrowRight" size={14} className="transition group-hover:translate-x-1" />
            </span>
          </Link>

          <div className="grid gap-4">
            {/* Dark glowing card */}
            <Link to="/referrals" className="group night grid overflow-hidden rounded-3xl p-6 text-white transition hover:-translate-y-0.5 hover:shadow-lift sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6 sm:p-7">
              <div>
                <span className="eyebrow eyebrow-dark">Confidential</span>
                <h3 className="mt-4 text-xl">Confidential referrals</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/70">
                  A verified immigration lawyer, GP, accountant or therapist in the UK or Sierra Leone. Only you and your caseworker see the request.
                </p>
                <span className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-gold">
                  Request a referral <Icon name="arrowRight" size={14} className="transition group-hover:translate-x-1" />
                </span>
              </div>
              <div className="glow-ring mx-auto mt-6 flex h-36 w-36 items-center justify-center rounded-full sm:mt-0" aria-hidden="true">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/20 backdrop-blur">
                  <Icon name="lock" size={22} />
                </span>
              </div>
            </Link>
            <div className="grid gap-4 sm:grid-cols-2">
              <Feature to="/jobs" icon="briefcase" title="Jobs board" body="Vetted listings across the UK. Apply in one click, or post an opening." />
              <Feature to="/businesses" icon="storefront" tone="gold" title="Business directory" body="Find and list Sierra Leonean-owned restaurants, services and shops." />
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <Feature to="/community" icon="chat" tone="mint" image={PHOTOS.elders} title="Community" body="Talk with members across the UK in moderated group chats.">
            <span className="mt-5 flex items-center gap-3">
              <Faces size={30} ring="ring-green-50" />
              <span className="text-xs font-medium text-muted">and members across the UK</span>
            </span>
          </Feature>
          <Feature to="/events" icon="calendar" image={PHOTOS.beach} title="Events and news" body="Celebrations, forums and meetups in the UK and in Sierra Leone, plus Commission announcements." />
          <Feature to="/youth" icon="leaf" image={PHOTOS.children} title="Youth connection" body="A board and group chat for second-generation members: mentorship, culture and language." />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
          <span className="mr-1 text-sm font-medium text-muted">Popular:</span>
          {POPULAR.map((p) => (
            <Link
              key={p.label}
              to={p.to}
              className="rounded-full bg-white px-3.5 py-1.5 text-[13px] font-medium text-green-dark ring-1 ring-green-dark/[0.08] transition hover:bg-green-50 hover:ring-green/30"
            >
              {p.label}
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="border-y border-green-dark/[0.07] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <SectionHead
            eyebrow="How it works"
            title="Your application, tracked clearly"
            body="Three steps from your sofa to the collection desk, with a real caseworker behind every one."
          />
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-3xl bg-cream p-7 ring-1 ring-green-dark/[0.05]">
                <span className="font-display text-5xl font-light tracking-tighter text-green/30">0{i + 1}</span>
                <h3 className="mt-6 text-xl">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      {(state.siteSettings?.faqs || []).length > 0 && (
        <section className="mx-auto max-w-3xl px-4 pt-16 sm:px-6 sm:pt-24">
          <SectionHead eyebrow="FAQ" title="Common questions" />
          <div className="mt-10 space-y-3">
            {state.siteSettings.faqs.map((f) => (
              <details key={f.id} className="group rounded-2xl bg-white px-5 py-4 ring-1 ring-green-dark/[0.07] open:shadow-card">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-charcoal">
                  {f.q}
                  <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-cream text-lg text-green transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* ---------- Closing call to action ---------- */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="night rounded-[2rem] px-6 py-14 text-center text-white sm:px-12 sm:py-20">
          <img src={PHOTOS.sunset.src} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 -z-[2] h-full w-full object-cover opacity-30 mix-blend-luminosity" />
          <span className="eyebrow eyebrow-dark">Confidential by design</span>
          <h2 className="mx-auto mt-5 max-w-2xl text-[2rem] leading-[1.1] sm:text-[2.8rem]">
            Your High Commission, a few taps away
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-white/70">
            Referral requests are only ever visible to you and Commission caseworkers, never to other members,
            employers or businesses on the platform.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {currentMember ? (
              <Link to="/dashboard" className="btn-light">Go to my dashboard</Link>
            ) : (
              <Link to="/register" className="btn-light">Join the platform</Link>
            )}
            <Link to="/referrals" className="btn-ghost-light">Request a referral <Icon name="arrowRight" size={14} /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
