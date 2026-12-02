import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import { Field, Input } from "../../components/FormField";
import AuthLayout, { QuickPick, SideCard, PasswordInput, Notice } from "../../components/AuthLayout";

export const PRO_SIDE = {
  eyebrow: "For professionals",
  headline: "Reach clients across the Sierra Leonean diaspora",
  body: "Lawyers, doctors, accountants and therapists receive confidential requests from members, offer to help at a members' price, and give some free help each year.",
  points: [
    { icon: "users", text: "Requests from members in your profession and city" },
    { icon: "shieldCheck", text: "Verified by the High Commission" },
    { icon: "leaf", text: "Pro bono help for members who can't afford it" },
  ],
  card: (
    <SideCard label="New request · Manchester" value="Immigration lawyer">
      <span className="rounded-full bg-gold/15 px-2.5 py-1 text-[11px] font-semibold text-gold ring-1 ring-gold/25">Anonymous</span>
    </SideCard>
  ),
};

export default function ProLogin() {
  const { state, actions, backendEnabled } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!email.trim()) return setError("Enter your email address.");
    if (!backendEnabled) {
      const found = actions.loginProfessional(email);
      if (!found) return setError("No professional profile uses that email. Join below if you're new.");
      return navigate("/pro");
    }
    setBusy(true);
    try {
      if (mode === "forgot") {
        const res = await actions.requestPasswordReset(email);
        if (res.error) setError(res.error);
        else setSent(true);
      } else {
        if (!password) return setError("Enter your password.");
        const res = await actions.signIn(email, password, "professional");
        if (res.error) setError(res.error);
        else navigate("/pro");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      side={PRO_SIDE}
      icon="briefcase"
      eyebrow="Professionals"
      title={mode === "forgot" ? "Reset your password" : "Professional sign in"}
      sub="For verified lawyers, doctors, accountants and other professionals on Diaspora Connect."
      footer={
        <>
          New here? <Link to="/pro/register" className="font-semibold text-green hover:underline">Join as a professional</Link>
          <span className="mx-2 text-muted/60">·</span>
          Looking for help? <Link to="/login" className="font-semibold text-green hover:underline">Member login</Link>
        </>
      }
    >
      {sent ? (
        <Notice title="Check your email">If a professional account uses {email}, a link to set a new password is on its way.</Notice>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email address">
            <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourpractice.co.uk" />
          </Field>
          {backendEnabled && mode === "signin" && (
            <Field label="Password">
              <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          )}
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? "Please wait…" : mode === "forgot" ? "Send reset link" : "Sign in"}
          </button>
          {backendEnabled && (
            <button type="button" onClick={() => { setMode(mode === "forgot" ? "signin" : "forgot"); setError(""); }} className="text-sm font-medium text-green hover:underline">
              {mode === "forgot" ? "← Back to sign in" : "Forgot password?"}
            </button>
          )}
        </form>
      )}

      {!backendEnabled && (
        <QuickPick
          sub="Continue as a professional."
          items={(state.professionals || []).map((p) => ({
            key: p.id,
            name: p.fullName,
            sub: `${p.category} · ${p.city}`,
            meta: p.verificationStatus,
            onClick: () => {
              actions.loginProfessional(p.email);
              navigate("/pro");
            },
          }))}
        />
      )}
    </AuthLayout>
  );
}
