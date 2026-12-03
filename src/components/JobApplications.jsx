import { useRef, useState } from "react";
import { useApp } from "../context/AppContext";
import Modal from "./Modal";
import Icon from "./Icon";
import StatusPill from "./StatusPill";
import { Field, Input, Select, Textarea } from "./FormField";
import { makeId } from "../lib/id";
import { ACCEPT, formatSize, prepareFile, saveJobCv, openDocument, downloadDocument } from "../lib/files";

export const APPLICATION_STATUSES = ["Submitted", "Viewed", "Shortlisted", "Interview", "Not progressed", "Offered"];
const RIGHT_TO_WORK = ["Yes, I have the right to work in the UK", "I will need visa sponsorship", "Not sure"];
const CV_MAX = 5 * 1024 * 1024;
const fmt = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

// The form a member fills in to apply for a job.
export function ApplyModal({ job, onClose }) {
  const { actions, currentMember } = useApp();
  const fileRef = useRef(null);
  const [f, setF] = useState(() => ({
    fullName: currentMember?.fullName || "",
    email: currentMember?.email || "",
    phone: currentMember?.phone || "",
    rightToWork: RIGHT_TO_WORK[0],
    availableFrom: "",
    coverLetter: "",
    consent: false,
  }));
  const [cv, setCv] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  async function pickCv(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      setCv(await prepareFile(file, { maxBytes: CV_MAX }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!f.fullName.trim() || !f.email.trim() || !f.phone.trim()) return setError("Please fill in your name, email and phone number.");
    if (f.coverLetter.trim().length < 30) return setError("Tell the employer a little about why you're right for this job (a few sentences).");
    if (!cv) return setError("Please attach your CV.");
    if (!f.consent) return setError("Please agree to share your application with the employer.");
    setBusy(true);
    try {
      const id = makeId("japp");
      const savedCv = await saveJobCv(currentMember.id, id, cv);
      actions.submitJobApplication(currentMember.id, {
        id,
        jobId: job.id,
        jobTitle: job.title,
        company: job.company,
        fullName: f.fullName.trim(),
        email: f.email.trim(),
        phone: f.phone.trim(),
        rightToWork: f.rightToWork,
        availableFrom: f.availableFrom || null,
        coverLetter: f.coverLetter.trim(),
        cv: savedCv,
        consentAt: new Date().toISOString(),
      });
      setDone(true);
    } catch {
      setError("Your CV couldn't be uploaded. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={done ? "Application sent" : `Apply: ${job.title}`} wide>
      {done ? (
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green">
            <Icon name="check" size={22} strokeWidth={2.4} />
          </span>
          <p className="mt-3 text-sm text-charcoal">
            Your application for <strong>{job.title}</strong> at {job.company} has been sent. You'll get a notification when its status changes.
          </p>
          <button onClick={onClose} className="btn-primary mt-5">Done</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-muted">{job.company} · {job.city} · {job.type}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name"><Input value={f.fullName} onChange={(e) => set("fullName", e.target.value)} /></Field>
            <Field label="Email"><Input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
            <Field label="Phone number"><Input value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
            <Field label="Available to start (optional)"><Input type="date" value={f.availableFrom} onChange={(e) => set("availableFrom", e.target.value)} /></Field>
          </div>
          <Field label="Right to work in the UK">
            <Select value={f.rightToWork} onChange={(e) => set("rightToWork", e.target.value)}>
              {RIGHT_TO_WORK.map((r) => <option key={r}>{r}</option>)}
            </Select>
          </Field>
          <Field label="Why you're right for this job" hint="A few sentences about your experience and why you're interested.">
            <Textarea rows={5} value={f.coverLetter} onChange={(e) => set("coverLetter", e.target.value)} />
          </Field>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-charcoal">CV</span>
            <input ref={fileRef} type="file" accept={ACCEPT} className="hidden" onChange={pickCv} />
            {cv ? (
              <div className="flex items-center gap-3 rounded-xl bg-[#f5f8f6] px-3 py-2.5 ring-1 ring-green-dark/[0.06]">
                <Icon name="file" size={16} className="text-green" />
                <span className="min-w-0 flex-1 truncate text-sm text-charcoal">{cv.name} · {formatSize(cv.size)}</span>
                <button type="button" onClick={() => fileRef.current?.click()} className="text-xs font-semibold text-green hover:underline">Change</button>
              </div>
            ) : (
              <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-green-dark ring-1 ring-green-dark/15 hover:bg-green-50">
                <Icon name="paperclip" size={14} /> Attach your CV
              </button>
            )}
            <p className="mt-1 text-xs text-muted">PDF works best (or a clear photo). Up to 5 MB.</p>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[#fbf3dc] px-3.5 py-3 text-xs leading-relaxed text-charcoal ring-1 ring-gold/30">
            <input type="checkbox" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#0a4d36]" />
            <span>
              I agree to share this application, including my CV and contact details, with the employer who posted this job and with the High Commission, so they can consider me for this role. The information I've given is accurate.
            </span>
          </label>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy || !f.consent} className="btn-primary w-full disabled:opacity-50">
            {busy ? "Sending…" : "Send application"}
          </button>
        </form>
      )}
    </Modal>
  );
}

function ApplicationCard({ a, canManage }) {
  const { actions } = useApp();
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-green-dark/[0.08]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-charcoal">{a.fullName}</p>
          <p className="text-xs text-muted">Applied {fmt(a.submittedAt)}{a.availableFrom ? ` · available from ${fmt(a.availableFrom)}` : ""}</p>
        </div>
        {canManage ? (
          <Select value={a.status} onChange={(e) => actions.setJobApplicationStatus(a.id, e.target.value)} aria-label="Application status">
            {APPLICATION_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </Select>
        ) : (
          <StatusPill status={a.status} />
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        <a href={`mailto:${a.email}`} className="rounded-full bg-cream px-3 py-1 font-semibold text-green hover:bg-green-50">{a.email}</a>
        <a href={`tel:${(a.phone || "").replace(/\s+/g, "")}`} className="rounded-full bg-cream px-3 py-1 font-semibold text-green hover:bg-green-50">{a.phone}</a>
        <span className="rounded-full bg-cream px-3 py-1 text-charcoal">{a.rightToWork}</span>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-charcoal">{a.coverLetter}</p>
      {a.cv && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-[#f5f8f6] px-3 py-2">
          <Icon name="file" size={15} className="text-green" />
          <span className="min-w-0 flex-1 truncate text-xs text-charcoal">{a.cv.name} · {formatSize(a.cv.size || 0)}</span>
          <button type="button" onClick={() => openDocument(a.cv)} className="text-xs font-semibold text-green hover:underline">View CV</button>
          <button type="button" onClick={() => downloadDocument(a.cv)} className="text-xs font-semibold text-green hover:underline">Download</button>
        </div>
      )}
    </div>
  );
}

// Applications for one job, for the member who posted it (or staff).
export function ApplicationsModal({ job, onClose, canManage = true }) {
  const { state } = useApp();
  const apps = (state.jobApplications || []).filter((a) => a.jobId === job.id).sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
  return (
    <Modal open onClose={onClose} title={`Applications: ${job.title}`} wide>
      {apps.length === 0 ? (
        <p className="text-sm text-muted">
          {(job.applicants?.length || 0) > 0
            ? "People applied before the application form existed, so there are no details to show for them."
            : "No applications yet."}
        </p>
      ) : (
        <div className="space-y-3">
          {apps.map((a) => <ApplicationCard key={a.id} a={a} canManage={canManage} />)}
        </div>
      )}
    </Modal>
  );
}

// The applicant's own view of what they sent.
export function MyApplicationModal({ application, onClose }) {
  return (
    <Modal open onClose={onClose} title={`Your application: ${application.jobTitle}`} wide>
      <ApplicationCard a={application} canManage={false} />
    </Modal>
  );
}
