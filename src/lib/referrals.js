// Shared rules for the referral marketplace, used by members, professionals
// and staff screens. The database enforces the same rules (supabase/schema.sql).
import { CATEGORY_KEYWORDS } from "../data/seed";

export const URGENCY = [
  { key: "routine", label: "Routine", hint: "In the next few weeks" },
  { key: "soon", label: "Soon", hint: "Within a week" },
  { key: "urgent", label: "Urgent", hint: "As soon as possible" },
];
export const urgencyLabel = (k) => URGENCY.find((u) => u.key === k)?.label || "Routine";

export const OPEN_STATUSES = ["Open", "Offers received", "Submitted", "Caseworker Review"];
export const isOpen = (r) => OPEN_STATUSES.includes(r.status);

export function settingsFrom(siteSettings) {
  return {
    feePercent: Number(siteSettings?.serviceFeePercent ?? 20),
    proBonoPerYear: Number(siteSettings?.proBonoPerYear ?? 5),
  };
}

export function feeSplit(price, feePercent) {
  const fee = Math.round(Number(price) * feePercent) / 100;
  return { fee, payout: Math.round((Number(price) - fee) * 100) / 100 };
}

// Verified, available professionals a request would go to.
export function matchingProfessionals(professionals, { category, country, city }) {
  return (professionals || []).filter(
    (p) =>
      p.verificationStatus === "verified" &&
      p.availability !== "unavailable" &&
      p.category === category &&
      (!country || p.country === country) &&
      (!city || p.city === city)
  );
}

// Pro bono cases a professional has taken on this calendar year.
// Works on the full referral list (staff, local mode) and on a professional's own view.
export function proBonoUsedFor(proId, referrals) {
  const year = new Date().getFullYear();
  return (referrals || []).filter((r) => {
    const mine = r.matchedProfessionalId === proId || r.matchedToMe;
    const when = r.matchedAt ? new Date(r.matchedAt) : null;
    return mine && r.proBono && r.status !== "Withdrawn" && when && when.getFullYear() === year;
  }).length;
}

// Free-text search: "doctors", "immigration lawyer", "tax", "Dr Conteh"...
export function searchProfessionals(professionals, { query, city, country }) {
  const words = (query || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((w) => w.replace(/s$/, ""))
    .filter((w) => w.length > 1);
  return (professionals || []).filter((p) => {
    if (p.verificationStatus !== "verified") return false;
    if (city && p.city !== city) return false;
    if (country && p.country !== country) return false;
    if (!words.length) return true;
    const hay = [
      p.category,
      ...(CATEGORY_KEYWORDS[p.category] || []),
      ...(p.specialisms || []),
      p.fullName,
      p.firm,
      p.bio,
      ...(p.languages || []),
    ]
      .join(" ")
      .toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export function countByCategory(list) {
  const out = {};
  list.forEach((p) => {
    out[p.category] = (out[p.category] || 0) + 1;
  });
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
}

// Plural-friendly name for a category, e.g. "immigration lawyers", "doctors".
export function categoryNoun(category, n) {
  const map = {
    "GP / Doctor": ["doctor", "doctors"],
    "Mental Health / Therapist": ["therapist", "therapists"],
    Other: ["professional", "professionals"],
  };
  const [one, many] = map[category] || [category.toLowerCase(), `${category.toLowerCase()}s`];
  return n === 1 ? one : many;
}

const ERRORS = {
  PRO_BONO_LIMIT: "You've used all your pro bono places for this year. You can still offer to help at your Diaspora Connect price.",
  PRICE_REQUIRED: "Enter the price you'll charge through Diaspora Connect.",
  REQUEST_CLOSED: "This request is no longer open.",
  NOT_FOR_YOU: "This request isn't for your profession or city.",
  NOT_A_VERIFIED_PROFESSIONAL: "Your profile needs to be verified by the High Commission before you can respond to requests.",
  PAYMENT_REQUIRED: "Payment is needed to confirm this professional.",
  OFFER_NOT_FOUND: "That offer is no longer available.",
  NOT_YOUR_REQUEST: "That request isn't yours.",
  NOT_ALLOWED: "You can't do that for this request.",
};
export function referralError(e) {
  const msg = e?.message || String(e || "");
  const code = Object.keys(ERRORS).find((k) => msg.includes(k));
  return code ? ERRORS[code] : "Something went wrong. Please try again.";
}

export const initials = (name) =>
  (name || "?")
    .replace(/^(Dr\.?|Barrister|Solicitor)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

// A referral as a professional sees it (mirrors referral_for_professional in
// the database): anonymous until that professional is chosen.
export function toProView(r, pro, members) {
  const matchedToMe = r.matchedProfessionalId === pro.id;
  const closed = (r.matchedProfessionalId && !matchedToMe) || ["Withdrawn", "Closed"].includes(r.status);
  const member = matchedToMe ? (members || []).find((m) => m.id === r.memberId) : null;
  return {
    id: r.id,
    category: r.category,
    country: r.country,
    city: r.city,
    urgency: r.urgency,
    hardship: !!r.hardship,
    description: r.description,
    submittedAt: r.submittedAt,
    status: closed ? "Closed" : r.status,
    myOffer: (r.offers || []).find((o) => o.professionalId === pro.id) || null,
    matchedToMe,
    matchedAt: matchedToMe ? r.matchedAt : null,
    proBono: matchedToMe ? r.proBono : null,
    payment: matchedToMe && r.payment ? { amount: r.payment.amount, serviceFee: r.payment.serviceFee, payout: r.payment.payout, status: r.payment.status } : null,
    client: member ? { fullName: member.fullName, email: member.email, phone: member.phone, city: member.city } : null,
  };
}

// Requests a professional can answer, plus ones they've answered or won.
export function proReferrals(referrals, pro, members, alreadyViews) {
  if (alreadyViews) return referrals || [];
  return (referrals || [])
    .filter((r) => {
      const offered = (r.offers || []).some((o) => o.professionalId === pro.id);
      const eligible =
        ["Open", "Offers received"].includes(r.status) &&
        pro.verificationStatus === "verified" &&
        r.category === pro.category &&
        (!r.country || r.country === pro.country) &&
        (!r.city || r.city === pro.city) &&
        !(r.declinedBy || []).includes(pro.id);
      return offered || eligible || r.matchedProfessionalId === pro.id;
    })
    .map((r) => toProView(r, pro, members))
    .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
}

// "Other" requests carry what the member typed.
export function categoryLabel(r) {
  return r?.category === "Other" && r.otherCategory ? `Other: ${r.otherCategory}` : r?.category;
}

// Shown wherever members look for professionals, and agreed to before a request.
export const PROFESSIONAL_DISCLAIMER =
  "Professionals on Diaspora Connect are independent. The High Commission checks their identity and professional registration, but does not provide, supervise or guarantee their advice or services, and is not responsible for them. Any advice, agreement or fee is between you and the professional.";

const HEALTH = ["GP / Doctor", "Dentist", "Mental Health / Therapist"];
export const isHealthCategory = (c) => HEALTH.includes(c);
export const EMERGENCY_NOTE =
  "This is not an emergency service. In a medical emergency call 999. For urgent medical advice call NHS 111. If you are struggling to cope, you can call Samaritans free on 116 123, any time.";
