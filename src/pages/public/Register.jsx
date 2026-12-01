import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import { UK_CITIES } from "../../data/seed";
import { Field, Input, Select } from "../../components/FormField";
import AuthLayout, { SideCard, PasswordInput, Notice } from "../../components/AuthLayout";

const SIDE = {
  eyebrow: "Join the community",
  headline: "One account for everything the Commission offers",
  body: "Register once to apply for documents online, request confidential referrals and connect with Sierra Leoneans across the UK.",
  points: [
    { icon: "check", text: "Free to join for Sierra Leoneans in the UK" },
    { icon: "idcard", text: "Verified by Commission caseworkers" },
    { icon: "lock", text: "Your details are only seen by Commission staff" },
  ],
  card: (
    <SideCard label="Pay the way that works for you" value="4 ways">
      <span className="flex -space-x-1.5" aria-hidden="true">
        {["#ff7900", "#7b2d8e", "#1a1f71", "#0a4d36"].map((c) => (
          <span key={c} className="h-6 w-6 rounded-full ring-2 ring-[#06301f]" style={{ background: c }} />
        ))}
      </span>
    </SideCard>
  ),
};

export default function Register() {
  const { actions, state, backendEnabled } = useApp();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    city: UK_CITIES[0],
    isYouth: false,
    idRef: "",
  });
  const [error, setError] = useState("");

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!form.fullName || !form.email || !form.idRef) {
      setError("Please fill in your full name, email, and ID reference.");
      return;
    }
    if (backendEnabled) {
      if (password.length < 8) return setError("Choose a password of at least 8 characters.");
      if (password !== confirm) return setError("The two passwords don't match.");
      setBusy(true);
      try {
        const res = await actions.signUpMember(form, password);
        if (res.error) setError(res.error);
        else if (res.signedIn) navigate("/dashboard");
        else setSentTo(form.email.trim());
      } finally {
        setBusy(false);
      }
      return;
    }
    const exists = state.members.some((m) => m.email.toLowerCase() === form.email.toLowerCase());
    if (exists) {
      setError("An account with this email already exists. Try logging in instead.");
      return;
    }
    actions.registerMember(form);
    navigate("/dashboard");
  }

  return (
    <AuthLayout
      side={SIDE}
      eyebrow="Create your account"
      title="Join the platform"
      sub={
        <>
          Register as a member of the Sierra Leonean diaspora community in the UK. Your account starts as{" "}
          <span className="font-medium text-charcoal">pending verification</span>.
        </>
      }
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-green hover:underline">Log in</Link>
        </>
      }
    >
      {sentTo ? (
        <Notice title="Check your email to finish">
          We've sent a confirmation link to <strong>{sentTo}</strong>. Open it on this device to activate your account, then log in.
          Can't see it? Check your spam or junk folder.
        </Notice>
      ) : (
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Full name">
          <Input value={form.fullName} onChange={(e) => update("fullName", e.target.value)} placeholder="e.g. Aminata Kamara" />
        </Field>
        <Field label="Email address">
          <Input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="you@example.com" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone number">
            <Input value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder="+44 7700 900000" />
          </Field>
          <Field label="UK city">
            <Select value={form.city} onChange={(e) => update("city", e.target.value)}>
              {UK_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Sierra Leonean passport or ID reference" hint="Used by caseworkers to verify your identity.">
          <Input value={form.idRef} onChange={(e) => update("idRef", e.target.value)} placeholder="SL-PASS-000000" />
        </Field>
        {backendEnabled && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Password" hint="At least 8 characters.">
              <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="Choose a password" />
            </Field>
            <Field label="Confirm password">
              <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" placeholder="Type it again" />
            </Field>
          </div>
        )}
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-[#f5f8f6] px-3.5 py-3 text-sm text-charcoal ring-1 ring-green-dark/[0.05] transition hover:bg-green-50">
          <input
            type="checkbox"
            checked={form.isYouth}
            onChange={(e) => update("isYouth", e.target.checked)}
            className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-black/20 accent-[#0a4d36]"
          />
          <span>
            <span className="font-medium">Add me to Youth Connection</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted">
              For members under 30 and second-generation Sierra Leoneans growing up in the UK. You&rsquo;ll get the youth board,
              the youth group chat, mentoring and youth events. You can change this later.
            </span>
          </span>
        </label>

        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? "Creating your account…" : "Create account"}</button>
      </form>
      )}
    </AuthLayout>
  );
}
