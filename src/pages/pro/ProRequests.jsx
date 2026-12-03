import { useEffect, useState } from "react";
import { useApp } from "../../context/AppContext";
import PageHeader from "../../components/PageHeader";
import Card from "../../components/Card";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import StatusPill from "../../components/StatusPill";
import Icon from "../../components/Icon";
import { Field, Input, Textarea } from "../../components/FormField";
import { proReferrals, proBonoUsedFor, settingsFrom, feeSplit, urgencyLabel, categoryNoun, categoryLabel } from "../../lib/referrals";

export function useProData() {
  const { state, actions, currentProfessional: pro, backendEnabled } = useApp();
  const views = pro ? proReferrals(state.referrals, pro, state.members, backendEnabled) : [];
  const { feePercent, proBonoPerYear } = settingsFrom(state.siteSettings);
  const used = pro ? proBonoUsedFor(pro.id, views.map((v) => ({ ...v, matchedProfessionalId: v.matchedToMe ? pro.id : null }))) : 0;
  useEffect(() => {
    if (!backendEnabled || !pro) return undefined;
    actions.refreshProfessionalReferrals().catch(console.error);
    const t = setInterval(() => actions.refreshProfessionalReferrals().catch(console.error), 60000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendEnabled, pro?.id]);
  return { pro, views, feePercent, proBonoPerYear, used };
}

export function ProBonoMeter({ used, perYear }) {
  const pct = Math.min(100, (used / perYear) * 100);
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-charcoal">Pro bono this year</span>
        <span className="font-display font-semibold text-green-dark">{used} of {perYear}</span>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#eef3f0]">
        <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-muted">
        {used >= perYear ? "You've met this year's pro bono commitment. Thank you." : `${perYear - used} free ${perYear - used === 1 ? "case" : "cases"} left to give this year.`}
      </p>
    </div>
  );
}

