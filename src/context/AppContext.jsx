import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { backendEnabled, supabase, siteUrl } from "../lib/supabase";
import { fetchIdentity, loadCollections, pushChanges, subscribe, applyChange, referralRpc, fetchProfessionalReferrals } from "../lib/remote";
import { matchingProfessionals, proBonoUsedFor, settingsFrom, feeSplit, referralError, categoryNoun } from "../lib/referrals";
import { TABLES } from "../lib/tables";
import {
  seedMembers,
  seedProfessionals,
  seedJobs,
  seedBusinesses,
  seedConsularCases,
  seedReferrals,
  seedEvents,
  seedNews,
  seedYouthPosts,
} from "../data/seed";
import { makeId, makeCaseRef } from "../lib/id";
import {
  seedStaff,
  seedSiteSettings,
  seedChatMessages,
  seedReports,
  extraMembers,
  ROLES,
  areaOfRole,
  matchBanned,
} from "../data/master";

const STORAGE_KEY = "sl-diaspora-platform-state-v1";

const CASE_PREFIX = {
  "New Passport Application": "NPP",
  "Passport Renewal": "PSP",
  "National ID Renewal": "NID",
  "Visa Application": "VSA",
  "Emergency Travel Certificate": "ETC",
  "Police Clearance Certificate": "PCC",
  "Birth Certificate": "BRC",
  "Medical Report": "MED",
  "Driving Licence": "DRV",
};

// Older saved states predate the master admin; fill in whatever is missing.
function withMasterDefaults(st) {
  const out = { ...st };
  if (out.staff && !out.staff.some((s) => s.area === "commission")) {
    out.staff = [
      ...out.staff.map((s) => ({ ...s, area: s.area || areaOfRole(s.role) })),
      ...seedStaff.filter((s) => s.area === "commission"),
    ];
  }
  if (!out.staff) {
    out.staff = seedStaff;
    const have = new Set(out.members.map((m) => m.id));
    out.members = [...out.members, ...extraMembers.filter((m) => !have.has(m.id))];
  }
  if (!out.siteSettings) out.siteSettings = seedSiteSettings;
  if (!out.chatMessages) out.chatMessages = seedChatMessages;
  if (!out.reports) out.reports = seedReports;
  if (!out.auditLog) out.auditLog = [];
  if (!out.broadcasts) out.broadcasts = [];
  if (!out.alerts) out.alerts = [];
  if (!out.jobApplications) out.jobApplications = [];
  if (!out.youthPosts) out.youthPosts = seedYouthPosts;
  // Bring saved professionals up to date with the fuller profiles (fees,
  // regulator, languages), keeping decisions already made about them.
  const savedPros = new Map((out.professionals || []).map((x) => [x.id, x]));
  out.professionals = [
    ...(out.professionals || []).map((x) => {
      const seed = seedProfessionals.find((s) => s.id === x.id);
      return seed && !x.platformFee ? { ...seed, verificationStatus: x.verificationStatus, availability: x.availability } : x;
    }),
    ...seedProfessionals.filter((s) => !savedPros.has(s.id)),
  ];
  out.session = { staffId: null, ...out.session };
  return out;
}

function loadInitialState() {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) return withMasterDefaults(JSON.parse(raw));
    } catch {
      // fall through to seed
    }
  }
  return withMasterDefaults({
    members: seedMembers,
    professionals: seedProfessionals,
    jobs: seedJobs.map((j) => ({ ...j, applicants: [] })),
    businesses: seedBusinesses,
    consularCases: seedConsularCases,
    referrals: seedReferrals,
    events: seedEvents,
    news: seedNews,
    youthPosts: seedYouthPosts,
    session: { memberId: null, isAdmin: false, staffId: null },
  });
}

// ---------- backend mode (Supabase) ----------

const SIGNED_OUT = { memberId: null, isAdmin: false, staffId: null };

// Empty lists until the database has been read.
function emptyState() {
  const out = { siteSettings: seedSiteSettings, session: SIGNED_OUT };
  TABLES.forEach((t) => {
    out[t.key] = [];
  });
  return out;
}

// The parts of state that are saved to the database (same object references).
function pickSaved(st) {
  const out = { siteSettings: st.siteSettings };
  TABLES.forEach((t) => {
    out[t.key] = st[t.key];
  });
  return out;
}

function sessionFor(identity) {
  if (identity?.staffId) {
    return identity.staffArea === "commission"
      ? { memberId: null, isAdmin: true, staffId: null, commissionId: identity.staffId }
      : { memberId: null, isAdmin: identity.staffRole === "Master admin", staffId: identity.staffId };
  }
  if (identity?.memberId) return { memberId: identity.memberId, isAdmin: false, staffId: null };
  if (identity?.professionalId) return { memberId: null, isAdmin: false, staffId: null, professionalId: identity.professionalId };
  return SIGNED_OUT;
}

