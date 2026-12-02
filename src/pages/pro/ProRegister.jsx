import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import { REFERRAL_CATEGORIES, COUNTRIES, citiesFor } from "../../data/seed";
import { Field, Input, Select, Textarea } from "../../components/FormField";
import AuthLayout, { PasswordInput, Notice } from "../../components/AuthLayout";
import { settingsFrom, feeSplit } from "../../lib/referrals";
import { PRO_SIDE } from "./ProLogin";

const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);

export default function ProRegister() {
  const { state, actions, backendEnabled } = useApp();
  const navigate = useNavigate();
  const { feePercent, proBonoPerYear } = settingsFrom(state.siteSettings);
  const [f, setF] = useState({
    fullName: "", email: "", phone: "", category: REFERRAL_CATEGORIES[0], specialisms: "", firm: "",
    country: "United Kingdom", city: "London", regulator: "", registrationNumber: "", yearsExperience: "",
    languages: "English, Krio", standardFee: "", platformFee: "", feeUnit: "per consultation", bio: "",
  });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const split = Number(f.platformFee) > 0 ? feeSplit(f.platformFee, feePercent) : null;

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!f.fullName.trim() || !f.email.trim() || !f.regulator.trim() || !f.registrationNumber.trim())
      return setError("Fill in your name, email, regulator and registration number so the High Commission can verify you.");
    if (!(Number(f.platformFee) > 0)) return setError("Enter the price members pay through Diaspora Connect.");
    if (Number(f.standardFee) && Number(f.platformFee) > Number(f.standardFee))
      return setError("The Diaspora Connect price should be lower than your usual price.");
    if (!agree) return setError(`Please agree to give at least ${proBonoPerYear} pro bono cases a year.`);
    const profile = {
      ...f,
      email: f.email.trim(),
      specialisms: list(f.specialisms),
      languages: list(f.languages),
      yearsExperience: Number(f.yearsExperience) || 0,
      standardFee: Number(f.standardFee) || 0,
      platformFee: Number(f.platformFee),
    };
    if (!backendEnabled) {
      actions.registerProfessional(profile);
      return navigate("/pro");
    }
    if (password.length < 8) return setError("Choose a password of at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    try {
      const res = await actions.signUpProfessional(profile, password);
      if (res.error) setError(res.error);
      else if (res.signedIn) navigate("/pro");
      else setSentTo(profile.email);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      side={PRO_SIDE}
      icon="briefcase"
      eyebrow="Join Diaspora Connect"
      title="Join as a professional"
      sub="The High Commission checks every professional before members can find them."
      footer={<>Already joined? <Link to="/pro/login" className="font-semibold text-green hover:underline">Sign in</Link></>}
    >
      {sentTo ? (
        <Notice title="Check your email to finish">
          We've sent a confirmation link to <strong>{sentTo}</strong>. After confirming, sign in. Your profile is visible to members once the High Commission has verified it.
        </Notice>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name, as registered"><Input value={f.fullName} onChange={(e) => set("fullName", e.target.value)} placeholder="e.g. Dr. Isata Conteh" /></Field>
            <Field label="Profession">
              <Select value={f.category} onChange={(e) => set("category", e.target.value)}>
                {REFERRAL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Email"><Input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="you@yourpractice.co.uk" /></Field>
            <Field label="Phone"><Input value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+44 20 7946 0000" /></Field>
            <Field label="Practice or firm"><Input value={f.firm} onChange={(e) => set("firm", e.target.value)} /></Field>
            <Field label="Years of experience"><Input type="number" min="0" value={f.yearsExperience} onChange={(e) => set("yearsExperience", e.target.value)} /></Field>
            <Field label="Country">
              <Select value={f.country} onChange={(e) => setF((x) => ({ ...x, country: e.target.value, city: citiesFor(e.target.value)[0] }))}>
                {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="City">
              <Select value={f.city} onChange={(e) => set("city", e.target.value)}>
                {citiesFor(f.country).map((c) => <option key={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Regulator" hint="e.g. SRA, GMC, ICAEW, BACP"><Input value={f.regulator} onChange={(e) => set("regulator", e.target.value)} /></Field>
            <Field label="Registration number"><Input value={f.registrationNumber} onChange={(e) => set("registrationNumber", e.target.value)} /></Field>
          </div>
          <Field label="Specialisms" hint="Separate with commas."><Input value={f.specialisms} onChange={(e) => set("specialisms", e.target.value)} placeholder="e.g. Spouse visas, Appeals" /></Field>
          <Field label="Languages" hint="Separate with commas."><Input value={f.languages} onChange={(e) => set("languages", e.target.value)} /></Field>
          <Field label="About you"><Textarea rows={3} value={f.bio} onChange={(e) => set("bio", e.target.value)} placeholder="A short introduction members will see." /></Field>

          <div className="rounded-2xl bg-[#f5f8f6] p-4 ring-1 ring-green-dark/[0.05]">
            <p className="text-sm font-semibold text-charcoal">Your fees</p>
            <p className="mt-0.5 text-xs text-muted">Members pay less through Diaspora Connect than they would outside it.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Field label="Usual price (£)"><Input type="number" min="0" value={f.standardFee} onChange={(e) => set("standardFee", e.target.value)} /></Field>
              <Field label="Diaspora Connect price (£)"><Input type="number" min="0" value={f.platformFee} onChange={(e) => set("platformFee", e.target.value)} /></Field>
              <Field label="Charged"><Input value={f.feeUnit} onChange={(e) => set("feeUnit", e.target.value)} /></Field>
            </div>
            {split && (
              <p className="mt-2 text-xs text-muted">
                You receive <strong className="text-charcoal">£{split.payout.toFixed(2)}</strong> per booking after the {feePercent}% Diaspora Connect service fee (£{split.fee.toFixed(2)}).
              </p>
            )}
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-gold/10 px-3.5 py-3 text-sm text-charcoal ring-1 ring-gold/25">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 flex-shrink-0 accent-[#0a4d36]" />
            <span>
              I'll take on at least <strong>{proBonoPerYear} pro bono (free) cases a year</strong> for members who can't afford to pay, when I'm able to.
            </span>
          </label>

          {backendEnabled && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Password" hint="At least 8 characters."><PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="Choose a password" /></Field>
              <Field label="Confirm password"><PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" placeholder="Type it again" /></Field>
            </div>
          )}
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? "Creating your profile…" : "Join Diaspora Connect"}</button>
        </form>
      )}
    </AuthLayout>
  );
}
