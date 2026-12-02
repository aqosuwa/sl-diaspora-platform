import { useState } from "react";
import { useApp } from "../../context/AppContext";
import { UK_CITIES } from "../../data/seed";
import Card from "../../components/Card";
import StatusPill from "../../components/StatusPill";
import PageHeader from "../../components/PageHeader";
import { Field, Input, Select } from "../../components/FormField";
import PhotoPicker from "../../components/PhotoPicker";
import { expiryState, describeDays } from "../../lib/expiry";

export default function Profile() {
  const { currentMember, actions } = useApp();
  const [phone, setPhone] = useState(currentMember.phone);
  const [city, setCity] = useState(currentMember.city);
  const [isYouth, setIsYouth] = useState(!!currentMember.isYouth);
  const [passportExpiry, setPassportExpiry] = useState(currentMember.passportExpiry || "");
  const [idExpiry, setIdExpiry] = useState(currentMember.idExpiry || "");
  const [saved, setSaved] = useState(false);

  function handleSave(e) {
    e.preventDefault();
    actions.updateMemberProfile?.(currentMember.id, { phone, city, isYouth, passportExpiry: passportExpiry || null, idExpiry: idExpiry || null });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const details = [
    { label: "ID reference", value: currentMember.idRef, mono: true },
    { label: "Joined", value: new Date(currentMember.joinedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) },
    { label: "City", value: currentMember.city },
    { label: "Youth Connection", value: currentMember.isYouth ? "Member" : "Not joined" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader photo="aerial" icon="user" eyebrow="Account" title="My profile" sub="Your membership details and how the Commission can reach you." />

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <div className="flex flex-col items-center text-center">
            <PhotoPicker
              id={currentMember.id}
              name={currentMember.fullName}
              photo={currentMember.photo}
              onChange={(photo) => actions.updateMemberProfile(currentMember.id, { photo })}
            />
            <p className="mt-4 font-serif text-xl font-semibold text-charcoal">{currentMember.fullName}</p>
            <p className="text-sm text-muted">{currentMember.email}</p>
            <div className="mt-3"><StatusPill status={currentMember.verificationStatus} /></div>
          </div>

          {currentMember.idDoc?.adminNote && currentMember.verificationStatus !== "verified" && (
            <p className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-charcoal">
              <strong>About your ID:</strong> {currentMember.idDoc.adminNote}
            </p>
          )}

          <dl className="mt-6 divide-y divide-dashed divide-green-dark/10 text-sm">
            {details.map((d) => (
              <div key={d.label} className="flex items-center justify-between gap-4 py-3">
                <dt className="text-muted">{d.label}</dt>
                <dd className={`text-right font-medium text-charcoal ${d.mono ? "font-mono text-[13px]" : ""}`}>{d.value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <form onSubmit={handleSave} className="lg:col-span-3">
          <Card className="h-full">
            <h2 className="font-serif text-lg font-semibold text-charcoal">Contact details</h2>
            <p className="mt-0.5 text-sm text-muted">Caseworkers use these to reach you about applications and referrals.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Phone number">
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Field>
              <Field label="City">
                <Select value={city} onChange={(e) => setCity(e.target.value)}>
                  {UK_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl bg-[#f5f8f6] px-3.5 py-3 text-sm text-charcoal ring-1 ring-green-dark/[0.05] transition hover:bg-green-50">
              <input
                type="checkbox"
                checked={isYouth}
                onChange={(e) => setIsYouth(e.target.checked)}
                className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-black/20 accent-[#0a4d36]"
              />
              <span>
                <span className="font-medium">Youth Connection</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                  For members under 30 and second-generation Sierra Leoneans growing up in the UK: the youth board, group chat,
                  mentoring and youth events.
                </span>
              </span>
            </label>
            <h2 className="mt-8 font-serif text-lg font-semibold text-charcoal">Document expiry dates</h2>
            <p className="mt-0.5 text-sm text-muted">We'll remind you 6 months, 3 months and 1 month before your passport or National ID expires, and again if it has expired. Optional.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {[
                ["Passport expiry date", passportExpiry, setPassportExpiry],
                ["National ID expiry date", idExpiry, setIdExpiry],
              ].map(([label, value, set]) => {
                const st = expiryState(value);
                return (
                  <Field key={label} label={label}>
                    <Input type="date" value={value} onChange={(e) => set(e.target.value)} />
                    {st && (
                      <span className={`mt-1.5 block text-xs font-medium ${st.state === "expired" ? "text-red-700" : st.state === "soon" ? "text-gold-dark" : "text-green"}`}>
                        {st.state === "ok" ? "Valid · " : ""}
                        {describeDays(st.days)}
                      </span>
                    )}
                  </Field>
                );
              })}
            </div>
            <div className="mt-6 flex justify-end">
              <button type="submit" className="btn-primary">
                {saved ? "Saved ✓" : "Save changes"}
              </button>
            </div>
          </Card>
        </form>
      </div>
    </div>
  );
}
