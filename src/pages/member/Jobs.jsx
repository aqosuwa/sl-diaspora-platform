import { useMemo, useState } from "react";
import { useApp } from "../../context/AppContext";
import { JOB_CATEGORIES, UK_CITIES } from "../../data/seed";
import Card from "../../components/Card";
import StatusPill from "../../components/StatusPill";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import ReportButton from "../../components/ReportButton";
import { Field, Input, Select, Textarea } from "../../components/FormField";
import PageHeader from "../../components/PageHeader";
import { ApplyModal, ApplicationsModal, MyApplicationModal } from "../../components/JobApplications";

const emptyJob = {
  title: "",
  company: "",
  city: UK_CITIES[0],
  category: JOB_CATEGORIES[0],
  type: "Full-time",
  salary: "",
  description: "",
};

export default function Jobs() {
  const { state, actions, currentMember } = useApp();
  const [cityFilter, setCityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyJob);
  const [applying, setApplying] = useState(null); // job being applied for
  const [viewingApps, setViewingApps] = useState(null); // my posted job whose applications I'm reading
  const [myApp, setMyApp] = useState(null); // my own application

  const published = useMemo(
    () =>
      state.jobs
        .filter((j) => j.status === "published")
        .filter((j) => cityFilter === "All" || j.city === cityFilter)
        .filter((j) => categoryFilter === "All" || j.category === categoryFilter)
        .sort((a, b) => new Date(b.postedAt) - new Date(a.postedAt)),
    [state.jobs, cityFilter, categoryFilter]
  );

  const myPosted = state.jobs.filter((j) => j.postedBy === currentMember.id);

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handlePost(e) {
    e.preventDefault();
    if (!form.title || !form.company) return;
    actions.postJob({ ...form, postedBy: currentMember.id });
    setForm(emptyJob);
    setOpen(false);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader photo="skyline"
        icon="briefcase"
        eyebrow="Opportunities"
        title="Jobs board"
        sub="Vetted opportunities across the UK."
        action={{ label: "+ Post a job", onClick: () => setOpen(true) }}
      />

      <div className="mt-6 flex flex-wrap gap-3">
        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="rounded-full border-0 bg-white px-4 py-2.5 text-sm text-charcoal outline-none ring-1 ring-green-dark/[0.08] focus:ring-green/40"
        >
          <option value="All">All cities</option>
          {UK_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-full border-0 bg-white px-4 py-2.5 text-sm text-charcoal outline-none ring-1 ring-green-dark/[0.08] focus:ring-green/40"
        >
          <option value="All">All categories</option>
          {JOB_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-6 space-y-4">
        {published.length === 0 ? (
          <EmptyState title="No jobs match these filters" body="Try a different city or category." />
        ) : (
          published.map((j) => {
            const mine = (state.jobApplications || []).find((a) => a.jobId === j.id && a.memberId === currentMember.id);
            const applied = !!mine || j.applicants?.includes(currentMember.id);
            return (
              <Card key={j.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-charcoal">{j.title}</h3>
                    <p className="text-sm text-muted">
                      {j.company} · {j.city} · {j.type}
                    </p>
                    <p className="mt-2 text-sm text-charcoal/80">{j.description}</p>
                    <div className="mt-1"><ReportButton kind="job" targetId={j.id} /></div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <span className="rounded-full bg-black/5 px-2.5 py-1 text-xs text-charcoal">
                        {j.category}
                      </span>
                      {j.salary && (
                        <span className="rounded-full bg-black/5 px-2.5 py-1 text-xs text-charcoal">
                          {j.salary}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <button
                      disabled={applied}
                      onClick={() => setApplying(j)}
                      className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold shadow-sm transition ${
                        applied ? "cursor-not-allowed bg-green-50 text-green" : "bg-green text-white hover:bg-green-dark"
                      }`}
                    >
                      {applied ? "Applied ✓" : "Apply"}
                    </button>
                    {mine && (
                      <button onClick={() => setMyApp(mine)} className="flex items-center gap-1.5 text-xs font-semibold text-green hover:underline">
                        <StatusPill status={mine.status} /> View application
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {myPosted.length > 0 && (
        <div className="mt-10">
          <h2 className="font-serif text-lg font-semibold text-charcoal">Jobs you've posted</h2>
          <div className="mt-3 space-y-3">
            {myPosted.map((j) => (
              <Card key={j.id} className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-charcoal">{j.title}</div>
                  <div className="text-xs text-muted">
                    {j.applicants?.length || 0} applicant(s)
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => setViewingApps(j)} className="rounded-full bg-green-dark px-4 py-2 text-xs font-semibold text-white hover:bg-green">
                    View applications
                  </button>
                  <StatusPill status={j.status} />
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {applying && <ApplyModal job={applying} onClose={() => setApplying(null)} />}
      {viewingApps && <ApplicationsModal job={viewingApps} onClose={() => setViewingApps(null)} />}
      {myApp && <MyApplicationModal application={myApp} onClose={() => setMyApp(null)} />}

      <Modal open={open} onClose={() => setOpen(false)} title="Post a job" wide>
        <form onSubmit={handlePost} className="grid gap-4 sm:grid-cols-2">
          <Field label="Job title">
            <Input value={form.title} onChange={(e) => update("title", e.target.value)} />
          </Field>
          <Field label="Company">
            <Input value={form.company} onChange={(e) => update("company", e.target.value)} />
          </Field>
          <Field label="City">
            <Select value={form.city} onChange={(e) => update("city", e.target.value)}>
              {UK_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Category">
            <Select value={form.category} onChange={(e) => update("category", e.target.value)}>
              {JOB_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Employment type">
            <Select value={form.type} onChange={(e) => update("type", e.target.value)}>
              <option>Full-time</option>
              <option>Part-time</option>
              <option>Contract</option>
            </Select>
          </Field>
          <Field label="Salary (optional)">
            <Input value={form.salary} onChange={(e) => update("salary", e.target.value)} placeholder="£25,000–£30,000" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description">
              <Textarea rows={4} value={form.description} onChange={(e) => update("description", e.target.value)} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <p className="mb-2 text-xs text-muted">
              Your listing will be reviewed by Commission staff before it appears on the board.
            </p>
            <button
              type="submit"
              className="w-full rounded-lg bg-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-dark"
            >
              Submit for review
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
