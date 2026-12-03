import { useRef, useState } from "react";
import { useApp } from "../context/AppContext";
import Modal from "./Modal";
import Icon from "./Icon";
import { Field, Input, Select } from "./FormField";
import {
  ACCEPT,
  MAX_ISSUED_BYTES,
  PHYSICAL_TYPES,
  ISSUED_LABEL,
  SOFT_COPY_CONSENT,
  formatSize,
  prepareFile,
  saveIssuedDocument,
  deleteIssuedDocument,
  downloadDocument,
  openDocument,
} from "../lib/files";

const fmt = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");

function IssuedList({ docs, onRemove }) {
  return (
    <ul className="mt-2 space-y-2">
      {docs.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-white px-3 py-2.5 ring-1 ring-green-dark/[0.08]">
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-green-50 text-green">
            <Icon name="file" size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-charcoal">{d.label}</span>
            <span className="block text-[11px] text-muted">
              {d.name} · {formatSize(d.size || 0)} · added {fmt(d.uploadedAt)}
            </span>
          </span>
          <button type="button" onClick={() => openDocument(d)} className="text-xs font-semibold text-green hover:underline">
            View
          </button>
          <button
            type="button"
            onClick={() => downloadDocument(d)}
            className="inline-flex items-center gap-1.5 rounded-full bg-green-dark px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-green"
          >
            <Icon name="download" size={13} /> Download
          </button>
          {onRemove && (
            <button type="button" onClick={() => onRemove(d)} className="text-xs font-medium text-muted hover:text-red-700 hover:underline">
              Remove
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

// What the member sees on their application once something is ready.
export function MemberIssued({ kase }) {
  const docs = kase.issuedDocuments || [];
  const issued = kase.issued;
  if (!docs.length && !issued) return null;
  return (
    <div className="mt-3 rounded-2xl bg-green-50/70 p-3.5 ring-1 ring-green/15">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-green">
        <Icon name="check" size={12} strokeWidth={2.6} /> Ready
      </p>
      {issued && (
        <p className="mt-1.5 text-sm text-charcoal">
          {issued.collection === "post" ? (
            <>Your document has been posted{issued.tracking ? <> · tracking <strong>{issued.tracking}</strong></> : null}.</>
          ) : (
            <>Your document is ready to collect from the High Commission. Bring photo ID.</>
          )}
          {issued.expiry && <span className="block text-xs text-muted">Valid until {fmt(issued.expiry)} · we'll remind you before it expires.</span>}
        </p>
      )}
      {docs.length > 0 && <IssuedList docs={docs} />}
    </div>
  );
}

// On a passport / ID / travel certificate application: ask for a soft copy, or withdraw that.
export function SoftCopyConsent({ kase }) {
  const { actions } = useApp();
  const [open, setOpen] = useState(false);
  const [agree, setAgree] = useState(false);
  if (!PHYSICAL_TYPES.includes(kase.type) || kase.status === "Withdrawn") return null;
  const given = !!kase.softCopyConsent;
  return (
    <>
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
        <Icon name="file" size={13} className="text-green" />
        {given ? (
          <>
            You asked for a soft copy on {fmt(kase.softCopyConsent.at)}.
            <button type="button" onClick={() => setOpen(true)} className="font-semibold text-green hover:underline">
              Change
            </button>
          </>
        ) : (
          <>
            Need a soft copy too, for example while travelling?
            <button type="button" onClick={() => setOpen(true)} className="font-semibold text-green hover:underline">
              Ask for one
            </button>
          </>
        )}
      </p>
      <Modal open={open} onClose={() => setOpen(false)} title={given ? "Your soft copy" : "Ask for a soft copy"}>
        {given ? (
          <div className="space-y-4">
            <p className="text-sm text-charcoal">
              You gave consent on {fmt(kase.softCopyConsent.at)} for the High Commission to upload a digital copy of this document to your account.
            </p>
            <button
              type="button"
              onClick={() => {
                actions.setSoftCopyConsent(kase.id, null);
                setOpen(false);
              }}
              className="w-full rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50"
            >
              Withdraw consent and remove the copy
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!agree) return;
              actions.setSoftCopyConsent(kase.id, { at: new Date().toISOString(), text: SOFT_COPY_CONSENT });
              setOpen(false);
            }}
            className="space-y-4"
          >
            <label className="flex items-start gap-3 text-sm text-charcoal">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#0a4d36]" />
              <span className="leading-relaxed">{SOFT_COPY_CONSENT}</span>
            </label>
            <button type="submit" disabled={!agree} className="btn-primary w-full disabled:opacity-50">I consent</button>
          </form>
        )}
      </Modal>
    </>
  );
}

// Staff tools on a case: upload a finished certificate or letter, or record a passport / ID as issued.
export function StaffIssued({ kase }) {
  const { actions } = useApp();
  const physical = PHYSICAL_TYPES.includes(kase.type);
  const input = useRef(null);
  const [label, setLabel] = useState(ISSUED_LABEL[kase.type] || `${kase.type.includes("ID") ? "National ID card" : kase.type.includes("Passport") ? "Passport" : "Emergency travel certificate"} (soft copy)`);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [form, setForm] = useState({ expiry: "", collection: kase.delivery?.method === "post" ? "post" : "collect", tracking: "" });
  const docs = kase.issuedDocuments || [];

  async function upload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const prepared = await prepareFile(file, { maxBytes: MAX_ISSUED_BYTES });
      const saved = await saveIssuedDocument(kase, { ...prepared, label: label.trim() || "Document" });
      actions.addIssuedDocument(kase.id, saved);
    } catch (err) {
      setError(err.message || "The document couldn't be uploaded. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  function remove(d) {
    if (!window.confirm(`Remove "${d.label}"? The member will no longer be able to download it.`)) return;
    actions.removeIssuedDocument(kase.id, d.id);
    deleteIssuedDocument(d);
  }

  function record(e) {
    e.preventDefault();
    if (!physical) return;
    if (kase.type !== "Emergency Travel Certificate" && !form.expiry) return setError("Enter the new expiry date.");
    actions.recordIssued(kase.id, form);
    setRecording(false);
  }

  // Passports, IDs and travel certificates: a soft copy only with the member's consent.
  const canUpload = !physical || !!kase.softCopyConsent;
  const uploader = (
    <span className="flex flex-wrap items-center gap-2">
      <input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        aria-label="Document name"
        className="w-44 rounded-full bg-white px-3 py-1 text-xs outline-none ring-1 ring-green-dark/10 focus:ring-green/40"
      />
      <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={upload} />
      <button
        type="button"
        disabled={uploading}
        onClick={() => input.current?.click()}
        className="inline-flex items-center gap-1 rounded-full bg-green-dark px-3 py-1 font-semibold text-white hover:bg-green disabled:opacity-60"
      >
        <Icon name="paperclip" size={12} /> {uploading ? "Uploading…" : physical ? "Upload soft copy" : "Upload for member"}
      </button>
    </span>
  );

  return (
    <div className="mt-3 rounded-xl bg-[#f3f7f5] p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-charcoal">{physical ? "Issued document" : `Finished documents (${docs.length})`}</span>
        {physical ? (
          <button type="button" onClick={() => { setError(""); setRecording(true); }} className="font-semibold text-green hover:underline">
            {kase.issued ? "Update details" : "+ Record as issued"}
          </button>
        ) : (
          uploader
        )}
      </div>
      {physical ? (
        <>
          {kase.issued ? (
            <p className="mt-1.5 text-charcoal">
              {kase.issued.collection === "post" ? `Posted${kase.issued.tracking ? ` · ${kase.issued.tracking}` : ""}` : "Ready to collect"}
              {kase.issued.expiry && ` · valid until ${fmt(kase.issued.expiry)}`} · recorded {fmt(kase.issued.at)}
            </p>
          ) : (
            <p className="mt-1 text-muted">Record the new expiry date and how the member gets it.</p>
          )}
          <div className="mt-3 border-t border-green-dark/10 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-charcoal">Soft copy</span>
              {canUpload && uploader}
            </div>
            {kase.softCopyConsent ? (
              <p className="mt-1 text-green">Member consented on {fmt(kase.softCopyConsent.at)}. Upload a scan of the issued document for them to download.</p>
            ) : kase.softCopyWithdrawnAt && docs.length ? (
              <p className="mt-1 font-semibold text-red-700">The member withdrew consent on {fmt(kase.softCopyWithdrawnAt)}. Please remove the soft copy below.</p>
            ) : (
              <p className="mt-1 text-muted">Not requested. The member can ask for a soft copy on their application; no scan is stored without their consent.</p>
            )}
            {docs.length > 0 && <IssuedList docs={docs} onRemove={remove} />}
          </div>
        </>
      ) : docs.length ? (
        <IssuedList docs={docs} onRemove={remove} />
      ) : (
        <p className="mt-1 text-muted">Upload the finished certificate or letter as a PDF or photo (up to 8 MB). The member is notified and can download it.</p>
      )}
      {error && !recording && <p className="mt-2 text-red-700">{error}</p>}

      <Modal open={recording} onClose={() => setRecording(false)} title={`Record ${kase.caseRef} as issued`}>
        <form onSubmit={record} className="space-y-4">
          {kase.type !== "Emergency Travel Certificate" && (
            <Field label="New expiry date" hint="This updates the member's expiry reminders.">
              <Input type="date" value={form.expiry} onChange={(e) => setForm((f) => ({ ...f, expiry: e.target.value }))} />
            </Field>
          )}
          <Field label="How the member gets it">
            <Select value={form.collection} onChange={(e) => setForm((f) => ({ ...f, collection: e.target.value }))}>
              <option value="collect">Ready to collect at the High Commission</option>
              <option value="post">Posted to the member</option>
            </Select>
          </Field>
          {form.collection === "post" && (
            <Field label="Tracking number (optional)">
              <Input value={form.tracking} onChange={(e) => setForm((f) => ({ ...f, tracking: e.target.value }))} />
            </Field>
          )}
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <p className="text-xs text-muted">The member is notified straight away. Remember to set the case status to Completed.</p>
          <button type="submit" className="btn-primary w-full">Save and notify member</button>
        </form>
      </Modal>
    </div>
  );
}
