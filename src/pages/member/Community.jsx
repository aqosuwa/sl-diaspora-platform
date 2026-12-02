import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import { CHAT_ROOMS, CHAT_CITIES, cityRoom, roomLabel } from "../../data/master";
import ChatRoom from "../../components/ChatRoom";
import Icon from "../../components/Icon";
import { Avatar } from "../../components/ProfessionalCard";
import { ReportAlertButton } from "../../components/AlertTicker";

const TOPIC_ICON = { general: "chat", careers: "briefcase", newcomers: "home", home: "globe" };
const TILE = ["bg-gold/20 text-gold-dark", "bg-green-50 text-green", "bg-blue/10 text-blue-dark", "bg-[#14a6a0]/10 text-[#0e7c77]"];

function timeLabel(at) {
  const d = new Date(at);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const days = Math.floor((now - d) / 86400000);
  if (days < 7) return d.toLocaleDateString("en-GB", { weekday: "short" });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export default function Community() {
  const { state, currentMember } = useApp();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState("");
  const listRef = useRef(null);
  const topics = CHAT_ROOMS.filter((r) => !r.hidden);
  const myCity = CHAT_CITIES.includes(currentMember.city) ? currentMember.city : null;
  const cities = myCity ? [myCity, ...CHAT_CITIES.filter((c) => c !== myCity)] : CHAT_CITIES;
  const requested = params.get("room");
  const valid = topics.some((r) => r.key === requested) || CHAT_CITIES.some((c) => cityRoom(c) === requested);
  const room = valid ? requested : topics[0].key;
  const topic = topics.find((r) => r.key === room);

  // Keep the open room in view in the list (it scrolls sideways on phones).
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector("[aria-selected=true]");
    if (!list || !el) return;
    if (list.scrollWidth > list.clientWidth) list.scrollLeft = el.offsetLeft - (list.clientWidth - el.offsetWidth) / 2;
    else if (el.offsetTop < list.scrollTop || el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = el.offsetTop - list.clientHeight / 2;
  }, [room]);

  // Latest message and must-see count for each room, for the previews in the list.
  const summary = useMemo(() => {
    const out = {};
    for (const m of state.chatMessages || []) {
      if (m.modStatus === "removed") continue;
      const s = (out[m.room] ||= { last: null, pinned: 0 });
      if (!s.last || new Date(m.at) > new Date(s.last.at)) s.last = m;
      if (m.pinned) s.pinned += 1;
    }
    return out;
  }, [state.chatMessages]);

  const nameFor = (id) => (id === currentMember.id ? "You" : state.members.find((m) => m.id === id)?.fullName?.split(" ")[0] || "Member");
  const members = state.members.filter((m) => m.status !== "removed" && m.status !== "suspended");
  const inRoom = room.startsWith("city:") ? members.filter((m) => m.city === room.slice(5)) : members;
  const q = filter.trim().toLowerCase();
  const shownTopics = topics.filter((r) => !q || r.label.toLowerCase().includes(q));
  const shownCities = cities.filter((c) => !q || c.toLowerCase().includes(q));

  const row = (key, label, icon, tileClass, extra) => {
    const s = summary[key];
    const active = room === key;
    const preview = s?.last
      ? `${nameFor(s.last.memberId)}: ${s.last.text || (s.last.attachments?.length ? "sent an attachment" : "")}`
      : "No messages yet";
    return (
      <button
        key={key}
        role="tab"
        aria-selected={active}
        onClick={() => setParams({ room: key }, { replace: true })}
        className={`flex w-full min-w-[12.5rem] items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition md:min-w-0 ${
          active ? "bg-green-dark text-white shadow-[0_8px_20px_-10px_rgba(6,48,31,.6)]" : "text-charcoal hover:bg-[#eef4f0]"
        }`}
      >
        <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-[13px] font-semibold ${active ? "bg-white/12 text-gold" : tileClass}`}>
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[13.5px] font-semibold">{label}</span>
            {extra}
            {s?.last && <span className={`ml-auto flex-shrink-0 text-[10.5px] ${active ? "text-white/55" : "text-muted"}`}>{timeLabel(s.last.at)}</span>}
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span className={`truncate text-xs ${active ? "text-white/65" : "text-muted"}`}>{preview}</span>
            {s?.pinned > 0 && (
              <span className={`ml-auto flex flex-shrink-0 items-center gap-0.5 rounded-full px-1.5 py-px text-[10px] font-bold ${active ? "bg-gold text-green-dark" : "bg-gold/20 text-gold-dark"}`} title="Must-see messages">
                <Icon name="star" size={9} /> {s.pinned}
              </span>
            )}
          </span>
        </span>
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-dark">Group chats</p>
          <h1 className="mt-0.5 text-[1.6rem] leading-tight text-charcoal sm:text-[1.85rem]">Community</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">Talk with members across the UK or in your own city. Be respectful: moderators remove messages that break the rules.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <ReportAlertButton />
        <div className="flex items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 shadow-[0_1px_2px_rgba(6,48,31,.05)] ring-1 ring-green-dark/[0.06]">
          <span className="flex -space-x-2">
            {members.slice(0, 4).map((m, i) => (
              <span key={m.id} className="rounded-full ring-2 ring-white">
                <Avatar id={m.id} name={m.fullName} photo={m.photo} size={28} bg={["#e3b341", "#0a4d36", "#0f6aa6", "#14a6a0"][i]} />
              </span>
            ))}
          </span>
          <span className="text-xs font-medium text-charcoal">
            <strong className="font-semibold">{members.length}</strong> members
          </span>
        </div>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-[1.6rem] bg-white shadow-[0_1px_2px_rgba(6,48,31,.04),0_20px_40px_-28px_rgba(6,48,31,.35)] ring-1 ring-green-dark/[0.06] md:grid md:h-[calc(100vh-16rem)] md:min-h-[32rem] md:grid-cols-[17rem_minmax(0,1fr)]">
        {/* Room list */}
        <aside className="flex min-h-0 flex-col border-b border-green-dark/[0.07] bg-[#fbfcfb] md:border-b-0 md:border-r">
          <div className="p-3 pb-2">
            <label className="relative block">
              <span className="sr-only">Find a chat</span>
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">
                <Icon name="search" size={15} />
              </span>
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Find a chat or city"
                className="w-full rounded-full bg-white py-2.5 pl-10 pr-4 text-sm outline-none ring-1 ring-green-dark/[0.08] transition placeholder:text-muted/70 focus:ring-green/40"
              />
            </label>
          </div>
          <div ref={listRef} className="no-scrollbar relative flex gap-1 overflow-x-auto px-2 pb-3 md:block md:min-h-0 md:flex-1 md:space-y-0.5 md:overflow-y-auto" role="tablist" aria-label="Chat rooms">
            {shownTopics.length > 0 && <p className="hidden px-2.5 pb-1 pt-1 text-[10.5px] font-semibold uppercase tracking-[0.13em] text-muted md:block">Whole community</p>}
            {shownTopics.map((r, i) => row(r.key, r.label, <Icon name={TOPIC_ICON[r.key] || "chat"} size={17} />, TILE[i % TILE.length]))}
            {shownCities.length > 0 && <p className="hidden px-2.5 pb-1 pt-4 text-[10.5px] font-semibold uppercase tracking-[0.13em] text-muted md:block">Cities</p>}
            {shownCities.map((c, i) =>
              row(
                cityRoom(c),
                c,
                c.slice(0, 2).toUpperCase(),
                TILE[(i + 1) % TILE.length],
                c === myCity ? (
                  <span className={`flex-shrink-0 rounded-full px-1.5 py-px text-[9.5px] font-bold uppercase tracking-wide ${room === cityRoom(c) ? "bg-gold text-green-dark" : "bg-green-50 text-green"}`}>Yours</span>
                ) : null
              )
            )}
            {!shownTopics.length && !shownCities.length && <p className="px-3 py-4 text-sm text-muted">No chats match “{filter}”.</p>}
          </div>
        </aside>

        <ChatRoom
          bare
          room={room}
          icon={topic ? <Icon name={TOPIC_ICON[topic.key] || "chat"} size={18} /> : room.slice(5, 7).toUpperCase()}
          title={topic ? topic.label : `${roomLabel(room)}`}
          blurb={topic ? topic.blurb : `For members in and around ${room.slice(5)}: local news, meetups and help nearby.`}
          memberCount={inRoom.length}
        />
      </div>
    </div>
  );
}
