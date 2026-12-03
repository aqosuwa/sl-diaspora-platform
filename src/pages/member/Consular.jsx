import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import { CASE_TYPES, CONSULAR_FORM_SCHEMAS, REQUIRED_DOCUMENTS, serviceIcon, fieldLabel } from "../../data/formSchemas";
import DocumentUploader, { DocumentList } from "../../components/DocumentUploader";
import { MemberIssued, SoftCopyConsent } from "../../components/IssuedDocuments";
import { PHYSICAL_TYPES, SOFT_COPY_CONSENT, APPLICATION_DECLARATIONS, formatSize } from "../../lib/files";
import { listDrafts, saveDraft, removeDraft, hasContent } from "../../lib/drafts";
import Card from "../../components/Card";
import StatusPill from "../../components/StatusPill";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import Icon from "../../components/Icon";
import { Field, Input, Select, Textarea } from "../../components/FormField";
import PaymentPanel from "../../components/PaymentPanel";
import { FEES, EXPRESS_FEES, gbp, SERVICE_SPEEDS, speedOf, expectedBy, feeFor } from "../../data/payments";
import PageHeader from "../../components/PageHeader";

function emptyDetailsFor(type) {
  const schema = CONSULAR_FORM_SCHEMAS[type] || [];
  const out = {};
  schema.forEach((f) => {
    out[f.key] = f.type === "checkbox" ? false : "";
  });
  return out;
}