export default function ProRequests() {
  const { actions } = useApp();
  const { pro, views, feePercent, proBonoPerYear, used } = useProData();
  const [offering, setOffering] = useState(null);
  const [rate, setRate] = useState("");
  const [hours, setHours] = useState("1");
  const [proBono, setProBono] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("new");

  if (!pro) return null;
  const verified = pro.verificationStatus === "verified";
  const requests = views.filter((v) => !v.matchedToMe);
  const fresh = requests.filter((v) => !v.myOffer && v.status !== "Closed");
  const waiting = requests.filter((v) => v.myOffer && v.myOffer.status === "pending" && v.status !== "Closed");
  const closed = requests.filter((v) => v.status === "Closed");
  const clients = views.filter((v) => v.matchedToMe);
  const list = { new: fresh, waiting, closed }[tab];
  const canProBono = used < proBonoPerYear;
  const price = Math.round(Number(rate) * Number(hours) * 100) / 100 || 0;
  const split = !proBono && price > 0 ? feeSplit(price, feePercent) : null;

  function openOffer(v) {
    setOffering(v);
    setRate(String(v.myOffer && !v.myOffer.proBono ? v.myOffer.rate || v.myOffer.price : pro.platformFee || ""));
    setHours(String(v.myOffer?.hours || 1));
    setProBono(v.myOffer ? !!v.myOffer.proBono : v.hardship && canProBono);
    setNote(v.myOffer?.note || "");
    setError("");
  }

  async function sendOffer(e) {
    e.preventDefault();
    if (!proBono && !(Number(hours) > 0)) {
      setError("Enter how many hours you expect it to take.");
      return;
    }
    setBusy(true);
    const res = await actions.offerReferral(offering.id, pro.id, { price, proBono, note, rate: Number(rate), hours: Number(hours) });
    setBusy(false);
    if (res.error) setError(res.error);
    else setOffering(null);
  }

  async function decline(v) {
    const res = await actions.declineReferral(v.id, pro.id);
    if (res?.error) alert(res.error);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader
        icon="briefcase"
        eyebrow="Professional"
        title={`Welcome, ${pro.fullName.replace(/^(Dr\.?|Barrister|Solicitor)\s+/i, "").split(" ")[0]}`}
        sub={`Confidential requests for ${categoryNoun(pro.category, 2)} in ${pro.city}. Members' names stay hidden until they choose you.`}
      />

      {!verified && (
        <div className="mt-4 rounded-2xl bg-gold/15 px-4 py-3 text-sm text-charcoal ring-1 ring-gold/30">
          <strong>Your profile is waiting for verification.</strong> The High Commission is checking your registration with {pro.regulator || "your regulator"}. You'll start receiving requests once you're verified.
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["New requests", fresh.length, "inbox"],
          ["Waiting for the member", waiting.length, "clock"],
          ["Clients", clients.length, "users"],
        ].map(([label, n]) => (
          <div key={label} className="rounded-[1.4rem] bg-white p-5 ring-1 ring-green-dark/[0.04]">
            <p className="text-xs font-medium text-muted">{label}</p>
            <p className="mt-1 font-display text-3xl font-semibold tracking-tight text-green-dark">{n}</p>
          </div>
        ))}
        <div className="rounded-[1.4rem] bg-white p-5 ring-1 ring-green-dark/[0.04]">
          <ProBonoMeter used={used} perYear={proBonoPerYear} />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {[["new", `New (${fresh.length})`], ["waiting", `Offered (${waiting.length})`], ["closed", `Closed (${closed.length})`]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-2 text-xs font-semibold transition ${tab === k ? "bg-green-dark text-white" : "bg-white text-charcoal ring-1 ring-green-dark/[0.06] hover:bg-green-50"}`}>
            {l}
          </button>
        ))}
        <button onClick={() => actions.refreshProfessionalReferrals()} className="ml-auto flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-green ring-1 ring-green-dark/[0.06] hover:bg-green-50">
          <Icon name="search" size={12} /> Check for new requests
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {list.length === 0 ? (
          <EmptyState
            title={tab === "new" ? "No new requests right now" : tab === "waiting" ? "No offers waiting" : "Nothing closed yet"}
            body={tab === "new" ? `When a member asks for a ${categoryNoun(pro.category, 1)} in ${pro.city}, it appears here.` : undefined}
          />
        ) : (
          list.map((v) => (
            <Card key={v.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[15px] font-semibold text-charcoal">Member in {v.city || v.country}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${v.urgency === "urgent" ? "bg-red-50 text-red-700" : "bg-cream text-charcoal/80"}`}>{urgencyLabel(v.urgency)}</span>
                    {v.hardship && <span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-[11px] font-semibold text-gold-dark">Asking for pro bono help</span>}
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{categoryLabel(v)} · received {new Date(v.submittedAt).toLocaleDateString("en-GB")}</p>
                </div>
                <StatusPill status={v.status === "Closed" ? "Closed" : v.myOffer ? "Offered" : "New"} />
              </div>
              <p className="mt-3 rounded-xl bg-cream px-3.5 py-2.5 text-sm text-charcoal">&ldquo;{v.description}&rdquo;</p>
              {v.myOffer && (
                <p className="mt-3 text-sm text-charcoal">
                  {v.status === "Closed"
                    ? v.myOffer.status === "not chosen"
                      ? "The member chose another professional."
                      : "This request was closed."
                    : <>You offered {v.myOffer.proBono ? <strong>pro bono (free)</strong> : <strong>£{Number(v.myOffer.price).toFixed(2)}{v.myOffer.hours ? ` (£${Number(v.myOffer.rate).toFixed(2)}/hr × ${v.myOffer.hours} hrs)` : ""}</strong>}. Waiting for the member to choose.</>}
                </p>
              )}
              {v.status !== "Closed" && verified && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={() => openOffer(v)} className="btn-primary !w-auto !py-2.5">{v.myOffer ? "Change offer" : "Offer to help"}</button>
                  <button onClick={() => decline(v)} className="btn-secondary !w-auto !py-2.5">{v.myOffer ? "Withdraw offer" : "Can't help"}</button>
                </div>
              )}
            </Card>
          ))
        )}
      </div>

      <Modal open={!!offering} onClose={() => setOffering(null)} title="Offer to help">
        {offering && (
          <form onSubmit={sendOffer} className="space-y-4">
            {offering.hardship && (
              <p className="rounded-xl bg-gold/15 px-3 py-2 text-sm text-charcoal">
                This member has asked for pro bono help. {canProBono ? `You have ${proBonoPerYear - used} pro bono ${proBonoPerYear - used === 1 ? "place" : "places"} left this year.` : "You've used your pro bono places this year, but you can still offer your Diaspora Connect price."}
              </p>
            )}
            <label className={`flex items-start gap-3 rounded-2xl px-3.5 py-3 text-sm ring-1 ${canProBono ? "cursor-pointer bg-[#f5f8f6] ring-green-dark/[0.05]" : "bg-slate-50 text-muted ring-slate-200"}`}>
              <input type="checkbox" disabled={!canProBono} checked={proBono} onChange={(e) => setProBono(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0a4d36]" />
              <span>
                <span className="font-medium">Help pro bono (free)</span>
                <span className="block text-xs text-muted">{canProBono ? `Counts towards your ${proBonoPerYear} pro bono cases this year.` : "No pro bono places left this year."}</span>
              </span>
            </label>
            {!proBono && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Hourly rate (£)" hint={pro.standardFee ? `Your usual rate is £${pro.standardFee} an hour.` : undefined}>
                  <Input type="number" min="1" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} />
                </Field>
                <Field label="Estimated hours" hint="How long you expect this to take.">
                  <Input type="number" min="0.5" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} />
                </Field>
              </div>
            )}
            {split && (
              <p className="text-xs text-muted">
                £{Number(rate).toFixed(2)} an hour × {hours} {Number(hours) === 1 ? "hour" : "hours"}: the member pays <strong className="text-charcoal">£{price.toFixed(2)}</strong> upfront. You receive <strong className="text-charcoal">£{split.payout.toFixed(2)}</strong> after the {feePercent}% service fee.
              </p>
            )}
            <Field label="Message to the member (optional)">
              <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. I can see you this week for a 1-hour consultation." />
            </Field>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? "Sending…" : "Send offer"}</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
