import { useState } from "react";
import { useApp } from "../context/AppContext";
import { Field, Input } from "./FormField";
import { PasswordInput, Notice } from "./AuthLayout";

// Staff sign-in with the backend: sign in, set a password the first time, or
// reset a forgotten one. area: "commission" | "master".
export default function StaffAuthForm({ area, emailPlaceholder, onSignedIn }) {
  const { actions } = useApp();
  const [mode, setMode] = useState("signin"); // signin | setup | forgot
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  function switchTo(m) {
    setMode(m);
    setError("");
    setDone("");
    setPassword("");
    setConfirm("");
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!email.trim()) return setError("Enter your work email.");
    if (mode !== "forgot" && !password) return setError("Enter your password.");
    if (mode === "setup" && password.length < 8) return setError("Choose a password of at least 8 characters.");
    if (mode === "setup" && password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    try {
      if (mode === "signin") {
        const res = await actions.signIn(email, password, area);
        if (res.error) setError(res.error);
        else onSignedIn(res.identity);
      } else if (mode === "setup") {
        const res = await actions.signUpStaff(email, password);
        if (res.error) setError(res.error);
        else if (res.signedIn) {
          const again = await actions.signIn(email, password, area);
          if (again.error) setError(again.error);
          else onSignedIn(again.identity);
        } else setDone("We've sent you an email. Open the link in it to confirm your address, then sign in here.");
      } else {
        const res = await actions.requestPasswordReset(email);
        if (res.error) setError(res.error);
        else setDone("If that email belongs to a staff account, a link to set a new password is on its way.");
      }
    } finally {
      setBusy(false);
    }
  }

  const titles = {
    signin: null,
    setup: "First time here? Set your password using the work email a master admin added for you.",
    forgot: "Enter your work email and we'll send you a link to set a new password.",
  };

  return (
    <div>
      {titles[mode] && <p className="mb-4 rounded-2xl bg-[#f5f8f6] px-4 py-3 text-sm text-charcoal">{titles[mode]}</p>}
      {done ? (
        <Notice title="Check your email">{done}</Notice>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Work email">
            <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={emailPlaceholder} />
          </Field>
          {mode !== "forgot" && (
            <Field label={mode === "setup" ? "Choose a password" : "Password"}>
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "setup" ? "new-password" : "current-password"}
                placeholder={mode === "setup" ? "At least 8 characters" : "Your password"}
              />
            </Field>
          )}
          {mode === "setup" && (
            <Field label="Confirm password">
              <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" placeholder="Type it again" />
            </Field>
          )}
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "setup" ? "Set password and sign in" : "Send reset link"}
          </button>
        </form>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
        {mode === "signin" ? (
          <>
            <button type="button" onClick={() => switchTo("forgot")} className="font-medium text-green hover:underline">
              Forgot password?
            </button>
            <button type="button" onClick={() => switchTo("setup")} className="font-medium text-green hover:underline">
              First time? Set your password
            </button>
          </>
        ) : (
          <button type="button" onClick={() => switchTo("signin")} className="font-medium text-green hover:underline">
            ← Back to sign in
          </button>
        )}
      </div>
    </div>
  );
}