function DynamicField({ field, value, onChange }) {
  if (field.type === "select") {
    return (
      <Field label={field.label} hint={field.hint}>
        <Select value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="" disabled>
            Select…
          </option>
          {field.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </Select>
      </Field>
    );
  }
  if (field.type === "textarea") {
    return (
      <Field label={field.label} hint={field.hint}>
        <Textarea rows={3} value={value} onChange={(e) => onChange(e.target.value)} />
      </Field>
    );
  }
  if (field.type === "checkbox") {
    return (
      <label className="flex items-start gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={!!value}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-black/20 text-green focus:ring-green"
        />
        {field.checkboxLabel || field.label}
      </label>
    );
  }
  return (
    <Field label={field.label} hint={field.hint}>
      <Input
        type={field.type === "date" ? "date" : "text"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

const FIELD_LABELS = {
  fullName: "Full name",
  dob: "Date of birth",
  placeOfBirth: "Place of birth",
  gender: "Gender",
  fatherName: "Father's name",
  motherName: "Mother's name",
  currentAddress: "Current address",
  contactPhone: "Contact phone",
  oldPassportNumber: "Current passport no.",
  oldPassportExpiry: "Current expiry",
  reasonForRenewal: "Reason",
  passportNumber: "Passport no.",
  visaType: "Visa type",
  travelPurpose: "Purpose of travel",
  intendedArrivalDate: "Arrival date",
  intendedDepartureDate: "Departure date",
  destinationAddress: "Address in Sierra Leone",
  destination: "Destination",
  intendedTravelDate: "Travel date",
  reasonForEmergency: "Reason",
  photoUploaded: "Photo ready",
};

export default function Consular() {
  const { state, actions, currentMember } = useApp();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState(CASE_TYPES[0]);
  const [softCopy, setSoftCopy] = useState(false);
  const [delivery, setDelivery] = useState({ method: "collect", address: "" });
  const [speedKey, setSpeedKey] = useState("standard");
  const [agreed, setAgreed] = useState([]); // declarations ticked on the review step
  const [declaredAt, setDeclaredAt] = useState(null);
  const [draftId, setDraftId] = useState(null);
  const [drafts, setDrafts] = useState(() => listDrafts(currentMember.id));
  const [filesDropped, setFilesDropped] = useState(false);
  const [cancelling, setCancelling] = useState(null); // submitted case to cancel
  const [discarding, setDiscarding] = useState(null); // draft to cancel
  const [changingDelivery, setChangingDelivery] = useState(null); // case whose delivery is being changed
  const [details, setDetails] = useState(emptyDetailsFor(CASE_TYPES[0]));
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState("details"); // details | payment | done
  const [doneCase, setDoneCase] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [docs, setDocs] = useState({});
  const [extras, setExtras] = useState([]);

  const schema = CONSULAR_FORM_SCHEMAS[type] || [];
  const speed = speedOf(speedKey);
  const total = feeFor(type, speedKey);

  const myCases = useMemo(
    () =>
      state.consularCases
        .filter((c) => c.memberId === currentMember.id)
        .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt)),
    [state.consularCases, currentMember.id]
  );

  function changeType(newType) {
    setType(newType);
    setDetails(emptyDetailsFor(newType));
    setDocs({});
    setExtras([]);
    setError("");
  }

  function updateField(key, value) {
    setDetails((d) => ({ ...d, [key]: value }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const missing = schema.find((f) => f.required && !String(details[f.key] ?? "").trim());
    if (missing) {
      setError(`Please complete "${missing.label}" before submitting.`);
      return;
    }
    const otherBlank = schema.find((f) => details[f.key] === "Other" && f.options?.includes("Other") && !String(details[`${f.key}Other`] ?? "").trim());
    if (otherBlank) {
      setError(`You chose "Other" for "${otherBlank.label}". Please say what it is.`);
      return;
    }
    const reqDocs = REQUIRED_DOCUMENTS[type] || [];
    const missingDoc = reqDocs.find((d) => d.required && !docs[d.key]);
    if (missingDoc) {
      setError(`Please upload "${missingDoc.label}" before continuing.`);
      return;
    }
    if (delivery.method === "post" && !delivery.address.trim()) {
      setError("Enter the UK address to deliver to, or choose to collect it.");
      return;
    }
    setError("");
    setAgreed([]);
    setStep("review");
  }

  function handlePaid(payment) {
    const reqDocs = REQUIRED_DOCUMENTS[type] || [];
    const documents = [
      ...reqDocs.filter((d) => docs[d.key]).map((d) => ({ ...docs[d.key], label: d.label })),
      ...extras.map(({ id, ...d }) => ({ ...d, label: "Additional document" })),
    ];
    const softCopyConsent = PHYSICAL_TYPES.includes(type) && softCopy ? { at: new Date().toISOString(), text: SOFT_COPY_CONSENT } : null;
    const created = actions.submitConsularCase(currentMember.id, {
      type,
      notes,
      details,
      payment,
      documents,
      softCopyConsent,
      delivery: delivery.method === "post" ? { method: "post", address: delivery.address.trim() } : { method: "collect" },
      declaration: { at: declaredAt || new Date().toISOString(), statements: APPLICATION_DECLARATIONS },
      speed: { key: speed.key, label: speed.label, time: speed.time },
    });
    if (draftId) removeDraft(currentMember.id, draftId);
    setDraftId(null);
    setDoneCase(created);
    setStep("done");
  }

  function continueDraft(d) {
    setType(d.type);
    setDetails({ ...emptyDetailsFor(d.type), ...(d.details || {}) });
    setDocs(d.docs || {});
    setExtras(d.extras || []);
    setNotes(d.notes || "");
    setSoftCopy(!!d.softCopy);
    setDelivery(d.delivery || { method: "collect", address: "" });
    setSpeedKey(d.speedKey || "standard");
    setFilesDropped(!!d.filesDropped);
    setDraftId(d.id);
    setError("");
    setStep("details");
    setDoneCase(null);
    setOpen(true);
  }

  // Keep unfinished applications so the member can continue later.
  useEffect(() => {
    const sync = () => setDrafts(listDrafts(currentMember.id));
    window.addEventListener("dc-drafts", sync);
    return () => window.removeEventListener("dc-drafts", sync);
  }, [currentMember.id]);
  useEffect(() => {
    if (!open || step === "done" || !hasContent({ details, docs, extras, notes })) return undefined;
    const t = setTimeout(() => {
      const id = saveDraft(currentMember.id, { id: draftId, type, details, docs, extras, notes, softCopy, delivery, speedKey });
      if (!draftId) setDraftId(id);
    }, 500);
    return () => clearTimeout(t);
  }, [open, step, type, details, docs, extras, notes, softCopy, delivery, speedKey, draftId, currentMember.id]);

  function openNew(t) {
    changeType(t || CASE_TYPES[0]);
    setSoftCopy(false);
    setDelivery({ method: "collect", address: "" });
    setSpeedKey("standard");
    setDraftId(null);
    setFilesDropped(false);
    setNotes("");
    setStep("details");
    setDoneCase(null);
    setOpen(true);
  }

  // Links like /consular?apply=Passport%20Renewal open that application straight away.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const t = params.get("apply");
    if (t && CASE_TYPES.includes(t)) {
      openNew(t);
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  function closeModal() {
    if (step !== "done" && hasContent({ details, docs, extras, notes })) {
      saveDraft(currentMember.id, { id: draftId, type, details, docs, extras, notes, softCopy, delivery, speedKey });
    }
    setOpen(false);
    setDraftId(null);
    if (step === "done") {
      setNotes("");
      changeType(CASE_TYPES[0]);
    }
    setStep("details");
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader photo="building"
        icon="passport"
        eyebrow="Applications"
        title="Consular services"
        sub="Passports, National ID cards, visas and emergency travel, plus police clearance, birth certificates, medical reports and driving licences. Pay online and track every step."
        action={{ label: "New application", onClick: () => openNew() }}
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {CASE_TYPES.map((t) => (
          <button
            key={t}
            onClick={() => openNew(t)}
            className="group flex items-center gap-3 rounded-[1.2rem] bg-white px-4 py-3.5 text-left ring-1 ring-green-dark/[0.04] transition hover:-translate-y-0.5 hover:shadow-lift"
          >
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-green-50 text-green">
              <Icon name={serviceIcon(t)} size={18} />
            </span>
            <span className="flex-1 text-sm font-medium text-ink">{t}</span>
            <span className="flex flex-col items-end gap-1">
              <span className="rounded-full bg-gold/90 px-2.5 py-1 text-xs font-semibold text-green-dark">{gbp(FEES[t])}</span>
              <span className="text-[10.5px] font-medium text-muted">Express {gbp(EXPRESS_FEES[t])}</span>
            </span>
          </button>
        ))}
      </div>

      {drafts.length > 0 && (
        <div className="mt-8">
          <h2 className="text-[15px] font-semibold text-charcoal">Not submitted yet</h2>
          <p className="text-xs text-muted">Saved on this device. Continue where you left off, or cancel the application.</p>
          <div className="mt-3 space-y-3">
            {drafts.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center gap-3 rounded-[1.2rem] bg-white px-4 py-3.5 ring-1 ring-gold/30">
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold-dark">
                  <Icon name={serviceIcon(d.type)} size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-charcoal">{d.type}</p>
                  <p className="text-xs text-muted">
                    Saved {new Date(d.savedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    {d.filesDropped ? " · you'll need to attach your documents again" : ""}
                  </p>
                </div>
                <button onClick={() => continueDraft(d)} className="rounded-full bg-green-dark px-4 py-2 text-xs font-semibold text-white transition hover:bg-green">
                  Continue application
                </button>
                <button onClick={() => setDiscarding(d)} className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-red-700 ring-1 ring-red-200 transition hover:bg-red-50">
                  Cancel application
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 space-y-4">
        {myCases.length === 0 ? (
          <EmptyState
            title="No applications yet"
            body="Choose an application type above to get started."
          />
        ) : (
          myCases.map((c) => (
            <Card key={c.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-ink">{c.type}</h3>
                  <p className="text-xs text-mute">
                    Reference <span className="font-mono">{c.caseRef}</span> · Submitted{" "}
                    {new Date(c.submittedAt).toLocaleDateString("en-GB")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status={c.status} />
                  {c.status !== "Withdrawn" && c.status !== "Completed" && (
                    <button onClick={() => setCancelling(c)} className="text-xs font-medium text-red-600 hover:underline">
                      Cancel application
                    </button>
                  )}
                </div>
              </div>

              <MemberIssued kase={c} />
              {c.speed && !["Withdrawn", "Completed", "Rejected"].includes(c.status) && !c.issued && (
                <p className="mt-3 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${c.speed.key === "express" ? "bg-gold text-green-dark" : "bg-green-50 text-green"}`}>{c.speed.label}</span>
                  Expected {expectedBy(c)}
                </p>
              )}
              {c.delivery && (
                <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                  <Icon name={c.delivery.method === "post" ? "home" : "passport"} size={13} className="text-green" />
                  {c.delivery.method === "post" ? `Delivery to ${c.delivery.address}` : "Collect from the High Commission"}
                  {!c.issued && !["Withdrawn", "Completed", "Rejected"].includes(c.status) && (
                    <button type="button" onClick={() => setChangingDelivery({ caseId: c.id, method: c.delivery.method, address: c.delivery.address || "" })} className="font-semibold text-green hover:underline">
                      Change
                    </button>
                  )}
                </p>
              )}
              <SoftCopyConsent kase={c} />

              {c.details && Object.keys(c.details).length > 0 && (
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg bg-sand/60 p-3 text-xs sm:grid-cols-3">
                  {Object.entries(c.details)
                    .filter(([, v]) => v !== "" && v !== false)
                    .map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-mute">{fieldLabel(c.type, k) || FIELD_LABELS[k] || k}</dt>
                        <dd className="font-medium text-ink">
                          {typeof v === "boolean" ? "Yes" : String(v)}
                        </dd>
                      </div>
                    ))}
                </dl>
              )}
              <DocumentList
                documents={c.documents}
                canAdd={!["Withdrawn", "Completed", "Rejected"].includes(c.status)}
                onAdd={(d) => actions.addCaseDocument(c.id, d)}
              />
              {c.notes && <p className="mt-2 text-sm text-mute">"{c.notes}"</p>}

              {c.payment && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/10 px-3 py-2 text-sm">
                  <div>
                    <span className="font-semibold text-ink">{gbp(c.payment.amount)}</span>
                    <span className="text-mute"> · {c.payment.detail || c.payment.methodName}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusPill status={c.payment.status} />
                    <button
                      onClick={() => setReceipt(c)}
                      className="text-xs font-medium text-blue hover:underline"
                    >
                      View receipt
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-4 border-t border-black/5 pt-3">
                <ol className="space-y-2">
                  {c.timeline.map((t, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm">
                      <span className="mt-1 h-2 w-2 flex-shrink-0 rounded-full bg-green" />
                      <div>
                        <div className="font-medium text-ink">{t.status}</div>
                        <div className="text-xs text-mute">
                          {new Date(t.at).toLocaleDateString("en-GB")} — {t.note}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </Card>
          ))
        )}
      </div>

      <Modal
        open={open}
        onClose={closeModal}
        title={step === "done" ? "Application submitted" : step === "payment" ? "Pay application fee" : step === "review" ? "Check your application" : type}
        wide
      >
        {step !== "done" && (
          <ol className="mb-4 flex items-center gap-2 text-xs font-semibold">
            <li className={step === "details" ? "text-green" : "text-mute"}>1 Details</li>
            <li className="text-mute">›</li>
            <li className={step === "review" ? "text-green" : "text-mute"}>2 Review</li>
            <li className="text-mute">›</li>
            <li className={step === "payment" ? "text-green" : "text-mute"}>3 Payment</li>
          </ol>
        )}

        {step === "details" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Application type">
              <Select value={type} onChange={(e) => changeType(e.target.value)}>
                {CASE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t} — from {gbp(FEES[t])}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              {schema.map((f) => (
                <div key={f.key} className={f.type === "textarea" || f.type === "checkbox" ? "sm:col-span-2" : ""}>
                  <DynamicField field={f} value={details[f.key]} onChange={(v) => updateField(f.key, v)} />
                  {f.type === "select" && f.options.includes("Other") && details[f.key] === "Other" && (
                    <div className="mt-3">
                      <Field label="Please specify">
                        <Input value={details[`${f.key}Other`] || ""} onChange={(e) => updateField(`${f.key}Other`, e.target.value)} />
                      </Field>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <DocumentUploader required={REQUIRED_DOCUMENTS[type] || []} docs={docs} setDocs={setDocs} extras={extras} setExtras={setExtras} />

            <Field label="Anything else caseworkers should know? (optional)">
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>

            {PHYSICAL_TYPES.includes(type) && (
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[#f5f8f6] px-3.5 py-3 text-sm text-charcoal ring-1 ring-green-dark/[0.05]">
                <input type="checkbox" checked={softCopy} onChange={(e) => setSoftCopy(e.target.checked)} className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#0a4d36]" />
                <span>
                  <span className="font-medium">Also send me a soft copy when it's ready (optional)</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">{SOFT_COPY_CONSENT}</span>
                </span>
              </label>
            )}

            <div>
              <span className="mb-1.5 block text-[13px] font-medium text-charcoal">How quickly do you need it?</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {SERVICE_SPEEDS.map((s) => (
                  <label
                    key={s.key}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl px-3.5 py-3 text-sm ring-1 transition ${speedKey === s.key ? "bg-green-50 ring-green/40" : "bg-white ring-green-dark/10 hover:bg-cream"}`}
                  >
                    <input type="radio" name="speed" checked={speedKey === s.key} onChange={() => setSpeedKey(s.key)} className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#0a4d36]" />
                    <span className="flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-medium text-charcoal">{s.label}</span>
                        <span className="text-sm font-semibold text-green-dark">{gbp(feeFor(type, s.key))}</span>
                      </span>
                      <span className="block text-xs text-muted">Ready in {s.time}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-[13px] font-medium text-charcoal">How would you like to receive it?</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  ["collect", "Collect it", "From the High Commission in London. Bring photo ID."],
                  ["post", "Deliver it", "Sent to a UK address by tracked post."],
                ].map(([m, title, sub]) => (
                  <label
                    key={m}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl px-3.5 py-3 text-sm ring-1 transition ${delivery.method === m ? "bg-green-50 ring-green/40" : "bg-white ring-green-dark/10 hover:bg-cream"}`}
                  >
                    <input
                      type="radio"
                      name="delivery"
                      checked={delivery.method === m}
                      onChange={() => setDelivery((d) => ({ method: m, address: d.address || details.currentAddress || "" }))}
                      className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#0a4d36]"
                    />
                    <span>
                      <span className="block font-medium text-charcoal">{title}</span>
                      <span className="block text-xs text-muted">{sub}</span>
                    </span>
                  </label>
                ))}
              </div>
              {delivery.method === "post" && (
                <div className="mt-3">
                  <Field label="Delivery address in the UK">
                    <Textarea rows={3} value={delivery.address} onChange={(e) => setDelivery((d) => ({ ...d, address: e.target.value }))} />
                  </Field>
                </div>
              )}
            </div>

            {filesDropped && (
              <p className="rounded-xl bg-[#fbf3dc] px-3 py-2 text-sm text-charcoal">
                Your answers were saved, but your documents were too large to keep on this device. Please attach them again.
              </p>
            )}

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button type="submit" className="btn-primary w-full">
              Review application
            </button>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <button type="button" onClick={closeModal} className="font-semibold text-green hover:underline">
                Save and continue later
              </button>
              {draftId && (
                <button
                  type="button"
                  onClick={() => setDiscarding({ id: draftId, type, fromModal: true })}
                  className="font-semibold text-red-700 hover:underline"
                >
                  Cancel application
                </button>
              )}
            </div>
          </form>
        )}

        {step === "review" && (
          <div className="space-y-4">
            <p className="rounded-xl bg-[#fbf3dc] px-3 py-2 text-sm text-charcoal">
              Please check everything carefully. If something is wrong, choose <strong>Edit details</strong> to correct it before you pay.
            </p>
            <div className="rounded-2xl ring-1 ring-green-dark/10">
              <div className="flex items-center justify-between border-b border-green-dark/10 px-4 py-3">
                <p className="text-sm font-semibold text-charcoal">{type}</p>
                <span className="text-sm font-semibold text-green-dark">{gbp(total)}</span>
              </div>
              <dl className="divide-y divide-green-dark/[0.06] text-sm">
                {schema
                  .filter((f) => details[f.key] !== "" && details[f.key] != null)
                  .map((f) => (
                    <div key={f.key} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
                      <dt className="text-muted">{f.label}</dt>
                      <dd className="whitespace-pre-wrap break-words font-medium text-charcoal">
                        {f.type === "checkbox" ? (details[f.key] ? "Yes" : "No") : f.type === "date" && details[f.key] ? new Date(details[f.key]).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : details[f.key] === "Other" && details[`${f.key}Other`] ? `Other: ${details[`${f.key}Other`]}` : String(details[f.key])}
                      </dd>
                    </div>
                  ))}
                <div className="grid gap-1 px-4 py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
                  <dt className="text-muted">Service</dt>
                  <dd className="font-medium text-charcoal">
                    {speed.label} · ready in {speed.time}

                  </dd>
                </div>
                <div className="grid gap-1 px-4 py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
                  <dt className="text-muted">How you'll receive it</dt>
                  <dd className="whitespace-pre-wrap font-medium text-charcoal">
                    {delivery.method === "post" ? `Delivered to:\n${delivery.address}` : "Collect from the High Commission"}
                  </dd>
                </div>
                {PHYSICAL_TYPES.includes(type) && (
                  <div className="grid gap-1 px-4 py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
                    <dt className="text-muted">Soft copy</dt>
                    <dd className="font-medium text-charcoal">{softCopy ? "Yes, with your consent" : "No"}</dd>
                  </div>
                )}
                <div className="grid gap-1 px-4 py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
                  <dt className="text-muted">Documents</dt>
                  <dd className="font-medium text-charcoal">
                    {[...(REQUIRED_DOCUMENTS[type] || []).filter((d) => docs[d.key]).map((d) => `${d.label}: ${docs[d.key].name} (${formatSize(docs[d.key].size)})`), ...extras.map((d) => `Additional: ${d.name}`)].map((line) => (
                      <span key={line} className="block">{line}</span>
                    ))}
                    {!Object.keys(docs).length && !extras.length && <span className="text-muted">None attached</span>}
                  </dd>
                </div>
                {notes.trim() && (
                  <div className="grid gap-1 px-4 py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
                    <dt className="text-muted">Notes</dt>
                    <dd className="whitespace-pre-wrap font-medium text-charcoal">{notes}</dd>
                  </div>
                )}
              </dl>
            </div>
            <div className="rounded-2xl bg-[#f5f8f6] p-4 ring-1 ring-green-dark/[0.06]">
              <p className="text-sm font-semibold text-charcoal">Declaration</p>
              <p className="mt-0.5 text-xs text-muted">Please read and tick each statement before you pay.</p>
              <div className="mt-3 space-y-3">
                {APPLICATION_DECLARATIONS.map((text, i) => (
                  <label key={i} className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-charcoal">
                    <input
                      type="checkbox"
                      checked={agreed.includes(i)}
                      onChange={(e) => setAgreed((a) => (e.target.checked ? [...a, i] : a.filter((x) => x !== i)))}
                      className="mt-1 h-4 w-4 flex-shrink-0 accent-[#0a4d36]"
                    />
                    <span>{text}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={() => setStep("details")} className="btn-secondary flex-1">
                Edit details
              </button>
              <button
                type="button"
                disabled={agreed.length < APPLICATION_DECLARATIONS.length}
                onClick={() => {
                  setDeclaredAt(new Date().toISOString());
                  setStep("payment");
                }}
                className="btn-primary flex-1 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Confirm and pay · {gbp(total)}
              </button>
            </div>
          </div>
        )}

        {step === "payment" && (
          <PaymentPanel amount={total} onPaid={handlePaid} onBack={() => setStep("review")} />
        )}

        {step === "done" && doneCase && (
          <div className="text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green">
              <Icon name="shieldCheck" size={24} />
            </span>
            <h3 className="mt-3 text-lg font-bold text-ink">
              {doneCase.payment?.status === "Paid" ? "Payment received" : "Transfer noted"}
            </h3>
            <p className="mt-1 text-sm text-mute">
              Your {doneCase.type.toLowerCase()} has been submitted.
              {doneCase.payment?.status !== "Paid" && " We'll confirm your bank transfer within 1–2 working days."}
            </p>
            <dl className="mx-auto mt-4 max-w-xs space-y-1 rounded-lg bg-sand/60 p-3 text-left text-sm">
              <div className="flex justify-between"><dt className="text-mute">Application ref</dt><dd className="font-mono font-medium">{doneCase.caseRef}</dd></div>
              <div className="flex justify-between"><dt className="text-mute">Receipt</dt><dd className="font-mono font-medium">{doneCase.payment?.receiptNo}</dd></div>
              <div className="flex justify-between"><dt className="text-mute">Amount</dt><dd className="font-medium">{gbp(doneCase.payment?.amount || 0)}</dd></div>
            </dl>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                onClick={() => {
                  setReceipt(doneCase);
                  closeModal();
                }}
                className="btn-secondary"
              >
                View receipt
              </button>
              <button onClick={closeModal} className="btn-primary">Done</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!discarding} onClose={() => setDiscarding(null)} title="Cancel this application?">
        {discarding && (
          <div className="space-y-4">
            <p className="text-sm text-charcoal">
              Your unfinished {discarding.type.toLowerCase()} application and anything you attached will be deleted. Nothing has been paid.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button onClick={() => setDiscarding(null)} className="btn-secondary flex-1">Keep it</button>
              <button
                onClick={() => {
                  removeDraft(currentMember.id, discarding.id);
                  if (discarding.fromModal) {
                    setOpen(false);
                    setDraftId(null);
                  }
                  setDiscarding(null);
                }}
                className="flex-1 rounded-full bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
              >
                Cancel application
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!cancelling} onClose={() => setCancelling(null)} title="Cancel this application?">
        {cancelling && (
          <div className="space-y-4">
            <p className="text-sm text-charcoal">
              Your {cancelling.type.toLowerCase()} application <span className="font-mono">{cancelling.caseRef}</span> will be cancelled and caseworkers will stop working on it.
            </p>
            {cancelling.payment?.status === "Paid" && (
              <p className="rounded-xl bg-cream px-3 py-2 text-sm text-charcoal">
                The {gbp(cancelling.payment.amount)} fee you paid is non-refundable, as agreed when you applied.
              </p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button onClick={() => setCancelling(null)} className="btn-secondary flex-1">Keep application</button>
              <button
                onClick={() => {
                  actions.withdrawConsularCase(cancelling.id);
                  setCancelling(null);
                }}
                className="flex-1 rounded-full bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
              >
                Cancel application
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!changingDelivery} onClose={() => setChangingDelivery(null)} title="How you'll receive it">
        {changingDelivery && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (changingDelivery.method === "post" && !changingDelivery.address.trim()) return;
              actions.setCaseDelivery(
                changingDelivery.caseId,
                changingDelivery.method === "post" ? { method: "post", address: changingDelivery.address.trim() } : { method: "collect" }
              );
              setChangingDelivery(null);
            }}
            className="space-y-4"
          >
            <Field label="Choose">
              <Select value={changingDelivery.method} onChange={(e) => setChangingDelivery((c) => ({ ...c, method: e.target.value }))}>
                <option value="collect">Collect from the High Commission</option>
                <option value="post">Deliver to a UK address</option>
              </Select>
            </Field>
            {changingDelivery.method === "post" && (
              <Field label="Delivery address in the UK">
                <Textarea rows={3} value={changingDelivery.address} onChange={(e) => setChangingDelivery((c) => ({ ...c, address: e.target.value }))} />
              </Field>
            )}
            <button type="submit" className="btn-primary w-full">Save</button>
          </form>
        )}
      </Modal>

      <Modal open={!!receipt} onClose={() => setReceipt(null)} title="Payment receipt">
        {receipt && receipt.payment && (
          <div>
            <div id="receipt-print" className="rounded-lg border border-black/10 p-4 text-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-green">
                Sierra Leone High Commission, UK
              </p>
              <p className="mt-0.5 text-base font-bold text-ink">Receipt {receipt.payment.receiptNo}</p>
              <dl className="mt-3 space-y-1.5">
                <div className="flex justify-between gap-4"><dt className="text-mute">Service</dt><dd className="text-right font-medium">{receipt.type}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-mute">Application ref</dt><dd className="font-mono font-medium">{receipt.caseRef}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-mute">Paid by</dt><dd className="text-right font-medium">{currentMember.fullName}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-mute">Method</dt><dd className="text-right font-medium">{receipt.payment.detail || receipt.payment.methodName}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-mute">Date</dt><dd className="font-medium">{new Date(receipt.payment.paidAt).toLocaleString("en-GB")}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-mute">Status</dt><dd className="font-medium">{receipt.payment.status}</dd></div>
                <div className="flex justify-between gap-4 border-t border-black/10 pt-2 text-base"><dt className="font-bold">Total</dt><dd className="font-extrabold">{gbp(receipt.payment.amount)}</dd></div>
              </dl>
            </div>
            <div className="mt-4 flex gap-2">
              <button onClick={() => window.print()} className="btn-primary flex-1">Print receipt</button>
              <button onClick={() => setReceipt(null)} className="btn-secondary flex-1">Close</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
