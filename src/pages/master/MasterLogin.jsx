import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import { Field, Input } from "../../components/FormField";
import AuthLayout, { QuickPick, SideCard } from "../../components/AuthLayout";
import StaffAuthForm from "../../components/StaffAuthForm";
import { SECTIONS, ROLES } from "../../data/master";

export default function MasterLogin() {
  const { state, actions, backendEnabled } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function enter(addr) {
    const s = actions.loginStaff(addr);
    if (!s) {
      setError("No active master console account uses that email. Commission staff sign in at /admin.");
      return;
    }
    const first = SECTIONS.find((x) => ROLES[s.role].includes(x.key));
    navigate(first ? first.to : "/master");
  }

  const members = state.members.filter((m) => m.status !== "removed").length;
  const flagged = (state.chatMessages || []).filter((m) => m.flagged && m.modStatus === "open").length;

  const side = {
    eyebrow: "Master admin",
    headline: "Run the platform with confidence",
    body: "Manage members, check IDs, moderate chats and keep the site content and broadcasts up to date.",
    points: [
      { icon: "users", text: "Members, ID verification and roles" },
      { icon: "chat", text: "Chat moderation and member reports" },
      { icon: "list", text: "Every admin action recorded in the audit log" },
    ],
    // Counts need staff access, so the card only shows in local mode.
    card: backendEnabled ? null : (
      <SideCard label="Platform today" value={`${members} members`}>
        <span className="rounded-full bg-gold/15 px-2.5 py-1 text-[11px] font-semibold text-gold ring-1 ring-gold/25">
          {flagged} flagged
        </span>
      </SideCard>
    ),
  };

  return (
    <AuthLayout
      side={side}
      icon="key"
      eyebrow="Staff only"
      title="Master admin"
      sub="Sign in with your staff email to manage members, content and moderation."
      footer={
        <>
          Commission staff?{" "}
          <Link to="/admin/login" className="font-semibold text-green hover:underline">Commission desk sign in</Link>
        </>
      }
    >
      {backendEnabled ? (
        <StaffAuthForm
          area="master"
          emailPlaceholder="name@slhc-diaspora.org"
          onSignedIn={(identity) => {
            const first = SECTIONS.find((x) => (ROLES[identity?.staffRole] || []).includes(x.key));
            navigate(first ? first.to : "/master");
          }}
        />
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              enter(email);
            }}
            className="space-y-4"
          >
            <Field label="Staff email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@slhc-diaspora.org" />
            </Field>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button type="submit" className="btn-primary w-full">Sign in</button>
          </form>

          <QuickPick
            sub="Continue as a staff account."
            items={state.staff
              .filter((s) => s.active && s.area !== "commission")
              .map((s) => ({ key: s.id, name: s.name, sub: s.email, meta: s.role, onClick: () => enter(s.email) }))}
          />
        </>
      )}
    </AuthLayout>
  );
}
