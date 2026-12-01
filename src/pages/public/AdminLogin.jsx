import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import { Field, Input } from "../../components/FormField";
import AuthLayout, { QuickPick, SideCard } from "../../components/AuthLayout";
import StaffAuthForm from "../../components/StaffAuthForm";

export default function AdminLogin() {
  const { state, actions, backendEnabled } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function enter(addr) {
    const s = actions.loginCommission(addr);
    if (!s) {
      setError("No active Commission staff account uses that email.");
      return;
    }
    navigate("/admin");
  }

  const newCases = state.consularCases.filter((c) => c.status === "Submitted").length;
  const pending = state.members.filter((m) => m.verificationStatus === "pending" && m.status !== "removed").length;

  const side = {
    eyebrow: "Commission desk",
    headline: "Casework for the diaspora, in one place",
    body: "Review consular applications, verify members and match confidential referrals to trusted professionals.",
    points: [
      { icon: "passport", text: "Progress passport, ID, visa and travel cases" },
      { icon: "idcard", text: "Verify member and professional accounts" },
      { icon: "lock", text: "Referrals stay between the member and caseworkers" },
    ],
    // Counts need staff access, so the card only shows in local mode.
    card: backendEnabled ? null : (
      <SideCard label="Waiting for the desk" value={`${newCases + pending} items`}>
        <span className="text-right text-[11px] leading-snug text-white/60">
          {newCases} new cases
          <br />
          {pending} verifications
        </span>
      </SideCard>
    ),
  };

  return (
    <AuthLayout
      side={side}
      icon="passport"
      eyebrow="Staff only"
      title="Commission staff sign in"
      sub="For Sierra Leone High Commission, UK caseworkers handling consular cases and referrals."
      footer={
        <>
          Not Commission staff?{" "}
          <Link to="/login" className="font-semibold text-green hover:underline">Member login</Link>
        </>
      }
    >
      {backendEnabled ? (
        <StaffAuthForm area="commission" emailPlaceholder="name@slhc.gov.sl" onSignedIn={() => navigate("/admin")} />
      ) : (
        <>
          <form onSubmit={(e) => { e.preventDefault(); enter(email); }} className="space-y-4">
            <Field label="Work email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@slhc.gov.sl" />
            </Field>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button type="submit" className="btn-primary w-full">Sign in</button>
          </form>

          <QuickPick
            sub="Continue as a Commission staff account."
            items={state.staff
              .filter((s) => s.area === "commission" && s.active)
              .map((s) => ({ key: s.id, name: s.name, sub: s.email, meta: s.role, onClick: () => enter(s.email) }))}
          />
        </>
      )}
    </AuthLayout>
  );
}
