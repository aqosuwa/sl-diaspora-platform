import { useApp } from "../../context/AppContext";
import { categoryLabel } from "../../lib/referrals";
import PageHeader from "../../components/PageHeader";
import Card from "../../components/Card";
import EmptyState from "../../components/EmptyState";
import StatusPill from "../../components/StatusPill";
import { Avatar } from "../../components/ProfessionalCard";
import { useProData } from "./ProRequests";

export default function ProClients() {
  const { actions } = useApp();
  const { pro, views } = useProData();
  if (!pro) return null;
  const clients = views.filter((v) => v.matchedToMe);
  const earned = clients.reduce((n, v) => n + (v.payment?.payout || 0), 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader
        icon="users"
        eyebrow="Professional"
        title="Your clients"
        sub={`Members who chose you.${earned > 0 ? ` £${earned.toFixed(2)} earned through Diaspora Connect so far.` : ""}`}
      />
      <div className="mt-4 space-y-3">
        {clients.length === 0 ? (
          <EmptyState title="No clients yet" body="When a member chooses your offer, their contact details appear here." />
        ) : (
          clients.map((v) => (
            <Card key={v.id}>
              <div className="flex flex-wrap items-start gap-3">
                <Avatar id={v.id} name={v.client?.fullName} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-charcoal">{v.client?.fullName || "Member"}</p>
                  <p className="text-xs text-muted">
                    {categoryLabel(v)} · {v.client?.city || v.city} · chosen {v.matchedAt ? new Date(v.matchedAt).toLocaleDateString("en-GB") : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {v.client?.email && <a href={`mailto:${v.client.email}`} className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-green hover:bg-green-50">{v.client.email}</a>}
                    {v.client?.phone && <a href={`tel:${v.client.phone.replace(/\s+/g, "")}`} className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-green hover:bg-green-50">{v.client.phone}</a>}
                  </div>
                </div>
                <div className="text-right">
                  <StatusPill status={v.status} />
                  <p className="mt-2 text-sm font-semibold text-charcoal">
                    {v.proBono ? "Pro bono" : v.payment ? `You receive £${Number(v.payment.payout).toFixed(2)}` : ""}
                  </p>
                  {v.payment && <p className="text-[11px] text-muted">Member paid £{Number(v.payment.amount).toFixed(2)}</p>}
                </div>
              </div>
              <p className="mt-3 rounded-xl bg-cream px-3.5 py-2.5 text-sm text-charcoal">&ldquo;{v.description}&rdquo;</p>
              {v.status === "Matched" && (
                <button onClick={() => actions.completeReferral(v.id, true)} className="btn-secondary mt-3 !w-auto !py-2">
                  Mark as completed
                </button>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
