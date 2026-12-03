import { useState } from "react";
import { useApp } from "../../context/AppContext";
import PageHeader from "../../components/PageHeader";
import Card from "../../components/Card";
import { DocumentList } from "../../components/DocumentUploader";
import { StaffIssued } from "../../components/IssuedDocuments";
import { fieldLabel } from "../../data/formSchemas";
import { expectedBy } from "../../data/payments";
import StatusPill from "../../components/StatusPill";
import Modal from "../../components/Modal";
import EmptyState from "../../components/EmptyState";
import { Field, Select, Textarea } from "../../components/FormField";

const STATUSES = ["Submitted", "Under Review", "Processing", "Completed", "Withdrawn"];

export default function AdminConsular() {
  const { state, actions } = useApp();
  const [activeCase, setActiveCase] = useState(null);
  const [status, setStatus] = useState(STATUSES[0]);
  const [note, setNote] = useState("");

  function memberFor(id) {
    return state.members.find((m) => m.id === id);
  }

  function openUpdate(c) {
    setActiveCase(c);
    setStatus(c.status === "Withdrawn" ? "Submitted" : c.status);
    setNote("");
  }

  function handleUpdate(e) {
    e.preventDefault();
    actions.updateCaseStatus(activeCase.id, status, note);
    setActiveCase(null);
  }

  const cases = [...state.consularCases].sort(
    (a, b) => new Date(b.submittedAt) - new Date(a.submittedAt)
  );

  return (
    <div>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
        <PageHeader icon="passport" eyebrow="Commission desk" title="Consular case management" sub="Review and progress passport, visa, and travel document cases." />

        <div className="mt-6 space-y-3">
          {cases.length === 0 ? (
            <EmptyState title="No consular cases submitted" />
          ) : (
            cases.map((c) => {
              const member = memberFor(c.memberId);
              return (
                <Card key={c.id} className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-medium text-charcoal">
                      <span>{c.type} — <span className="font-mono">{c.caseRef}</span></span>
                      {c.speed?.key === "express" && (
                        <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-dark">Express</span>
                      )}
                    </div>
                    <div className="text-xs text-muted">
                      {member?.fullName || "Unknown member"} · Submitted{" "}
                      {new Date(c.submittedAt).toLocaleDateString("en-GB")}
                    </div>
                    {c.speed && !["Completed", "Withdrawn", "Rejected"].includes(c.status) && (
                      <div className="mt-1 text-xs font-medium text-charcoal">
                        {c.speed.label} ({c.speed.time}) · due {expectedBy(c)}
                      </div>
                    )}
                    {c.delivery && (
                      <div className="mt-1 text-xs font-medium text-charcoal">
                        {c.delivery.method === "post" ? `Deliver to: ${c.delivery.address}` : "Member will collect from the High Commission"}
                      </div>
                    )}
                    {c.declaration && (
                      <div className="mt-0.5 text-[11px] text-muted">
                        Declaration and consent signed {new Date(c.declaration.at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </div>
                    )}
                    {c.details && Object.keys(c.details).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-charcoal/80">
                        {Object.entries(c.details)
                          .filter(([, v]) => v !== "" && v !== false)
                          .slice(0, 6)
                          .map(([k, v]) => (
                            <span key={k}>
                              <span className="text-muted">{fieldLabel(c.type, k) || k}:</span>{" "}
                              <span className="font-medium">{typeof v === "boolean" ? "Yes" : String(v)}</span>
                            </span>
                          ))}
                      </div>
                    )}
                    <DocumentList documents={c.documents} canAdd={false} />
                    <StaffIssued kase={c} />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {c.payment && (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-charcoal">£{c.payment.amount.toFixed(2)}</span>
                        <StatusPill status={c.payment.status} />
                        {c.payment.status === "Awaiting confirmation" && (
                          <button
                            onClick={() => actions.confirmPayment(c.id)}
                            className="rounded-lg border border-green px-2.5 py-1 text-xs font-semibold text-green hover:bg-green-50"
                          >
                            Confirm payment
                          </button>
                        )}
                      </div>
                    )}
                    <StatusPill status={c.status} />
                    <button
                      onClick={() => openUpdate(c)}
                      className="rounded-full bg-blue px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-dark"
                    >
                      Update
                    </button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>

      <Modal open={!!activeCase} onClose={() => setActiveCase(null)} title={`Update ${activeCase?.caseRef || ""}`}>
        <form onSubmit={handleUpdate} className="space-y-4">
          <Field label="New status">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Note for member" hint="Appears on their timeline.">
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <button
            type="submit"
            className="w-full rounded-lg bg-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-dark"
          >
            Update case
          </button>
        </form>
      </Modal>
    </div>
  );
}
