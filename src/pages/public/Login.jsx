import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import { Field, Input } from "../../components/FormField";
import AuthLayout, { QuickPick, SideCard, PasswordInput, Notice } from "../../components/AuthLayout";

const SIDE = {
  eyebrow: "Members",
  headline: "Your High Commission, a few taps away",
  body: "Apply for passports and ID cards, pay the fee and follow every step, without the trip to the High Commission.",
  points: [
    { icon: "passport", text: "Passports, ID renewals, visas and travel certificates" },
    { icon: "shieldCheck", text: "Confidential referrals to verified professionals" },
    { icon: "chat", text: "Jobs, businesses, events and community chat" },
  ],
  card: (
    <SideCard label="Passport renewal · PSP-2026-4821" value="Processing">
      <span className="flex gap-1" aria-hidden="true">
        <span className="h-1.5 w-6 rounded-full bg-gold" />
        <span className="h-1.5 w-6 rounded-full bg-gold" />
        <span className="h-1.5 w-6 rounded-full bg-gold" />
        <span className="h-1.5 w-6 rounded-full bg-white/20" />
      </span>
    </SideCard>
  ),
};

// Email and password sign-in, with a forgotten-password option.
function BackendLogin({ onSignedIn }) {
  const { actions } = useApp();
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!email.trim()) return setError("Enter your email address.");
    if (!forgot && !password) return setError("Enter your password.");
    setBusy(true);
    try {
      if (forgot) {
        const res = await actions.requestPasswordReset(email);
        if (res.error) setError(res.error);
        else setSent(true);
      } else {
        const res = await actions.signIn(email, password, "member");
        if (res.error) setError(res.error);
        else onSignedIn();
      }
    } finally {
      setBusy(false);
    }
  }

  if (sent)
    return (
      <div>
        <Notice title="Check your email">
          If an account uses <strong>{email}</strong>, we've sent a link to set a new password. It can take a minute to arrive.
        </Notice>
        <button type="button" onClick={() => { setSent(false); setForgot(false); }} className="mt-5 text-sm font-medium text-green hover:underline">
          ← Back to log in
        </button>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-4">
      {forgot && (
        <p className="rounded-2xl bg-[#f5f8f6] px-4 py-3 text-sm text-charcoal">Enter the email you registered with and we'll send you a link to set a new password.</p>
      )}
      <Field label="Email address">
        <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </Field>
      {!forgot && (
        <Field label="Password">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
      )}
      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy ? "Please wait…" : forgot ? "Send reset link" : "Log in"}
      </button>
      <button type="button" onClick={() => { setForgot((f) => !f); setError(""); }} className="text-sm font-medium text-green hover:underline">
        {forgot ? "← Back to log in" : "Forgot your password?"}
      </button>
    </form>
  );
}

export default function Login() {
  const { actions, state, backendEnabled } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    const found = actions.login(email);
    if (found && (found.status === "suspended" || found.status === "removed")) {
      setError(
        found.status === "suspended"
          ? "This account is suspended. Contact the High Commission to appeal."
          : "This account has been removed. Contact the High Commission if you think this is a mistake."
      );
      return;
    }
    if (!found) {
      setError("No account found with that email. Check the address, or register a new account.");
      return;
    }
    navigate("/dashboard");
  }

  function quickLogin(memberEmail) {
    const f = actions.login(memberEmail);
    if (f && (f.status === "suspended" || f.status === "removed")) {
      setError(f.status === "suspended" ? "This account is suspended. Contact the High Commission to appeal." : "This account has been removed.");
      return;
    }
    navigate("/dashboard");
  }

  return (
    <AuthLayout
      side={SIDE}
      eyebrow="Member sign in"
      title="Welcome back"
      sub={backendEnabled ? "Log in with the email and password you registered with." : "Log in with the email you registered with."}
      footer={
        <>
          New here?{" "}
          <Link to="/register" className="font-semibold text-green hover:underline">Create an account</Link>
        </>
      }
    >
      {backendEnabled ? (
        <BackendLogin onSignedIn={() => navigate("/dashboard")} />
      ) : (
        <>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email address">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button type="submit" className="btn-primary w-full">Log in</button>
      </form>

      <QuickPick
        sub="Continue as an existing member."
        items={state.members
          .filter((m) => m.status !== "removed")
          .map((m) => ({
            key: m.id,
            name: m.fullName,
            sub: m.city,
            meta: m.status === "suspended" ? "suspended" : m.verificationStatus,
            onClick: () => quickLogin(m.email),
          }))}
      />
        </>
      )}
    </AuthLayout>
  );
}
