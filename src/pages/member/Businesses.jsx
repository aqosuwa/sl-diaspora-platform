import { useMemo, useRef, useState } from "react";
import { useApp } from "../../context/AppContext";
import { UK_CITIES } from "../../data/seed";
import Card from "../../components/Card";
import StatusPill from "../../components/StatusPill";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import ReportButton from "../../components/ReportButton";
import { Field, Input, Select, Textarea } from "../../components/FormField";
import PageHeader from "../../components/PageHeader";
import Icon from "../../components/Icon";
import BusinessDetails, { BusinessCover, categoryOf } from "../../components/BusinessDetails";
import { MAX_BUSINESS_PHOTOS, PHOTO_ACCEPT, prepareBusinessPhoto, saveBusinessPhotos } from "../../lib/businessPhotos";
import { makeId } from "../../lib/id";

const CATEGORIES = [
  "Restaurant / Food",
  "Beauty & Hair",
  "Retail",
  "Professional Services",
  "Events & Catering",
  "Other",
];

const emptyBiz = { name: "", category: CATEGORIES[0], city: UK_CITIES[0], address: "", postcode: "", phone: "", website: "", description: "" };

export default function Businesses() {
  const { state, actions, currentMember } = useApp();
  const [cityFilter, setCityFilter] = useState("All");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyBiz);
  const [photos, setPhotos] = useState([]); // prepared photos for the new listing
  const [photoError, setPhotoError] = useState("");
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState(null);
  const photoInput = useRef(null);

  const published = useMemo(
    () =>
      state.businesses
        .filter((b) => b.status === "published")
        .filter((b) => cityFilter === "All" || b.city === cityFilter),
    [state.businesses, cityFilter]
  );

  const myListed = state.businesses.filter((b) => b.postedBy === currentMember.id);

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function addPhotos(e) {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    setPhotoError("");
    const room = MAX_BUSINESS_PHOTOS - photos.length;
    if (files.length > room) setPhotoError(`You can add up to ${MAX_BUSINESS_PHOTOS} photos.`);
    const ready = [];
    for (const f of files.slice(0, room)) {
      try {
        ready.push(await prepareBusinessPhoto(f));
      } catch (err) {
        setPhotoError(err.message);
      }
    }
    setPhotos((p) => [...p, ...ready]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name) return;
    setSaving(true);
    setPhotoError("");
    try {
      const id = makeId("biz");
      const saved = photos.length ? await saveBusinessPhotos(currentMember.id, id, photos) : [];
      actions.postBusiness({ ...form, id, photos: saved, postedBy: currentMember.id });
      setForm(emptyBiz);
      setPhotos([]);
      setOpen(false);
    } catch {
      setPhotoError("Your photos couldn't be uploaded. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader photo="market"
        icon="storefront"
        eyebrow="Directory"
        title="Business directory"
        sub="Sierra Leonean-owned businesses across the UK."
        action={{ label: "+ List your business", onClick: () => setOpen(true) }}
      />

      <div className="mt-6">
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
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {published.length === 0 ? (
          <EmptyState title="No businesses in this city yet" />
        ) : (
          published.map((b) => (
            <Card key={b.id} className="!p-0 overflow-hidden">
              <button type="button" onClick={() => setViewing(b)} className="block w-full text-left">
                <BusinessCover business={b} />
                <div className="p-5">
                  <h3 className="font-serif text-lg font-semibold text-charcoal">{b.name}</h3>
                  <p className="text-sm text-muted">{categoryOf(b)} · {b.city}</p>
                  <p className="mt-2 line-clamp-2 text-sm text-charcoal/80">{b.description}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-green">
                    <Icon name="globe" size={13} /> Photos, map and directions
                  </span>
                </div>
              </button>
              <div className="px-5 pb-4"><ReportButton kind="business" targetId={b.id} /></div>
            </Card>
          ))
        )}
      </div>

      {myListed.length > 0 && (
        <div className="mt-10">
          <h2 className="font-serif text-lg font-semibold text-charcoal">Your listings</h2>
          <div className="mt-3 space-y-3">
            {myListed.map((b) => (
              <Card key={b.id} className="flex items-center justify-between">
                <div className="font-medium text-charcoal">{b.name}</div>
                <StatusPill status={b.status} />
              </Card>
            ))}
          </div>
        </div>
      )}

      {viewing && <BusinessDetails business={viewing} onClose={() => setViewing(null)} />}

      <Modal open={open} onClose={() => setOpen(false)} title="List your business" wide>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Business name">
            <Input value={form.name} onChange={(e) => update("name", e.target.value)} />
          </Field>
          <Field label="Category">
            <Select value={form.category} onChange={(e) => update("category", e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          {form.category === "Other" && (
            <Field label="What kind of business?">
              <Input required value={form.categoryOther || ""} onChange={(e) => update("categoryOther", e.target.value)} placeholder="e.g. Tailoring, Cleaning, Photography" />
            </Field>
          )}
          <Field label="City">
            <Select value={form.city} onChange={(e) => update("city", e.target.value)}>
              {UK_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
            <Field label="Street address" hint="Shown on a map with directions.">
              <Input value={form.address} onChange={(e) => update("address", e.target.value)} placeholder="e.g. 12 Brixton Road" />
            </Field>
            <Field label="Postcode">
              <Input value={form.postcode} onChange={(e) => update("postcode", e.target.value.toUpperCase())} placeholder="SW9 6BU" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone (optional)">
              <Input value={form.phone} onChange={(e) => update("phone", e.target.value)} />
            </Field>
            <Field label="Website (optional)">
              <Input value={form.website} onChange={(e) => update("website", e.target.value)} placeholder="www.example.co.uk" />
            </Field>
          </div>
          <Field label="Description">
            <Textarea rows={4} value={form.description} onChange={(e) => update("description", e.target.value)} />
          </Field>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-charcoal">Photos (up to {MAX_BUSINESS_PHOTOS})</span>
            <input ref={photoInput} type="file" accept={PHOTO_ACCEPT} multiple className="hidden" onChange={addPhotos} />
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {photos.map((p, i) => (
                <div key={p.id} className="relative h-20 overflow-hidden rounded-xl bg-cream">
                  <img src={p.dataUrl} alt="" className="h-full w-full object-cover" />
                  {i === 0 && <span className="absolute left-1 top-1 rounded-full bg-gold px-1.5 text-[9px] font-bold uppercase text-green-dark">Cover</span>}
                  <button type="button" onClick={() => setPhotos((list) => list.filter((x) => x.id !== p.id))} aria-label="Remove photo" className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-xs text-charcoal">✕</button>
                </div>
              ))}
              {photos.length < MAX_BUSINESS_PHOTOS && (
                <button type="button" onClick={() => photoInput.current?.click()} className="flex h-20 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-green-dark/15 text-xs font-semibold text-green hover:bg-green-50">
                  <Icon name="camera" size={16} /> Add
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-muted">The first photo is the cover. Shopfront, food, products or your team all work well.</p>
            {photoError && <p className="mt-1 text-xs text-red-700">{photoError}</p>}
          </div>
          <p className="text-xs text-muted">
            Your listing will be reviewed by Commission staff before it goes live.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-dark disabled:opacity-60"
          >
            {saving ? "Uploading…" : "Submit for review"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
