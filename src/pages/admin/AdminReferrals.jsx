import { useState } from "react";
import { useApp } from "../../context/AppContext";
import PageHeader from "../../components/PageHeader";
import Card from "../../components/Card";
import StatusPill from "../../components/StatusPill";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import { Field, Select } from "../../components/FormField";
import { urgencyLabel, proBonoUsedFor, settingsFrom, categoryLabel } from "../../lib/referrals";
import { gbp } from "../../data/payments";

export default function AdminReferrals() {
  const { state, actions } = useApp();
  const [matching, setMatching] = useState(null);
  const [proId, setProId] = useState("");

  function memberFor(id) {
    return state.members.find((m) => m.id === id);
  }

  function openMatch(r) {
    setMatching(r);
    const candidates = state.professionals.filter(
      (p) =>
        p.category === r.category &&
        p.verificationStatus === "verified" &&
        (!r.country || p.country === r.country) &&
        (!r.city || p.city === r.city)
    );
    setProId(candidates[0]?.id || "");
  }

  function handleMatch(e) {
    e.preventDefault();
    if (!proId) return;
    actions.matchReferral(matching.id, proId, state.professionals);
    setMatching(null);
  }

  const referrals = [...state.referrals].sort(
    (a, b) => new Date(b.submittedAt) - new Date(a.submittedAt)
  );
  const candidates = matching
    ? state.professionals.filter(
        (p) =>
          p.category === matching.category &&
          p.verificationStatus === "verified" &&
          (!matching.country || p.country === matching.country) &&
          (!matching.city || p.city === matching.city)
      )
    : [];
  const { proBonoPerYear } = settingsFrom(state.siteSettings);
  const proBonoRows = state.professionals
    .filter((p) => p.verificationStatus === "verified")
    .map((p) => ({ p, used: proBonoUsedFor(p.id, state.referrals) }))
    .sort((a, b) => b.used - a.used);

  return (
    <div>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
        <PageHeader icon="shieldCheck" eyebrow="Commission desk" title="Referral management" sub="Confidential and only visible to Commission caseworkers. Match members to verified professionals." />

        <div className="mt-6 space-y-3">
          {referrals.length === 0 ? (
            <EmptyState title="No referral requests" />
          ) : (
            referrals.map((r) => {
              const member = memberFor(r.memberId);
              const pro = r.matchedProfessionalId
                ? state.professionals.find((p) => p.id === r.matchedProfessionalId)
                : null;
              return (
                <Card key={r.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-medium text-charcoal">
                        {member?.fullName || "Unknown"} — {categoryLabel(r)}
                      </div>
                      <div className="text-xs text-muted">
                        {[r.city, r.country].filter(Boolean).join(", ")}
                        {r.urgency ? ` · ${urgencyLabel(r.urgency)}` : ""}
                        {r.sentTo != null ? ` · sent to ${r.sentTo}` : ""}
                        {r.hardship ? " · pro bono requested" : ""}
                      </div>
                      <div className="mt-1 text-xs text-muted">"{r.description}"</div>
                      {(r.offers || []).length > 0 && !pro && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {r.offers.map((o) => (
                            <span key={o.professionalId} className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-medium text-charcoal/80">
                              {o.fullName || o.professionalId}: {o.proBono ? "pro bono" : gbp(o.price)}
                            </span>
                          ))}
                        </div>
                      )}
                      {pro && (
                        <div className="mt-1 text-xs text-green">
                          Matched to {pro.fullName} ({pro.firm}, {pro.city})
                          {r.proBono ? " · pro bono" : r.payment ? ` · ${gbp(r.payment.amount)} paid, ${gbp(r.payment.serviceFee || 0)} service fee` : ""}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill status={r.status} />
                      {r.status !== "Closed" && r.status !== "Withdrawn" && (
                        <>
                          <button
                            onClick={() => openMatch(r)}
                            className="rounded-full bg-blue px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-dark"
                          >
                            {pro ? "Rematch" : "Match"}
                          </button>
                          <button
                            onClick={() => actions.closeReferral(r.id)}
                            className="rounded-lg border border-black/10 px-3 py-1.5 text-xs font-medium text-charcoal hover:bg-black/5"
                          >
                            Close
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        <h2 className="mt-10 font-serif text-lg font-semibold text-charcoal">Pro bono this year</h2>
        <p className="text-sm text-muted">Each verified professional is asked to take on {proBonoPerYear} pro bono cases a year.</p>
        <div className="mt-3 overflow-x-auto rounded-[1.4rem] bg-white ring-1 ring-green-dark/[0.04]">
          <table className="w-full min-w-[32rem] text-left text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-muted">
                <th className="px-5 py-3 font-medium">Professional</th>
                <th className="px-5 py-3 font-medium">City</th>
                <th className="px-5 py-3 font-medium">Pro bono</th>
              </tr>
            </thead>
            <tbody>
              {proBonoRows.map(({ p, used }) => (
                <tr key={p.id} className="border-t border-dashed border-green-dark/10">
                  <td className="px-5 py-3"><span className="font-medium text-charcoal">{p.fullName}</span><span className="block text-xs text-muted">{p.category}</span></td>
                  <td className="px-5 py-3 text-muted">{p.city}</td>
                  <td className="px-5 py-3">
                    <span className="flex items-center gap-3">
                      <span className="h-2 w-24 overflow-hidden rounded-full bg-[#eef3f0]"><span className="block h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (used / proBonoPerYear) * 100)}%` }} /></span>
                      <span className="text-xs font-semibold text-charcoal">{used} of {proBonoPerYear}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={!!matching} onClose={() => setMatching(null)} title="Match to Professional">
        {candidates.length === 0 ? (
          <p className="text-sm text-muted">
            No verified professionals available in this category yet.
          </p>
        ) : (
          <form onSubmit={handleMatch} className="space-y-4">
            <Field label="Verified professional">
              <Select value={proId} onChange={(e) => setProId(e.target.value)}>
                {candidates.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} — {p.firm} ({p.city}, {p.country})
                  </option>
                ))}
              </Select>
            </Field>
            <button
              type="submit"
              className="w-full rounded-lg bg-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-dark"
            >
              Confirm Match
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
