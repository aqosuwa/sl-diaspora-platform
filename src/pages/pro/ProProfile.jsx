import { useState } from "react";
import { useApp } from "../../context/AppContext";
import { citiesFor } from "../../data/seed";
import PageHeader from "../../components/PageHeader";
import Card from "../../components/Card";
import StatusPill from "../../components/StatusPill";
import ProfessionalCard from "../../components/ProfessionalCard";
import PhotoPicker from "../../components/PhotoPicker";
import { Field, Input, Select, Textarea } from "../../components/FormField";
import { settingsFrom, feeSplit } from "../../lib/referrals";

const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);

export default function ProProfile() {
  const { state, actions, currentProfessional: pro } = useApp();
  const { feePercent } = settingsFrom(state.siteSettings);
  const [f, setF] = useState(() => ({
    firm: pro?.firm || "",
    phone: pro?.phone || "",
    city: pro?.city || "",
    bio: pro?.bio || "",
    specialisms: (pro?.specialisms || []).join(", "),
    languages: (pro?.languages || []).join(", "),
    yearsExperience: pro?.yearsExperience || "",
    standardFee: pro?.standardFee || "",
    platformFee: pro?.platformFee || "",
    feeUnit: pro?.feeUnit || "per consultation",
    availability: pro?.availability || "available",
  }));
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  if (!pro) return null;
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const split = Number(f.platformFee) > 0 ? feeSplit(f.platformFee, feePercent) : null;

  function save(e) {
    e.preventDefault();
    setError("");
    if (!(Number(f.platformFee) > 0)) return setError("Enter your Diaspora Connect price.");
    if (Number(f.standardFee) && Number(f.platformFee) > Number(f.standardFee)) return setError("Your Diaspora Connect price should be lower than your usual price.");
    actions.updateProfessionalProfile(pro.id, {
      ...f,
      specialisms: list(f.specialisms),
      languages: list(f.languages),
      yearsExperience: Number(f.yearsExperience) || 0,
      standardFee: Number(f.standardFee) || 0,
      platformFee: Number(f.platformFee),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader icon="user" eyebrow="Professional" title="Your profile" sub="This is what members see when they search. Your email and phone are only shared with members who choose you." />
      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <form onSubmit={save} className="lg:col-span-3">
          <Card>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Practice or firm"><Input value={f.firm} onChange={(e) => set("firm", e.target.value)} /></Field>
              <Field label="Phone"><Input value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
              <Field label="City" hint="Requests come from members in this city.">
                <Select value={f.city} onChange={(e) => set("city", e.target.value)}>
                  {citiesFor(pro.country).map((c) => <option key={c}>{c}</option>)}
                </Select>
              </Field>
              <Field label="Availability">
                <Select value={f.availability} onChange={(e) => set("availability", e.target.value)}>
                  <option value="available">Taking new clients</option>
                  <option value="limited">Limited availability</option>
                  <option value="unavailable">Not taking new clients</option>
                </Select>
              </Field>
              <Field label="Years of experience"><Input type="number" min="0" value={f.yearsExperience} onChange={(e) => set("yearsExperience", e.target.value)} /></Field>
              <Field label="Languages" hint="Separate with commas."><Input value={f.languages} onChange={(e) => set("languages", e.target.value)} /></Field>
            </div>
            <div className="mt-4 space-y-4">
              <Field label="Specialisms" hint="Separate with commas."><Input value={f.specialisms} onChange={(e) => set("specialisms", e.target.value)} /></Field>
              <Field label="About you"><Textarea rows={3} value={f.bio} onChange={(e) => set("bio", e.target.value)} /></Field>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Usual price (£)"><Input type="number" min="0" value={f.standardFee} onChange={(e) => set("standardFee", e.target.value)} /></Field>
                <Field label="Diaspora Connect price (£)"><Input type="number" min="0" value={f.platformFee} onChange={(e) => set("platformFee", e.target.value)} /></Field>
                <Field label="Charged"><Input value={f.feeUnit} onChange={(e) => set("feeUnit", e.target.value)} /></Field>
              </div>
              {split && <p className="text-xs text-muted">You receive £{split.payout.toFixed(2)} per booking after the {feePercent}% service fee.</p>}
            </div>
            {error && <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <div className="mt-5 flex items-center justify-end gap-3">
              {saved && <span className="text-sm font-medium text-green">Saved ✓</span>}
              <button type="submit" className="btn-primary !w-auto">Save profile</button>
            </div>
          </Card>
        </form>
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <PhotoPicker id={pro.id} name={pro.fullName} photo={pro.photo} onChange={(photo) => actions.updateProfessionalProfile(pro.id, { photo })} />
            <p className="mt-3 text-center text-xs text-muted">A clear head-and-shoulders photo helps members choose you.</p>
          </Card>
          <Card>
            <p className="text-sm font-semibold text-charcoal">Checked by the High Commission</p>
            <dl className="mt-3 divide-y divide-dashed divide-green-dark/10 text-sm">
              {[
                ["Status", <StatusPill key="s" status={pro.verificationStatus} />],
                ["Profession", pro.category],
                ["Regulator", pro.regulator || "Not given"],
                ["Registration", pro.registrationNumber || "Not given"],
                ["Email", pro.email],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right font-medium text-charcoal">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-muted">To change these, contact the High Commission. They're re-checked when changed.</p>
          </Card>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">How members see you</p>
            <ProfessionalCard pro={{ ...pro, ...f, specialisms: list(f.specialisms), languages: list(f.languages), standardFee: Number(f.standardFee), platformFee: Number(f.platformFee) }} />
          </div>
        </div>
      </div>
    </div>
  );
}
