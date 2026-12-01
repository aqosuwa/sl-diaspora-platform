import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import { Field } from "../../components/FormField";
import AuthLayout, { PasswordInput, Notice } from "../../components/AuthLayout";

const SIDE = {
  eyebrow: "Account",
  headline: "Set a new password",
  body: "Choose a password you don't use anywhere else. You'll use it to sign in from now on.",
  points: [
    { icon: "lock", text: "At least 8 characters" },
    { icon: "shieldCheck", text: "Mix words, numbers and symbols" },
    { icon: "key", text: "Never share it with anyone, including staff" },
  ],
};

export default function ResetPassword() {
  const { actions, recovering, currentMember, currentStaff, commissionStaff } = useApp();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Choose a password of at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    try {
      const res = await actions.setNewPassword(password);
      if (res.error) setError(res.error);
      else setDone(true);
    } finally {
      setBusy(false);
    }
  }

  const home = currentMember ? "/dashboard" : currentStaff ? "/master" : commissionStaff ? "/admin" : "/login";

  return (
    <AuthLayout side={SIDE} eyebrow="Password reset" title="Choose a new password">
      {done ? (
        <div>
          <Notice title="Password updated">You're signed in with your new password.</Notice>
          <button type="button" onClick={() => navigate(home)} className="btn-primary mt-5 w-full">Continue</button>
        </div>
      ) : !recovering ? (
        <Notice title="This link has expired or was already used">
          Ask for a new one from the <Link to="/login" className="font-semibold text-green hover:underline">log in page</Link> using
          &ldquo;Forgot your password?&rdquo;. Open the link on the same device you asked from.
        </Notice>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="New password" hint="At least 8 characters.">
            <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="Choose a password" />
          </Field>
          <Field label="Confirm new password">
            <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" placeholder="Type it again" />
          </Field>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? "Saving…" : "Save new password"}</button>
        </form>
      )}
    </AuthLayout>
  );
}
