import { useState } from "react";
import { useApp } from "../../context/AppContext";
import { COUNTRIES, citiesFor } from "../../data/seed";
import PageHeader from "../../components/PageHeader";
import Card from "../../components/Card";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import { Field, Input, Select, Textarea } from "../../components/FormField";
import { FlyerPicker, FlyerThumb } from "../../components/EventFlyer";
import { saveFlyer, deleteFlyer } from "../../lib/flyer";
import { makeId } from "../../lib/id";

const EVENT_CATEGORIES = ["Cultural", "Business", "Youth", "Community"];

const emptyEvent = {
  title: "",
  date: "",
  country: COUNTRIES[0],
  city: citiesFor(COUNTRIES[0])[0],
  category: EVENT_CATEGORIES[0],
  description: "",
  flyer: null,
};
const emptyNews = { title: "", excerpt: "" };

export default function AdminContent() {
  const { state, actions } = useApp();
  const [eventOpen, setEventOpen] = useState(false);
  const [newsOpen, setNewsOpen] = useState(false);
  const [eventForm, setEventForm] = useState(emptyEvent);
  const [newsForm, setNewsForm] = useState(emptyNews);
  const [saving, setSaving] = useState(false);
  const [eventError, setEventError] = useState("");
  const [flyerBusy, setFlyerBusy] = useState(null); // event id whose flyer is being saved

  async function handleEventSubmit(e) {
    e.preventDefault();
    setEventError("");
    if (!eventForm.title || !eventForm.date) return setEventError("Add a title and a date.");
    const id = makeId("evt");
    setSaving(true);
    try {
      const flyer = eventForm.flyer ? await saveFlyer(id, eventForm.flyer) : null;
      const { flyer: _draft, ...rest } = eventForm; // eslint-disable-line no-unused-vars
      actions.publishEvent({ ...rest, id, ...(flyer ? { flyer } : {}) });
      setEventForm(emptyEvent);
      setEventOpen(false);
    } catch {
      setEventError("The flyer couldn't be uploaded. Check your connection and try again, or publish without it.");
    } finally {
      setSaving(false);
    }
  }

  async function changeFlyer(evt, prepared) {
    setFlyerBusy(evt.id);
    try {
      if (prepared) {
        const flyer = await saveFlyer(evt.id, prepared);
        actions.updateEvent(evt.id, { flyer });
      } else {
        actions.updateEvent(evt.id, { flyer: null });
      }
      await deleteFlyer(evt.flyer);
    } catch {
      alert("The flyer couldn't be saved. Please try again.");
    } finally {
      setFlyerBusy(null);
    }
  }

  function removeEvent(evt) {
    actions.deleteEvent(evt.id);
    deleteFlyer(evt.flyer);
  }

  function handleNewsSubmit(e) {
    e.preventDefault();
    if (!newsForm.title) return;
    actions.publishNews(newsForm);
    setNewsForm(emptyNews);
    setNewsOpen(false);
  }

  return (
    <div>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
        <PageHeader icon="calendar" eyebrow="Commission desk" title="Events & news" sub="Publish community events and Commission announcements." />

        <div className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-charcoal">Events</h2>
            <button
              onClick={() => setEventOpen(true)}
              className="rounded-full bg-green px-4 py-2 text-sm font-semibold text-white shadow-card hover:bg-green-dark"
            >
              + Add event
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {state.events.length === 0 ? (
              <EmptyState title="No events" />
            ) : (
              state.events.map((e) => (
                <Card key={e.id} className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {e.flyer && <FlyerThumb flyer={e.flyer} title={e.title} className="h-14 w-10" />}
                    <div className="min-w-0">
                      <div className="font-medium text-charcoal">{e.title}</div>
                      <div className="text-xs text-muted">
                        {new Date(e.date).toLocaleDateString("en-GB")} · {e.city}, {e.country} · {e.category}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <FlyerPicker compact value={e.flyer} busy={flyerBusy === e.id} onChange={(prepared) => changeFlyer(e, prepared)} />
                    <button onClick={() => removeEvent(e)} className="text-xs font-medium text-red-600 hover:underline">
                      Remove event
                    </button>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>

        <div className="mt-10">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-charcoal">News</h2>
            <button
              onClick={() => setNewsOpen(true)}
              className="rounded-full bg-green px-4 py-2 text-sm font-semibold text-white shadow-card hover:bg-green-dark"
            >
              + Add news
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {state.news.length === 0 ? (
              <EmptyState title="No news items" />
            ) : (
              state.news.map((n) => (
                <Card key={n.id} className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-medium text-charcoal">{n.title}</div>
                    <div className="text-xs text-muted">{new Date(n.date).toLocaleDateString("en-GB")}</div>
                  </div>
                  <button
                    onClick={() => actions.deleteNews(n.id)}
                    className="text-xs font-medium text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </Card>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 lg:px-8">
        <h2 className="font-serif text-lg font-semibold text-charcoal">Youth board</h2>
        <div className="mt-3 space-y-3">
          {(state.youthPosts || []).length === 0 ? (
            <EmptyState title="No youth board posts" />
          ) : (
            state.youthPosts.map((p) => (
              <Card key={p.id} className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-charcoal">{p.title}</div>
                  <div className="text-xs text-muted">
                    {state.members.find((m) => m.id === p.memberId)?.fullName || "Member"} ·{" "}
                    {new Date(p.createdAt).toLocaleDateString("en-GB")}
                  </div>
                </div>
                <button
                  onClick={() => actions.deleteYouthPost(p.id)}
                  className="text-xs font-medium text-red-600 hover:underline"
                >
                  Remove
                </button>
              </Card>
            ))
          )}
        </div>
      </div>

      <Modal open={eventOpen} onClose={() => setEventOpen(false)} title="Add an event">
        <form onSubmit={handleEventSubmit} className="space-y-4">
          <Field label="Title">
            <Input value={eventForm.title} onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))} />
          </Field>
          <Field label="Date">
            <Input type="date" value={eventForm.date} onChange={(e) => setEventForm((f) => ({ ...f, date: e.target.value }))} />
          </Field>
          <Field label="Country">
            <Select
              value={eventForm.country}
              onChange={(e) => {
                const country = e.target.value;
                setEventForm((f) => ({ ...f, country, city: citiesFor(country)[0] }));
              }}
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="City">
            <Select value={eventForm.city} onChange={(e) => setEventForm((f) => ({ ...f, city: e.target.value }))}>
              {citiesFor(eventForm.country).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Category">
            <Select value={eventForm.category} onChange={(e) => setEventForm((f) => ({ ...f, category: e.target.value }))}>
              {EVENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Description">
            <Textarea rows={3} value={eventForm.description} onChange={(e) => setEventForm((f) => ({ ...f, description: e.target.value }))} />
          </Field>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-charcoal">Flyer</span>
            <FlyerPicker value={eventForm.flyer} onChange={(flyer) => setEventForm((f) => ({ ...f, flyer }))} />
          </div>
          {eventError && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{eventError}</p>}
          <button type="submit" disabled={saving} className="w-full rounded-lg bg-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-dark disabled:opacity-60">
            {saving ? "Publishing…" : "Publish event"}
          </button>
        </form>
      </Modal>

      <Modal open={newsOpen} onClose={() => setNewsOpen(false)} title="Add a news item">
        <form onSubmit={handleNewsSubmit} className="space-y-4">
          <Field label="Title">
            <Input value={newsForm.title} onChange={(e) => setNewsForm((f) => ({ ...f, title: e.target.value }))} />
          </Field>
          <Field label="Excerpt">
            <Textarea rows={3} value={newsForm.excerpt} onChange={(e) => setNewsForm((f) => ({ ...f, excerpt: e.target.value }))} />
          </Field>
          <button type="submit" className="w-full rounded-lg bg-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-dark">
            Publish news
          </button>
        </form>
      </Modal>
    </div>
  );
}