function friendlyAuthError(error) {
  const msg = error?.message || String(error || "");
  if (/invalid login credentials/i.test(msg)) return "That email and password don't match. Check them and try again.";
  if (/email not confirmed/i.test(msg)) return "Please confirm your email first. We sent you a link when you registered.";
  if (/STAFF_NOT_INVITED|database error saving new user/i.test(msg))
    return "This email hasn't been added as a staff account yet. Ask a master admin to add you first.";
  if (/rate limit|too many/i.test(msg)) return "Too many attempts. Please wait a minute and try again.";
  if (/password should be|weak password/i.test(msg)) return "Choose a longer password: at least 8 characters.";
  if (/failed to fetch|network/i.test(msg)) return "We couldn't reach the server. Check your connection and try again.";
  return msg || "Something went wrong. Please try again.";
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const remote = backendEnabled;
  const [state, setState] = useState(() => (remote ? emptyState() : loadInitialState()));
  const [ready, setReady] = useState(!remote);
  const [syncError, setSyncError] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [who, setWho] = useState("");
  const saved = useRef(null); // last state known to match the database
  const identityRef = useRef(null);
  const loadRef = useRef(null);

  // Local mode: keep everything in this browser.
  useEffect(() => {
    if (remote) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage full or unavailable: carry on in memory
    }
  }, [state, remote]);

  // Backend mode: read everything this person may see.
  const loadAll = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const identity = data.session ? await fetchIdentity() : null;
    const signedIn = identity && (identity.memberId || identity.staffId || identity.professionalId);
    const { _errors, ...collections } = await loadCollections(signedIn ? identity : null);
    if (_errors?.length) setSyncError("Some information couldn't be loaded. Refresh the page to try again.");
    identityRef.current = identity;
    setState((prev) => {
      const next = {
        ...prev,
        ...collections,
        siteSettings: collections.siteSettings || prev.siteSettings,
        session: sessionFor(identity),
      };
      saved.current = pickSaved(next);
      return next;
    });
    setWho(`${identity?.memberId || ""}|${identity?.staffId || ""}|${identity?.professionalId || ""}`);
    setReady(true);
    return identity;
  }, []);

  useEffect(() => {
    loadRef.current = loadAll;
  }, [loadAll]);

  useEffect(() => {
    if (!remote) return undefined;
    loadRef.current().catch((e) => {
      console.error(e);
      setSyncError("We couldn't load your data. Check your connection and refresh the page.");
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      // Run outside the auth callback, as Supabase recommends.
      if (event === "SIGNED_OUT") setTimeout(() => loadRef.current().catch(console.error), 0);
    });
    // Tidy the ?code= left by email links once the session is set.
    if (window.location.search.includes("code=")) {
      supabase.auth.getSession().then(() => {
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.hash || "#/"}`);
      });
    }
    return () => sub.subscription.unsubscribe();
  }, [remote]);

  // Backend mode: save whatever changed.
  useEffect(() => {
    if (!remote || !saved.current) return;
    const prev = saved.current;
    const next = pickSaved(state);
    saved.current = next;
    const id = identityRef.current;
    if (!id || !(id.memberId || id.staffId || id.professionalId)) return;
    pushChanges(prev, next, { memberId: id.memberId, isStaff: !!id.staffId, professionalId: id.professionalId }).catch((e) => {
      console.error(e);
      setSyncError(
        /cannot post in community chat/i.test(e?.message || "")
          ? "You can't post in community chat at the moment."
          : "We couldn't save your last change. Your data has been reloaded; please try again."
      );
      loadRef.current().catch(console.error);
    });
  }, [state, remote]);

  // Backend mode: live updates from other people.
  useEffect(() => {
    if (!remote || !who) return undefined;
    return subscribe((key, change) => {
      setState((prev) => {
        if (change.type === "settings") {
          if (saved.current) saved.current = { ...saved.current, siteSettings: change.item };
          return { ...prev, siteSettings: change.item };
        }
        const list = applyChange(prev[key], change);
        if (saved.current) saved.current = { ...saved.current, [key]: list };
        return { ...prev, [key]: list };
      });
    });
  }, [remote, who]);

  const actions = useMemo(() => {
    const update = (key, updater) =>
      setState((prev) => ({ ...prev, [key]: updater(prev[key]) }));

    // State change + an optional audit entry (string, or fn(prevState) -> string).
    const mutate = (fn, audit) =>
      setState((prev) => {
        const next = fn(prev);
        if (!audit) return next;
        const staff = (prev.staff || []).find((s) => s.id === prev.session.staffId);
        const text = typeof audit === "function" ? audit(prev) : audit;
        return {
          ...next,
          auditLog: [
            {
              id: makeId("au"),
              at: new Date().toISOString(),
              actor: staff?.name || "Commission admin",
              role: staff?.role || "Admin",
              action: text,
            },
            ...(next.auditLog || []),
          ].slice(0, 500),
        };
      });

    // Professionals see referrals through the database functions; reload their view.
    const refreshPro = async () => {
      if (!backendEnabled) return;
      const list = await fetchProfessionalReferrals();
      setState((prev) => {
        if (saved.current) saved.current = { ...saved.current, referrals: list };
        return { ...prev, referrals: list };
      });
    };

    const endSession = () => {
      setState((prev) => ({ ...prev, session: SIGNED_OUT }));
      if (backendEnabled) supabase.auth.signOut().catch(console.error);
    };

    return {
      // ---------- auth with the backend (email and password) ----------
      // area: "member" | "commission" | "master" — which sign-in page was used.
      async signIn(email, password, area = "member") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return { error: friendlyAuthError(error) };
        const identity = await loadRef.current();
        const wrongPlace =
          area === "member"
            ? !identity?.memberId
            : area === "professional"
            ? !identity?.professionalId
            : area === "commission"
            ? !(identity?.staffId && (identity.staffArea === "commission" || identity.staffRole === "Master admin"))
            : !(identity?.staffId && identity.staffArea !== "commission");
        if (wrongPlace) {
          await supabase.auth.signOut();
          await loadRef.current();
          const msg =
            area === "professional"
              ? "This isn't a professional account. Members log in on the member page."
              : area === "member"
              ? "This isn't a member account. Staff and professionals have their own sign-in pages."
              : area === "commission"
              ? "This account isn't a Commission staff account."
              : "This account isn't a master console account. Commission staff sign in at the Commission desk.";
          return { error: msg };
        }
        if (area === "member" && ["suspended", "removed"].includes(identity.memberStatus)) {
          await supabase.auth.signOut();
          await loadRef.current();
          return {
            error:
              identity.memberStatus === "suspended"
                ? "This account is suspended. Contact the High Commission to appeal."
                : "This account has been removed. Contact the High Commission if you think this is a mistake.",
          };
        }
        if (area === "master") mutate((p) => p, "Signed in to the master area");
        return { identity };
      },
      async signUpMember(form, password) {
        const { data, error } = await supabase.auth.signUp({
          email: form.email.trim(),
          password,
          options: {
            emailRedirectTo: siteUrl(),
            data: {
              kind: "member",
              fullName: form.fullName,
              city: form.city,
              phone: form.phone,
              isYouth: !!form.isYouth,
              idRef: form.idRef,
            },
          },
        });
        if (error) return { error: friendlyAuthError(error) };
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0)
          return { error: "An account with this email already exists. Try logging in instead." };
        if (data.session) {
          await loadRef.current();
          return { signedIn: true };
        }
        return { needsConfirmation: true };
      },
      async signUpProfessional(form, password) {
        const { email, ...profile } = form;
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: siteUrl(), data: { kind: "professional", ...profile } },
        });
        if (error) return { error: friendlyAuthError(error) };
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0)
          return { error: "An account with this email already exists. Sign in instead." };
        if (data.session) {
          await loadRef.current();
          return { signedIn: true };
        }
        return { needsConfirmation: true };
      },
      async signUpStaff(email, password) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: siteUrl(), data: { kind: "staff" } },
        });
        if (error) return { error: friendlyAuthError(error) };
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0)
          return { error: "This staff account already has a password. Sign in instead, or reset your password." };
        if (data.session) {
          await loadRef.current();
          return { signedIn: true };
        }
        return { needsConfirmation: true };
      },
      async requestPasswordReset(email) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: siteUrl() });
        return error ? { error: friendlyAuthError(error) } : { ok: true };
      },
      async setNewPassword(password) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) return { error: friendlyAuthError(error) };
        setRecovering(false);
        await loadRef.current();
        return { ok: true };
      },

      // ---------- auth (local mode) ----------
      registerMember(data) {
        const id = makeId("mem");
        const member = {
          id,
          fullName: data.fullName,
          email: data.email,
          city: data.city,
          phone: data.phone,
          isYouth: !!data.isYouth,
          isProfessional: false,
          verificationStatus: "pending",
          joinedAt: new Date().toISOString(),
          idRef: data.idRef,
          idDoc: {
            type: (data.idRef || "").toUpperCase().includes("NID") ? "National ID" : "Passport",
            number: data.idRef,
            nameOnId: data.fullName,
            expiry: "",
            photoClear: true,
          },
        };
        update("members", (list) => [...list, member]);
        setState((prev) => ({ ...prev, session: { memberId: id, isAdmin: false, staffId: null } }));
        return id;
      },
      login(email) {
        let found = null;
        setState((prev) => {
          found = prev.members.find(
            (m) => m.email.toLowerCase() === email.toLowerCase()
          );
          if (!found) return prev;
          if (found.status === "suspended" || found.status === "removed") return prev;
          return { ...prev, session: { memberId: found.id, isAdmin: false, staffId: null } };
        });
        return found;
      },
      logout() {
        endSession();
      },
      loginAdmin() {
        setState((prev) => ({ ...prev, session: { memberId: null, isAdmin: true, staffId: null } }));
      },
      logoutAdmin() {
        endSession();
      },
      loginStaff(email) {
        let found = null;
        setState((prev) => {
          found = prev.staff.find(
            (s) => s.area !== "commission" && s.email.toLowerCase() === email.trim().toLowerCase() && s.active
          );
          if (!found) return prev;
          return {
            ...prev,
            session: { memberId: null, isAdmin: found.role === "Master admin", staffId: found.id },
            auditLog: [
              { id: makeId("au"), at: new Date().toISOString(), actor: found.name, role: found.role, action: "Signed in to the master area" },
              ...(prev.auditLog || []),
            ].slice(0, 500),
          };
        });
        return found;
      },
      loginCommission(email) {
        let found = null;
        setState((prev) => {
          found = prev.staff.find(
            (s) => s.area === "commission" && s.email.toLowerCase() === email.trim().toLowerCase() && s.active
          );
          if (!found) return prev;
          return { ...prev, session: { memberId: null, isAdmin: true, staffId: null, commissionId: found.id } };
        });
        return found;
      },
      logoutStaff() {
        endSession();
      },
      // Local mode: professionals sign in by email.
      loginProfessional(email) {
        let found = null;
        setState((prev) => {
          found = (prev.professionals || []).find((x) => (x.email || "").toLowerCase() === email.trim().toLowerCase());
          if (!found) return prev;
          return { ...prev, session: { memberId: null, isAdmin: false, staffId: null, professionalId: found.id } };
        });
        return found;
      },
      registerProfessional(form) {
        const id = makeId("pro");
        // eslint-disable-next-line no-unused-vars
        const { password, ...profile } = form;
        const pro = { id, ...profile, availability: "available", verificationStatus: "pending", joinedAt: new Date().toISOString() };
        setState((prev) => ({
          ...prev,
          professionals: [...(prev.professionals || []), pro],
          session: { memberId: null, isAdmin: false, staffId: null, professionalId: id },
        }));
        return pro;
      },
      updateProfessionalProfile(proId, patch) {
        update("professionals", (list) => list.map((x) => (x.id === proId ? { ...x, ...patch } : x)));
      },

      // ---------- consular ----------
      submitConsularCase(memberId, { type, notes, details, payment, documents, softCopyConsent, delivery, declaration, speed }) {
        const prefix = CASE_PREFIX[type] || "CASE";
        const newCase = {
          id: makeId("case"),
          memberId,
          type,
          caseRef: makeCaseRef(prefix),
          status: "Submitted",
          submittedAt: new Date().toISOString(),
          notes: notes || "",
          details: details || {},
          payment: payment || null,
          documents: (documents || []).map((d, i) => ({ ...d, id: makeId("doc") })),
          ...(softCopyConsent ? { softCopyConsent } : {}),
          ...(delivery ? { delivery } : {}),
          ...(declaration ? { declaration } : {}),
          ...(speed ? { speed } : {}),
          timeline: [
            {
              status: "Submitted",
              at: new Date().toISOString(),
              note:
                payment && payment.status === "Paid"
                  ? `Application received. Payment of £${payment.amount.toFixed(2)} confirmed (${payment.receiptNo}).`
                  : payment
                  ? "Application received. Awaiting confirmation of your bank transfer."
                  : "Application received and queued for review.",
            },
          ],
        };
        update("consularCases", (list) => [newCase, ...list]);
        return newCase;
      },
      addCaseDocument(caseId, doc) {
        update("consularCases", (list) =>
          list.map((c) =>
            c.id === caseId
              ? {
                  ...c,
                  documents: [...(c.documents || []), { ...doc, id: makeId("doc"), label: doc.label || "Additional document" }],
                  timeline: [
                    ...c.timeline,
                    { status: c.status, at: new Date().toISOString(), note: `Document added: ${doc.name}.` },
                  ],
                }
              : c
          )
        );
      },
      withdrawConsularCase(caseId) {
        update("consularCases", (list) =>
          list.map((c) =>
            c.id === caseId
              ? {
                  ...c,
                  status: "Withdrawn",
                  timeline: [
                    ...c.timeline,
                    {
                      status: "Withdrawn",
                      at: new Date().toISOString(),
                      note:
                        c.payment && c.payment.status === "Paid"
                          ? "Cancelled by you. Application fees are non-refundable."
                          : "Cancelled by you.",
                    },
                  ],
                }
              : c
          )
        );
      },
      confirmPayment(caseId) {
        update("consularCases", (list) =>
          list.map((c) =>
            c.id === caseId && c.payment
              ? {
                  ...c,
                  payment: { ...c.payment, status: "Paid", confirmedAt: new Date().toISOString() },
                  timeline: [
                    ...c.timeline,
                    {
                      status: c.status,
                      at: new Date().toISOString(),
                      note: `Bank transfer received and confirmed (${c.payment.receiptNo}).`,
                    },
                  ],
                }
              : c
          )
        );
      },

      // ---------- referrals ----------
      submitReferral(memberId, { category, otherCategory, country, city, urgency, hardship, description, disclaimerAcceptedAt }) {
        const id = makeId("ref");
        const now = new Date().toISOString();
        setState((prev) => {
          const sentTo = matchingProfessionals(prev.professionals, { category, country, city }).length;
          const where = city || country;
          const referral = {
            id,
            memberId,
            category,
            ...(otherCategory ? { otherCategory } : {}),
            ...(disclaimerAcceptedAt ? { disclaimerAcceptedAt } : {}),
            country,
            city: city || "",
            urgency: urgency || "routine",
            hardship: !!hardship,
            description,
            status: "Open",
            submittedAt: now,
            sentTo,
            offers: [],
            declinedBy: [],
            matchedProfessionalId: null,
            timeline: [
              {
                status: "Open",
                at: now,
                note: sentTo
                  ? `Sent confidentially to ${sentTo} verified ${categoryNoun(category, sentTo)} in ${where}. They see your request without your name.`
                  : "Request received. A caseworker will find a professional for you.",
              },
            ],
          };
          return { ...prev, referrals: [referral, ...prev.referrals] };
        });
        return { id };
      },
      withdrawReferral(id) {
        update("referrals", (list) =>
          list.map((r) =>
            r.id === id
              ? {
                  ...r,
                  status: "Withdrawn",
                  timeline: [...r.timeline, { status: "Withdrawn", at: new Date().toISOString(), note: "Withdrawn by member." }],
                }
              : r
          )
        );
      },

      // ---------- referral marketplace ----------
      // In backend mode these run inside the database (see referralRpc); in
      // local mode the same rules are applied here.
      refreshProfessionalReferrals: refreshPro,
      async offerReferral(referralId, proId, { price, proBono, note, rate, hours }) {
        if (backendEnabled) {
          try {
            await referralRpc.offer(referralId, Number(price) || 0, proBono, note, hours, rate);
            await refreshPro();
            return { ok: true };
          } catch (e) {
            return { error: referralError(e) };
          }
        }
        let error = null;
        setState((prev) => {
          const pro = prev.professionals.find((x) => x.id === proId);
          const { proBonoPerYear } = settingsFrom(prev.siteSettings);
          if (proBono && proBonoUsedFor(proId, prev.referrals) >= proBonoPerYear) {
            error = referralError("PRO_BONO_LIMIT");
            return prev;
          }
          if (!proBono && !(Number(price) > 0)) {
            error = referralError("PRICE_REQUIRED");
            return prev;
          }
          const at = new Date().toISOString();
          const offer = {
            professionalId: proId, at, price: proBono ? 0 : Number(price), proBono: !!proBono, note: note || "", status: "pending",
            ...(!proBono && hours > 0 && rate > 0 ? { hours: Number(hours), rate: Number(rate) } : {}),
            fullName: pro.fullName, firm: pro.firm, city: pro.city, yearsExperience: pro.yearsExperience,
            regulator: pro.regulator, standardFee: pro.standardFee, feeUnit: pro.feeUnit,
          };
          return {
            ...prev,
            referrals: prev.referrals.map((r) =>
              r.id !== referralId
                ? r
                : {
                    ...r,
                    status: "Offers received",
                    offers: [...(r.offers || []).filter((o) => o.professionalId !== proId), offer],
                    declinedBy: (r.declinedBy || []).filter((d) => d !== proId),
                    timeline: [
                      ...r.timeline,
                      { status: "Offers received", at, note: `${pro.fullName} accepted your request${proBono ? " and offered to help pro bono (free)." : ` for £${Number(price).toFixed(2)}.`}` },
                    ],
                  }
            ),
          };
        });
        return error ? { error } : { ok: true };
      },
      async declineReferral(referralId, proId) {
        if (backendEnabled) {
          try {
            await referralRpc.decline(referralId);
            await refreshPro();
            return { ok: true };
          } catch (e) {
            return { error: referralError(e) };
          }
        }
        update("referrals", (list) =>
          list.map((r) => {
            if (r.id !== referralId) return r;
            const offers = (r.offers || []).filter((o) => o.professionalId !== proId);
            return { ...r, offers, declinedBy: [...(r.declinedBy || []), proId], status: offers.length ? "Offers received" : "Open" };
          })
        );
        return { ok: true };
      },
      async chooseOffer(referralId, proId, payment) {
        if (backendEnabled) {
          try {
            const data = await referralRpc.choose(referralId, proId, payment);
            setState((prev) => {
              const referrals = prev.referrals.map((r) => (r.id === referralId ? data : r));
              if (saved.current) saved.current = { ...saved.current, referrals };
              return { ...prev, referrals };
            });
            return { ok: true };
          } catch (e) {
            return { error: referralError(e) };
          }
        }
        let error = null;
        setState((prev) => {
          const r = prev.referrals.find((x) => x.id === referralId);
          const offer = (r?.offers || []).find((o) => o.professionalId === proId && o.status === "pending");
          const pro = prev.professionals.find((x) => x.id === proId);
          const { feePercent, proBonoPerYear } = settingsFrom(prev.siteSettings);
          if (!offer || !pro) {
            error = referralError("OFFER_NOT_FOUND");
            return prev;
          }
          if (offer.proBono && proBonoUsedFor(proId, prev.referrals) >= proBonoPerYear) {
            error = referralError("PRO_BONO_LIMIT");
            return prev;
          }
          if (!offer.proBono && (!payment || Number(payment.amount) !== Number(offer.price))) {
            error = referralError("PAYMENT_REQUIRED");
            return prev;
          }
          const at = new Date().toISOString();
          const split = offer.proBono ? null : feeSplit(offer.price, feePercent);
          return {
            ...prev,
            referrals: prev.referrals.map((x) =>
              x.id !== referralId
                ? x
                : {
                    ...x,
                    status: "Matched",
                    matchedProfessionalId: proId,
                    matchedAt: at,
                    proBono: !!offer.proBono,
                    payment: offer.proBono ? null : { ...payment, serviceFeePercent: feePercent, serviceFee: split.fee, payout: split.payout },
                    offers: x.offers.map((o) => ({ ...o, status: o.professionalId === proId ? "chosen" : "not chosen" })),
                    professionalContact: { fullName: pro.fullName, firm: pro.firm, email: pro.email, phone: pro.phone, city: pro.city },
                    timeline: [
                      ...x.timeline,
                      { status: "Matched", at, note: `You chose ${pro.fullName}${offer.proBono ? " (pro bono)" : ""}. Contact details are now shared with both of you.` },
                    ],
                  }
            ),
          };
        });
        return error ? { error } : { ok: true };
      },
      async completeReferral(referralId, byProfessional) {
        if (backendEnabled) {
          try {
            const data = await referralRpc.complete(referralId);
            if (byProfessional) await refreshPro();
            else
              setState((prev) => {
                const referrals = prev.referrals.map((r) => (r.id === referralId ? data : r));
                if (saved.current) saved.current = { ...saved.current, referrals };
                return { ...prev, referrals };
              });
            return { ok: true };
          } catch (e) {
            return { error: referralError(e) };
          }
        }
        update("referrals", (list) =>
          list.map((r) =>
            r.id === referralId
              ? {
                  ...r,
                  status: "Completed",
                  timeline: [
                    ...r.timeline,
                    { status: "Completed", at: new Date().toISOString(), note: byProfessional ? "Marked as completed by the professional." : "Marked as completed by you." },
                  ],
                }
              : r
          )
        );
        return { ok: true };
      },

      // ---------- jobs & businesses (member-facing submit) ----------
      // A full job application (cover letter, CV...). Also counts the member as an applicant on the job.
      submitJobApplication(memberId, application) {
        const a = { ...application, memberId, status: "Submitted", submittedAt: new Date().toISOString() };
        update("jobApplications", (list) => [a, ...(list || [])]);
        update("jobs", (list) =>
          list.map((j) => (j.id === application.jobId && !j.applicants?.includes(memberId) ? { ...j, applicants: [...(j.applicants || []), memberId] } : j))
        );
        return a;
      },
      // The job's poster (or staff) moves an application along.
      setJobApplicationStatus(id, status) {
        update("jobApplications", (list) => (list || []).map((a) => (a.id === id ? { ...a, status, statusAt: new Date().toISOString() } : a)));
      },
      applyToJob(jobId, memberId) {
        update("jobs", (list) =>
          list.map((j) =>
            j.id === jobId && !j.applicants?.includes(memberId)
              ? { ...j, applicants: [...(j.applicants || []), memberId] }
              : j
          )
        );
      },
      postJob(data) {
        const job = {
          id: makeId("job"),
          ...data,
          status: "pending",
          postedAt: new Date().toISOString(),
          applicants: [],
        };
        update("jobs", (list) => [job, ...list]);
        return job;
      },
      postBusiness(data) {
        const biz = {
          id: makeId("biz"),
          ...data,
          status: "pending",
        };
        update("businesses", (list) => [biz, ...list]);
        return biz;
      },

      // ---------- member: profile ----------
      updateMemberProfile(memberId, patch) {
        update("members", (list) =>
          list.map((m) => (m.id === memberId ? { ...m, ...patch } : m))
        );
      },

      // ---------- admin: verification ----------
      setMemberVerification(memberId, status) {
        update("members", (list) =>
          list.map((m) => (m.id === memberId ? { ...m, verificationStatus: status } : m))
        );
      },
      setProfessionalVerification(proId, status) {
        update("professionals", (list) =>
          list.map((p) => (p.id === proId ? { ...p, verificationStatus: status } : p))
        );
      },

      // ---------- admin: consular ----------
      updateCaseStatus(caseId, status, note) {
        update("consularCases", (list) =>
          list.map((c) =>
            c.id === caseId
              ? {
                  ...c,
                  status,
                  timeline: [...c.timeline, { status, at: new Date().toISOString(), note: note || "" }],
                }
              : c
          )
        );
      },

      // Collect from the High Commission, or delivered to an address.
      setCaseDelivery(caseId, delivery) {
        update("consularCases", (list) => list.map((c) => (c.id === caseId ? { ...c, delivery } : c)));
      },
      // The member asks for (or stops wanting) a soft copy of a passport, ID or travel certificate.
      setSoftCopyConsent(caseId, consent) {
        const at = new Date().toISOString();
        update("consularCases", (list) =>
          list.map((c) =>
            c.id === caseId
              ? consent
                ? { ...c, softCopyConsent: consent, softCopyWithdrawnAt: null }
                : { ...c, softCopyConsent: null, softCopyWithdrawnAt: at }
              : c
          )
        );
      },
      // A finished certificate or letter, ready for the member to download.
      addIssuedDocument(caseId, doc) {
        const at = new Date().toISOString();
        mutate(
          (p) => ({
            ...p,
            consularCases: p.consularCases.map((c) =>
              c.id === caseId
                ? {
                    ...c,
                    issuedDocuments: [...(c.issuedDocuments || []), { ...doc, uploadedAt: at }],
                    timeline: [...c.timeline, { status: c.status, at, note: `${doc.label} is ready to download.` }],
                  }
                : c
            ),
          }),
          (p) => `Uploaded ${doc.label} for ${p.consularCases.find((c) => c.id === caseId)?.caseRef || "a case"}`
        );
      },
      removeIssuedDocument(caseId, docId) {
        mutate(
          (p) => ({
            ...p,
            consularCases: p.consularCases.map((c) => (c.id === caseId ? { ...c, issuedDocuments: (c.issuedDocuments || []).filter((d) => d.id !== docId) } : c)),
          }),
          (p) => `Removed an issued document from ${p.consularCases.find((c) => c.id === caseId)?.caseRef || "a case"}`
        );
      },
      // Passport or ID done: record the new expiry date (updates the member's reminders) and how they get it.
      recordIssued(caseId, { expiry, collection, tracking }) {
        const at = new Date().toISOString();
        mutate(
          (p) => {
            const kase = p.consularCases.find((c) => c.id === caseId);
            if (!kase) return p;
            const key = kase.type.includes("ID") ? "idExpiry" : kase.type.includes("Passport") ? "passportExpiry" : null;
            const what = kase.type.includes("ID") ? "National ID card" : kase.type.includes("Passport") ? "passport" : "emergency travel certificate";
            const how = collection === "post" ? `It has been posted${tracking ? ` (tracking ${tracking})` : ""}.` : "It's ready to collect from the High Commission.";
            return {
              ...p,
              consularCases: p.consularCases.map((c) =>
                c.id === caseId
                  ? { ...c, issued: { expiry, collection, tracking: tracking || "", at }, timeline: [...c.timeline, { status: c.status, at, note: `Your new ${what} is ready. ${how}` }] }
                  : c
              ),
              members: p.members.map((m) => (m.id === kase.memberId && key && expiry ? { ...m, [key]: expiry } : m)),
            };
          },
          (p) => `Recorded the new document for ${p.consularCases.find((c) => c.id === caseId)?.caseRef || "a case"}`
        );
      },

      // ---------- admin: referrals ----------
      matchReferral(referralId, professionalId, proList = []) {
        update("referrals", (list) =>
          list.map((r) =>
            r.id === referralId
              ? {
                  ...r,
                  status: "Matched",
                  matchedProfessionalId: professionalId,
                  matchedAt: new Date().toISOString(),
                  ...(() => {
                    const pro = proList.find((x) => x.id === professionalId);
                    return pro
                      ? { professionalContact: { fullName: pro.fullName, firm: pro.firm, email: pro.email, phone: pro.phone, city: pro.city } }
                      : {};
                  })(),
                  timeline: [
                    ...r.timeline,
                    { status: "Matched", at: new Date().toISOString(), note: "Matched to a verified professional by a caseworker." },
                  ],
                }
              : r
          )
        );
      },
      closeReferral(referralId) {
        update("referrals", (list) =>
          list.map((r) =>
            r.id === referralId
              ? {
                  ...r,
                  status: "Closed",
                  timeline: [...r.timeline, { status: "Closed", at: new Date().toISOString(), note: "Case closed." }],
                }
              : r
          )
        );
      },

      // ---------- admin: moderation ----------
      setJobStatus(jobId, status) {
        update("jobs", (list) => list.map((j) => (j.id === jobId ? { ...j, status } : j)));
      },
      setBusinessStatus(bizId, status) {
        update("businesses", (list) => list.map((b) => (b.id === bizId ? { ...b, status } : b)));
      },

      // ---------- youth board ----------
      addYouthPost(memberId, { title, body }) {
        const post = { id: makeId("yp"), memberId, title, body, createdAt: new Date().toISOString() };
        update("youthPosts", (list) => [post, ...(list || [])]);
        return post;
      },
      deleteYouthPost(id) {
        update("youthPosts", (list) => (list || []).filter((p) => p.id !== id));
      },


      // ---------- community chat (members) ----------
      postChatMessage(memberId, room, text, { attachments, mustSee } = {}) {
        const clean = (text || "").trim();
        if (!clean && !attachments?.length) return null;
        const msg = {
          id: makeId("cm"),
          room,
          memberId,
          text: clean,
          at: new Date().toISOString(),
          ...(attachments?.length ? { attachments } : {}),
          ...(mustSee ? { pinRequest: "pending", pinRequestedAt: new Date().toISOString() } : {}),
        };
        setState((prev) => {
          const me = prev.members.find((m) => m.id === memberId);
          if (!me || me.chatMuted || me.status === "suspended" || me.status === "removed") return prev;
          const hits = matchBanned(clean, prev.siteSettings.bannedWords);
          const m2 = hits.length
            ? { ...msg, flagged: true, flagSource: "auto", flagReason: `Matched banned phrases: ${hits.join(", ")}`, modStatus: "open" }
            : msg;
          return { ...prev, chatMessages: [...(prev.chatMessages || []), m2] };
        });
        return msg;
      },
      // The author asks staff to make their message a must-see.
      requestMustSee(messageId) {
        update("chatMessages", (list) =>
          list.map((m) => (m.id === messageId && !m.pinned && m.pinRequest !== "pending" ? { ...m, pinRequest: "pending", pinRequestedAt: new Date().toISOString() } : m))
        );
      },
      // Staff: approve / reject a must-see request, or pin / unpin directly.
      setMustSee(messageId, decision) {
        mutate(
          (p) => ({
            ...p,
            chatMessages: p.chatMessages.map((m) => {
              if (m.id !== messageId) return m;
              const at = new Date().toISOString();
              if (decision === "approve" || decision === "pin") return { ...m, pinned: true, pinnedAt: at, pinRequest: "approved" };
              if (decision === "reject") return { ...m, pinned: false, pinRequest: "rejected" };
              return { ...m, pinned: false, pinRequest: m.pinRequest === "approved" ? "unpinned" : m.pinRequest };
            }),
          }),
          (p) => {
            const m = p.chatMessages.find((x) => x.id === messageId);
            const who = p.members.find((x) => x.id === m?.memberId)?.fullName || "a member";
            const verb = { approve: "Approved a must-see message from", pin: "Pinned a must-see message from", reject: "Declined a must-see request from", unpin: "Unpinned a must-see message from" }[decision];
            return `${verb} ${who}`;
          }
        );
      },
      reportChatMessage(messageId, byMemberId, reason) {
        update("chatMessages", (list) =>
          list.map((m) =>
            m.id === messageId && m.modStatus !== "removed"
              ? { ...m, flagged: true, flagSource: m.flagSource || "report", flagReason: m.flagReason || reason, reportedBy: m.reportedBy || byMemberId, modStatus: m.modStatus === "dismissed" ? "open" : m.modStatus || "open" }
              : m
          )
        );
      },
      submitReport(byMemberId, { kind, targetId, reason, detail }) {
        const r = { id: makeId("rp"), kind, targetId, reason, detail: detail || "", byMemberId, at: new Date().toISOString(), status: "open" };
        update("reports", (list) => [r, ...(list || [])]);
        return r;
      },

      // ---------- master admin ----------
      auditNote(action) {
        mutate((p) => p, action);
      },
      setMemberStatus(memberId, status, note) {
        // status: active | suspended | removed
        mutate(
          (p) => ({
            ...p,
            members: p.members.map((m) =>
              m.id === memberId
                ? { ...m, status, statusNote: note || "", chatMuted: status === "active" ? m.chatMuted : m.chatMuted }
                : m
            ),
          }),
          (p) => {
            const m = p.members.find((x) => x.id === memberId);
            const verb = { active: "Reinstated", suspended: "Suspended", removed: "Removed account of" }[status];
            return `${verb} ${m?.fullName || memberId}${note ? ` (${note})` : ""}`;
          }
        );
      },
      setMemberMuted(memberId, muted) {
        mutate(
          (p) => ({ ...p, members: p.members.map((m) => (m.id === memberId ? { ...m, chatMuted: muted } : m)) }),
          (p) => `${muted ? "Muted" : "Unmuted"} ${p.members.find((x) => x.id === memberId)?.fullName} in community chat`
        );
      },
      editMember(memberId, patch) {
        mutate(
          (p) => ({ ...p, members: p.members.map((m) => (m.id === memberId ? { ...m, ...patch } : m)) }),
          (p) => `Edited profile of ${p.members.find((x) => x.id === memberId)?.fullName}`
        );
      },
      reviewId(memberId, decision, { reason, photoClear } = {}) {
        // decision: verified | rejected | more-info
        mutate(
          (p) => ({
            ...p,
            members: p.members.map((m) => {
              if (m.id !== memberId) return m;
              const idDoc = { ...(m.idDoc || {}), ...(photoClear === undefined ? {} : { photoClear }) };
              if (decision === "verified") return { ...m, verificationStatus: "verified", idDoc: { ...idDoc, adminNote: "" } };
              if (decision === "rejected") return { ...m, verificationStatus: "rejected", idDoc: { ...idDoc, adminNote: reason || "ID could not be verified." } };
              return { ...m, verificationStatus: "pending", idDoc: { ...idDoc, adminNote: reason || "Please upload a clearer photo of your ID." } };
            }),
          }),
          (p) => {
            const m = p.members.find((x) => x.id === memberId);
            const verb = { verified: "Verified ID of", rejected: "Rejected ID of", "more-info": "Asked for a better ID photo from" }[decision];
            return `${verb} ${m?.fullName}${reason ? ` (${reason})` : ""}`;
          }
        );
      },
      setIdPhotoClear(memberId, clear) {
        mutate((p) => ({
          ...p,
          members: p.members.map((m) => (m.id === memberId ? { ...m, idDoc: { ...(m.idDoc || {}), photoClear: clear } } : m)),
        }));
      },
      resolveChatFlag(messageId, decision, { warn, mute, suspend } = {}) {
        // decision: dismissed | removed
        mutate(
          (p) => {
            const msg = (p.chatMessages || []).find((m) => m.id === messageId);
            return {
              ...p,
              chatMessages: p.chatMessages.map((m) =>
                m.id === messageId ? { ...m, modStatus: decision, handledAt: new Date().toISOString() } : m
              ),
              members: p.members.map((m) => {
                if (!msg || m.id !== msg.memberId) return m;
                return {
                  ...m,
                  chatMuted: mute ? true : m.chatMuted,
                  status: suspend ? "suspended" : m.status,
                  warnings: warn ? (m.warnings || 0) + 1 : m.warnings,
                };
              }),
            };
          },
          (p) => {
            const msg = (p.chatMessages || []).find((m) => m.id === messageId);
            const who = p.members.find((x) => x.id === msg?.memberId)?.fullName;
            const extras = [warn && "warned", mute && "muted", suspend && "suspended"].filter(Boolean).join(", ");
            return `${decision === "removed" ? "Removed" : "Cleared flag on"} a chat message by ${who}${extras ? ` and ${extras} the member` : ""}`;
          }
        );
      },
      resolveReport(reportId, status, resolution) {
        mutate(
          (p) => ({
            ...p,
            reports: p.reports.map((r) =>
              r.id === reportId ? { ...r, status, resolution: resolution || "", handledAt: new Date().toISOString() } : r
            ),
          }),
          `${status === "resolved" ? "Resolved" : "Dismissed"} report ${reportId.slice(-4)}${resolution ? ` (${resolution})` : ""}`
        );
      },
      removeListing(kind, id, reasonText) {
        // kind: job | business | event | news | youth
        const key = { job: "jobs", business: "businesses", event: "events", news: "news", youth: "youthPosts" }[kind];
        mutate(
          (p) => ({ ...p, [key]: (p[key] || []).filter((x) => x.id !== id) }),
          (p) => {
            const item = (p[key] || []).find((x) => x.id === id);
            return `Removed ${kind} "${item?.title || item?.name || id}"${reasonText ? ` (${reasonText})` : ""}`;
          }
        );
      },
      saveListing(kind, data) {
        const key = { job: "jobs", business: "businesses", event: "events", news: "news" }[kind];
        const isNew = !data.id;
        const item = isNew
          ? {
              ...data,
              id: makeId(kind),
              ...(kind === "job" ? { status: "published", postedAt: new Date().toISOString(), applicants: [] } : {}),
              ...(kind === "business" ? { status: "published" } : {}),
              ...(kind === "news" ? { date: new Date().toISOString().slice(0, 10) } : {}),
            }
          : data;
        mutate(
          (p) => ({
            ...p,
            [key]: isNew ? [item, ...p[key]] : p[key].map((x) => (x.id === item.id ? { ...x, ...item } : x)),
          }),
          `${isNew ? "Added" : "Edited"} ${kind} "${item.title || item.name}"`
        );
        return item;
      },
      saveSiteSettings(patch, label) {
        mutate((p) => ({ ...p, siteSettings: { ...p.siteSettings, ...patch } }), label || "Updated site settings");
      },
      sendBroadcast({ title, body, audience }) {
        const b = { id: makeId("bc"), title, body, audience, at: new Date().toISOString() };
        mutate(
          (p) => ({ ...p, broadcasts: [b, ...(p.broadcasts || [])] }),
          (p) => {
            const a = audience.type === "city" ? `members in ${audience.city}` : { all: "all members", youth: "youth members", verified: "verified members" }[audience.type];
            return `Sent broadcast "${title}" to ${a}`;
          }
        );
        return b;
      },
      deleteBroadcast(id) {
        mutate((p) => ({ ...p, broadcasts: p.broadcasts.filter((b) => b.id !== id) }), "Deleted a broadcast");
      },
      addStaff({ name, email, role }) {
        const s = { id: makeId("staff"), name, email, role, area: areaOfRole(role), active: true };
        mutate((p) => ({ ...p, staff: [...p.staff, s] }), `Added staff account for ${name} (${role})`);
        return s;
      },
      updateStaff(id, patch) {
        mutate(
          (p) => ({ ...p, staff: p.staff.map((s) => (s.id === id ? { ...s, ...patch } : s)) }),
          (p) => {
            const s = p.staff.find((x) => x.id === id);
            if (patch.role) return `Changed role of ${s?.name} to ${patch.role}`;
            if ("active" in patch) return `${patch.active ? "Re-enabled" : "Disabled"} staff account of ${s?.name}`;
            return `Edited staff account of ${s?.name}`;
          }
        );
      },
      removeStaff(id) {
        mutate(
          (p) => ({ ...p, staff: p.staff.filter((s) => s.id !== id) }),
          (p) => `Deleted staff account of ${p.staff.find((x) => x.id === id)?.name}`
        );
      },

      // ---------- admin: content ----------
      publishEvent(data) {
        const evt = { id: makeId("evt"), ...data };
        update("events", (list) => [evt, ...list]);
        return evt;
      },
      // ---------- reminders (staff to a member) ----------
      sendReminder(memberId, { title, body, to, doc }) {
        const r = { id: makeId("rem"), title, body, to, doc, at: new Date().toISOString() };
        mutate(
          (p) => ({ ...p, members: p.members.map((m) => (m.id === memberId ? { ...m, reminders: [r, ...(m.reminders || [])].slice(0, 20) } : m)) }),
          (p) => `Sent a ${doc ? doc.toLowerCase() + " " : ""}reminder to ${p.members.find((m) => m.id === memberId)?.fullName || "a member"}`
        );
        return r;
      },

      // ---------- alerts ----------
      // Members report an alert; it stays hidden until staff confirm it.
      reportAlert(memberId, { category, level, title, body, area }) {
        const a = { id: makeId("alert"), memberId, category, level, title: title.trim(), body: body.trim(), area, status: "pending", submittedAt: new Date().toISOString() };
        update("alerts", (list) => [a, ...(list || [])]);
        return a;
      },
      // Staff post an alert directly, or confirm / turn down a reported one.
      postAlert({ category, level, title, body, area, hours }) {
        const now = new Date();
        mutate(
          (p) => {
            const who = (p.staff || []).find((x) => x.id === (p.session.staffId || p.session.commissionId));
            const a = {
              id: makeId("alert"), memberId: null, category, level, title: title.trim(), body: body.trim(), area, status: "approved",
              submittedAt: now.toISOString(), approvedAt: now.toISOString(), approvedBy: who?.name || "Commission staff",
              expiresAt: new Date(now.getTime() + hours * 3600000).toISOString(),
            };
            return { ...p, alerts: [a, ...(p.alerts || [])] };
          },
          `Posted the alert "${title.trim()}"`
        );
      },
      reviewAlert(id, decision, { hours = 48, reason = "", edits = {} } = {}) {
        const now = new Date();
        mutate(
          (p) => {
            const who = (p.staff || []).find((x) => x.id === (p.session.staffId || p.session.commissionId));
            return {
              ...p,
              alerts: (p.alerts || []).map((a) => {
                if (a.id !== id) return a;
                if (decision === "approved")
                  return { ...a, ...edits, status: "approved", approvedAt: now.toISOString(), approvedBy: who?.name || "Commission staff", expiresAt: new Date(now.getTime() + hours * 3600000).toISOString() };
                return { ...a, status: "rejected", reviewedAt: now.toISOString(), reviewedBy: who?.name || "Commission staff", rejectReason: reason };
              }),
            };
          },
          (p) => `${decision === "approved" ? "Confirmed" : "Turned down"} the alert "${(p.alerts || []).find((a) => a.id === id)?.title || ""}"`
        );
      },
      endAlert(id) {
        mutate(
          (p) => ({ ...p, alerts: (p.alerts || []).map((a) => (a.id === id ? { ...a, status: "ended", endedAt: new Date().toISOString() } : a)) }),
          (p) => `Ended the alert "${(p.alerts || []).find((a) => a.id === id)?.title || ""}"`
        );
      },

      updateEvent(id, patch) {
        update("events", (list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
      },
      deleteEvent(id) {
        update("events", (list) => list.filter((e) => e.id !== id));
      },
      publishNews(data) {
        const n = { id: makeId("news"), date: new Date().toISOString().slice(0, 10), ...data };
        update("news", (list) => [n, ...list]);
        return n;
      },
      deleteNews(id) {
        update("news", (list) => list.filter((n) => n.id !== id));
      },
    };
  }, []);

  const currentMember = state.session.memberId
    ? state.members.find((m) => m.id === state.session.memberId) || null
    : null;

  const currentStaff = state.session.staffId
    ? (state.staff || []).find((s) => s.id === state.session.staffId && s.active) || null
    : null;
  const commissionStaff = state.session.commissionId
    ? (state.staff || []).find((s) => s.id === state.session.commissionId && s.active) || null
    : null;
  const can = (section) => !!currentStaff && (ROLES[currentStaff.role] || []).includes(section);
  const currentProfessional = state.session.professionalId
    ? (state.professionals || []).find((x) => x.id === state.session.professionalId) || null
    : null;

  const value = {
    state,
    actions,
    currentMember,
    currentStaff,
    commissionStaff,
    currentProfessional,
    can,
    backendEnabled: remote,
    ready,
    recovering,
    syncError,
    clearSyncError: () => setSyncError(""),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
