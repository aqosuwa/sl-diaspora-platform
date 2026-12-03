import { useMemo, useState } from "react";
import { useApp } from "../../context/AppContext";
import { REFERRAL_CATEGORIES, COUNTRIES, UK_CITIES, SL_CITIES, citiesFor } from "../../data/seed";
import Card from "../../components/Card";
import StatusPill from "../../components/StatusPill";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import Icon from "../../components/Icon";
import PaymentPanel from "../../components/PaymentPanel";
import ProfessionalCard, { Avatar } from "../../components/ProfessionalCard";
import { Field, Select, Textarea, Input } from "../../components/FormField";
import PageHeader from "../../components/PageHeader";
import {
  URGENCY,
  urgencyLabel,
  isOpen,
  settingsFrom,
  matchingProfessionals,
  searchProfessionals,
  countByCategory,
  categoryNoun,
  categoryLabel,
  PROFESSIONAL_DISCLAIMER,
  EMERGENCY_NOTE,
  isHealthCategory,
  proBonoUsedFor,
} from "../../lib/referrals";
import { gbp } from "../../data/payments";

const PAGE = 6;

function NewRequestModal({ open, onClose, initial }) {
  const { state, actions, currentMember } = useApp();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const recipients = matchingProfessionals(state.professionals, form);
  const where = form.city || (form.country === "United Kingdom" ? "the UK" : form.country);

  function submit(e) {
    e.preventDefault();
    if (form.category === "Other" && !(form.otherCategory || "").trim()) return setError("You chose \"Other\". Please say what kind of professional you need.");
    if (!form.description.trim()) return setError("Tell the professional briefly what you need help with.");
    if (!form.disclaimerAccepted) return setError("Please confirm you understand the notice above the send button.");
    const { otherCategory, disclaimerAccepted, ...rest } = form;
    actions.submitReferral(currentMember.id, {
      ...rest,
      ...(form.category === "Other" ? { otherCategory: otherCategory.trim() } : {}),
      description: form.description.trim(),
      disclaimerAcceptedAt: new Date().toISOString(),
    });
    onClose(true);
  }

  return (
    <Modal open={open} onClose={() => onClose(false)} title="New confidential request" wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="What kind of professional?">
            <Select value={form.category} onChange={(e) => set("category", e.target.value)}>
              {REFERRAL_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Country">
            <Select value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value, city: "" }))}>
              {COUNTRIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
        </div>
        {form.category === "Other" && (
          <Field label="What kind of professional do you need?">
            <Input value={form.otherCategory || ""} onChange={(e) => set("otherCategory", e.target.value)} placeholder="e.g. Architect, Surveyor, Translator" />
          </Field>
        )}
        <Field label="City" hint="Choose “Any city” to reach every matching professional in the country.">
          <Select value={form.city} onChange={(e) => set("city", e.target.value)}>
            <option value="">Any city in {form.country === "United Kingdom" ? "the UK" : form.country}</option>
            {citiesFor(form.country).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-charcoal">How soon do you need help?</span>
          <div className="grid grid-cols-3 gap-2" role="radiogroup">
            {URGENCY.map((u) => (
              <button
                key={u.key}
                type="button"
                role="radio"
                aria-checked={form.urgency === u.key}
                onClick={() => set("urgency", u.key)}
                className={`rounded-2xl px-3 py-2.5 text-left transition ${form.urgency === u.key ? "bg-green-dark text-white" : "bg-[#f5f8f6] text-charcoal ring-1 ring-green-dark/[0.06] hover:bg-green-50"}`}
              >
                <span className="block text-sm font-semibold">{u.label}</span>
                <span className={`block text-[11px] ${form.urgency === u.key ? "text-white/70" : "text-muted"}`}>{u.hint}</span>
              </button>
            ))}
          </div>
        </div>
        <Field label="Briefly describe what you need" hint="Professionals see this without your name or contact details.">
          <Textarea rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="e.g. I need advice on renewing my visa before it expires in March." />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[#f5f8f6] px-3.5 py-3 text-sm text-charcoal ring-1 ring-green-dark/[0.05] transition hover:bg-green-50">
          <input type="checkbox" checked={form.hardship} onChange={(e) => set("hardship", e.target.checked)} className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#0a4d36]" />
          <span>
            <span className="font-medium">I can't afford the fee: ask for pro bono (free) help</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted">
              Every professional on Diaspora Connect gives some free help each year. If none is available, you can still choose a paid offer.
            </span>
          </span>
        </label>
        <div className={`flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ${recipients.length ? "bg-green-50 text-green-dark" : "bg-gold/15 text-charcoal"}`}>
          <Icon name={recipients.length ? "users" : "shieldCheck"} size={18} />
          <span>
            {recipients.length
              ? `This goes confidentially to ${recipients.length} verified ${categoryNoun(form.category, recipients.length)} in ${where}. Anyone who can help will send you an offer, and you choose.`
              : `There are no verified ${categoryNoun(form.category, 2)} in ${where} yet. Send it anyway and a caseworker will find someone for you.`}
          </span>
        </div>
        {isHealthCategory(form.category) && (
          <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{EMERGENCY_NOTE}</p>
        )}
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[#fbf3dc] px-3.5 py-3 text-xs leading-relaxed text-charcoal ring-1 ring-gold/30">
          <input type="checkbox" checked={!!form.disclaimerAccepted} onChange={(e) => set("disclaimerAccepted", e.target.checked)} className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#0a4d36]" />
          <span>
            <span className="block text-sm font-medium">I understand</span>
            {PROFESSIONAL_DISCLAIMER}
          </span>
        </label>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={!form.disclaimerAccepted} className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50">
          <Icon name="lock" size={15} /> Send confidentially
        </button>
      </form>
    </Modal>
  );
}

function OfferCard({ offer, referral, onChoose }) {
  const { state } = useApp();
  const pro = state.professionals.find((p) => p.id === offer.professionalId) || {};
  const name = offer.fullName || pro.fullName || "Verified professional";
  const usual = offer.standardFee || pro.standardFee;
  return (
    <div className={`rounded-2xl p-4 ring-1 ${offer.status === "chosen" ? "bg-green-50 ring-green/20" : "bg-[#f7faf8] ring-green-dark/[0.06]"}`}>
      <div className="flex flex-wrap items-start gap-3">
        <Avatar id={offer.professionalId} name={name} photo={offer.photo || pro.photo} size={40} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-charcoal">{name}</p>
          <p className="text-xs text-muted">
            {[offer.firm || pro.firm, offer.city || pro.city, (offer.yearsExperience || pro.yearsExperience) && `${offer.yearsExperience || pro.yearsExperience} years`, offer.regulator || pro.regulator]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="text-right">
          {offer.proBono ? (
            <span className="inline-block rounded-full bg-gold px-3 py-1 text-xs font-bold text-green-dark">Pro bono · Free</span>
          ) : (
            <>
              <p className="font-display text-xl font-semibold tracking-tight text-green-dark">{gbp(offer.price)}</p>
              {offer.hours ? (
                <>
                  <p className="text-[11px] text-muted">{gbp(offer.rate)}/hr × {offer.hours} {offer.hours === 1 ? "hour" : "hours"} (estimated)</p>
                  {usual > offer.rate && <p className="text-[11px] text-muted">usually <span className="line-through">£{usual}/hr</span></p>}
                </>
              ) : (
                usual > offer.price && <p className="text-[11px] text-muted">usually <span className="line-through">£{usual}</span></p>
              )}
            </>
          )}
        </div>
      </div>
      {offer.note && <p className="mt-3 rounded-xl bg-white px-3 py-2 text-sm text-charcoal">&ldquo;{offer.note}&rdquo;</p>}
      {onChoose && isOpen(referral) && offer.status === "pending" && (
        <button onClick={() => onChoose(offer)} className="btn-primary mt-3 !w-full !py-2.5 sm:!w-auto">
          Choose {name.split(" ").slice(-1)[0]}
        </button>
      )}
      {offer.status === "chosen" && <p className="mt-2 text-xs font-semibold text-green">You chose this professional</p>}
    </div>
  );
}

function ReferralCard({ r, onChoose }) {
  const { state, actions } = useApp();
  const [showTimeline, setShowTimeline] = useState(false);
  const pending = (r.offers || []).filter((o) => o.status === "pending");
  const legacyPro = !r.professionalContact && r.matchedProfessionalId ? state.professionals.find((p) => p.id === r.matchedProfessionalId) : null;
  const contact = r.professionalContact || (legacyPro && { fullName: legacyPro.fullName, firm: legacyPro.firm, city: legacyPro.city });
  const open = isOpen(r);

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg font-semibold text-charcoal">{categoryLabel(r)}</h3>
          <p className="text-xs text-muted">
            {r.city || r.country || ""}
            {r.city && r.country ? `, ${r.country}` : ""} · Sent {new Date(r.submittedAt).toLocaleDateString("en-GB")}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {r.urgency && <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-charcoal/80">{urgencyLabel(r.urgency)}</span>}
            {r.hardship && <span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-[11px] font-semibold text-gold-dark">Pro bono requested</span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusPill status={r.status} />
          {open && (
            <button onClick={() => actions.withdrawReferral(r.id)} className="text-xs font-medium text-red-600 hover:underline">
              Withdraw
            </button>
          )}
        </div>
      </div>
      <p className="mt-3 text-sm text-muted">&ldquo;{r.description}&rdquo;</p>

      {open && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-blue/5 px-3 py-2 text-xs text-blue-dark">
          <Icon name="users" size={14} />
          {r.sentTo
            ? `Sent to ${r.sentTo} verified ${categoryNoun(r.category, r.sentTo)}. ${pending.length ? `${pending.length} ${pending.length === 1 ? "has" : "have"} offered to help. Choose one below.` : "Offers will appear here."}`
            : "A caseworker is finding a professional for you."}
        </p>
      )}

      {(r.offers || []).length > 0 && r.status !== "Withdrawn" && (
        <div className="mt-4 space-y-3">
          {(open ? pending : (r.offers || []).filter((o) => o.status === "chosen")).map((o) => (
            <OfferCard key={o.professionalId} offer={o} referral={r} onChoose={(offer) => onChoose(r, offer)} />
          ))}
        </div>
      )}

      {contact && ["Matched", "Completed"].includes(r.status) && (
        <div className="mt-4 rounded-2xl bg-green-dark p-4 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">Your professional</p>
          <p className="mt-1 font-semibold">{contact.fullName}</p>
          <p className="text-xs text-white/70">{[contact.firm, contact.city].filter(Boolean).join(" · ")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {contact.email && (
              <a href={`mailto:${contact.email}`} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/15 hover:bg-white/20">
                {contact.email}
              </a>
            )}
            {contact.phone && (
              <a href={`tel:${contact.phone.replace(/\s+/g, "")}`} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/15 hover:bg-white/20">
                {contact.phone}
              </a>
            )}
          </div>
          <p className="mt-3 text-xs text-white/70">
            {r.proBono ? "Pro bono: no fee to pay." : r.payment ? `Paid ${gbp(r.payment.amount)} · receipt ${r.payment.receiptNo}` : ""}
          </p>
          {r.status === "Matched" && (
            <button onClick={() => actions.completeReferral(r.id, false)} className="mt-3 text-xs font-semibold text-gold hover:underline">
              Mark as completed
            </button>
          )}
        </div>
      )}

      <button onClick={() => setShowTimeline((s) => !s)} className="mt-4 text-xs font-semibold text-green hover:underline">
        {showTimeline ? "Hide progress" : "Show progress"}
      </button>
      {showTimeline && (
        <ol className="mt-3 space-y-2 border-t border-black/5 pt-3">
          {r.timeline.map((t, i) => (
            <li key={i} className="flex items-start gap-3 text-sm">
              <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-green" />
              <div>
                <div className="font-medium text-charcoal">{t.status}</div>
                <div className="text-xs text-muted">
                  {new Date(t.at).toLocaleDateString("en-GB")} · {t.note}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

export default function Referrals() {
  const { state, actions, currentMember } = useApp();
  const { proBonoPerYear } = settingsFrom(state.siteSettings);
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [requestFor, setRequestFor] = useState(null);
  const [choosing, setChoosing] = useState(null); // { referral, offer }
  const [chooseError, setChooseError] = useState("");
  const [sentNotice, setSentNotice] = useState(false);

  const country = SL_CITIES.includes(city) ? "Sierra Leone" : city ? "United Kingdom" : "";
  const found = useMemo(
    () => searchProfessionals(state.professionals, { query, city, country }).filter((p) => !category || p.category === category),
    [state.professionals, query, city, country, category]
  );
  const allForQuery = useMemo(() => searchProfessionals(state.professionals, { query, city, country }), [state.professionals, query, city, country]);
  const byCategory = countByCategory(allForQuery);
  const where = city || "all cities";
  const headlineCat = category || (byCategory.length === 1 ? byCategory[0][0] : "");

  const myReferrals = state.referrals
    .filter((r) => r.memberId === currentMember.id)
    .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

  function openRequest(pro) {
    setRequestFor({
      category: pro?.category || category || REFERRAL_CATEGORIES[0],
      country: pro?.country || country || "United Kingdom",
      city: pro?.city || city || "",
      urgency: "routine",
      hardship: false,
      description: "",
    });
  }

  async function confirmChoice(payment) {
    setChooseError("");
    const res = await actions.chooseOffer(choosing.referral.id, choosing.offer.professionalId, payment);
    if (res?.error) setChooseError(res.error);
    else setChoosing(null);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader photo="sunset"
        icon="shieldCheck"
        eyebrow="Confidential"
        title="Find a professional"
        sub="Search verified lawyers, doctors, accountants and more. Members pay less on Diaspora Connect, and every professional gives some free help each year."
        action={{ label: "+ New request", onClick: () => openRequest(null) }}
      >
        <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3.5 py-1.5 text-xs font-medium text-white/80 ring-1 ring-white/12">
          <Icon name="lock" size={13} /> Professionals see your request without your name until you choose them.
        </span>
      </PageHeader>

      <div className="mt-4 flex gap-3 rounded-2xl bg-white px-4 py-3 text-xs leading-relaxed text-charcoal ring-1 ring-green-dark/[0.08]">
        <span className="mt-0.5 flex-shrink-0 text-gold-dark"><Icon name="alert" size={16} /></span>
        <span>
          <strong className="font-semibold">Please note:</strong> {PROFESSIONAL_DISCLAIMER} <strong className="font-semibold">{EMERGENCY_NOTE}</strong>
        </span>
      </div>

      {sentNotice && (
        <div role="status" className="mt-4 flex items-start justify-between gap-3 rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-dark ring-1 ring-green/15">
          <span>Your request has been sent confidentially. Offers will appear under &ldquo;Your requests&rdquo;.</span>
          <button onClick={() => setSentNotice(false)} className="font-semibold">OK</button>
        </div>
      )}

      {/* Search */}
      <div className="mt-4 rounded-[1.4rem] bg-white p-5 ring-1 ring-green-dark/[0.04] sm:p-6">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <label className="relative block">
            <span className="sr-only">Search professionals</span>
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"><Icon name="search" size={16} /></span>
            <Input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
              placeholder="Search, e.g. doctors, immigration lawyer, tax"
              className="!pl-10"
            />
          </label>
          <label className="block">
            <span className="sr-only">City</span>
            <Select value={city} onChange={(e) => { setCity(e.target.value); setShown(PAGE); }}>
              <option value="">All cities</option>
              <optgroup label="United Kingdom">
                {UK_CITIES.map((c) => <option key={c}>{c}</option>)}
              </optgroup>
              <optgroup label="Sierra Leone">
                {SL_CITIES.map((c) => <option key={c}>{c}</option>)}
              </optgroup>
            </Select>
          </label>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          <button onClick={() => setCategory("")} className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${!category ? "bg-green-dark text-white" : "bg-cream text-charcoal hover:bg-green-50"}`}>
            All ({allForQuery.length})
          </button>
          {byCategory.map(([c, n]) => (
            <button key={c} onClick={() => setCategory(c === category ? "" : c)} className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${category === c ? "bg-green-dark text-white" : "bg-cream text-charcoal hover:bg-green-50"}`}>
              {c} ({n})
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <p className="text-charcoal">
            <span className="font-display text-4xl font-semibold tracking-tight text-green-dark">{found.length}</span>{" "}
            <span className="text-[15px]">
              verified {headlineCat ? categoryNoun(headlineCat, found.length) : found.length === 1 ? "professional" : "professionals"} in {where}
            </span>
          </p>
          {found.length > 0 && (
            <button onClick={() => openRequest(found.length && headlineCat ? { category: headlineCat, country: country || found[0].country, city } : null)} className="btn-primary !w-auto">
              <Icon name="lock" size={15} /> Send a confidential request
            </button>
          )}
        </div>
      </div>

      {found.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title={`No verified professionals match${city ? ` in ${city}` : ""}`}
            body="Try another city or a broader search. You can still send a request and a caseworker will find someone for you."
            action={<button onClick={() => openRequest(null)} className="btn-primary !w-auto">Send a request</button>}
          />
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {found.slice(0, shown).map((p) => (
              <ProfessionalCard
                key={p.id}
                pro={p.proBonoUsed != null ? p : { ...p, proBonoUsed: proBonoUsedFor(p.id, state.referrals) }}
                proBonoPerYear={proBonoPerYear}
                onRequest={openRequest}
              />
            ))}
          </div>
          {found.length > shown && (
            <div className="mt-4 text-center">
              <button onClick={() => setShown((n) => n + PAGE)} className="btn-secondary !w-auto">
                Show more ({found.length - shown})
              </button>
            </div>
          )}
        </>
      )}

      {/* My requests */}
      <h2 className="mt-10 font-serif text-xl font-semibold text-charcoal">Your requests</h2>
      <div className="mt-4 space-y-4">
        {myReferrals.length === 0 ? (
          <EmptyState
            title="No requests yet"
            body="When you send a request, offers from verified professionals appear here. Only you can see them."
          />
        ) : (
          myReferrals.map((r) => <ReferralCard key={r.id} r={r} onChoose={(referral, offer) => { setChooseError(""); setChoosing({ referral, offer }); }} />)
        )}
      </div>

      {requestFor && (
        <NewRequestModal
          open
          initial={requestFor}
          onClose={(sent) => {
            setRequestFor(null);
            if (sent) setSentNotice(true);
          }}
        />
      )}

      <Modal open={!!choosing} onClose={() => setChoosing(null)} title={choosing?.offer.proBono ? "Confirm pro bono help" : "Pay and confirm"} wide={!choosing?.offer.proBono}>
        {choosing && (
          <div className="space-y-4">
            <p className="text-sm text-charcoal">
              You're choosing <strong>{choosing.offer.fullName || "this professional"}</strong> for your {categoryNoun(choosing.referral.category, 1)} request.
              Once confirmed, you'll both see each other's contact details.
            </p>
            {chooseError && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{chooseError}</p>}
            {choosing.offer.proBono ? (
              <button onClick={() => confirmChoice(null)} className="btn-primary w-full">Confirm, free of charge</button>
            ) : (
              <PaymentPanel amount={Number(choosing.offer.price)} onPaid={(payment) => confirmChoice(payment)} onBack={() => setChoosing(null)} />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
