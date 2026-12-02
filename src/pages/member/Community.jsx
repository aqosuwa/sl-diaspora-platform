import { useSearchParams } from "react-router-dom";
import { useApp } from "../../context/AppContext";
import { CHAT_ROOMS, CHAT_CITIES, cityRoom, roomLabel } from "../../data/master";
import ChatRoom from "../../components/ChatRoom";
import PageHeader from "../../components/PageHeader";

export default function Community() {
  const { state, currentMember } = useApp();
  const [params, setParams] = useSearchParams();
  const topics = CHAT_ROOMS.filter((r) => !r.hidden);
  const myCity = CHAT_CITIES.includes(currentMember.city) ? currentMember.city : null;
  const cities = myCity ? [myCity, ...CHAT_CITIES.filter((c) => c !== myCity)] : CHAT_CITIES;
  const requested = params.get("room");
  const valid = topics.some((r) => r.key === requested) || CHAT_CITIES.some((c) => cityRoom(c) === requested);
  const room = valid ? requested : topics[0].key;
  const topic = topics.find((r) => r.key === room);
  const pinnedIn = (key) => (state.chatMessages || []).filter((m) => m.room === key && m.pinned && m.modStatus !== "removed").length;

  const tab = (key, label, extra) => (
    <button
      key={key}
      role="tab"
      aria-selected={room === key}
      onClick={() => setParams({ room: key }, { replace: true })}
      className={`flex items-center justify-between gap-2 whitespace-nowrap rounded-2xl px-4 py-2.5 text-left text-sm font-semibold transition ${
        room === key ? "bg-green-dark text-white" : "bg-white text-charcoal ring-1 ring-green-dark/[0.06] hover:bg-green-50"
      }`}
    >
      <span>{label}</span>
      {extra}
      {pinnedIn(key) > 0 && (
        <span className={`rounded-full px-1.5 text-[10px] font-bold ${room === key ? "bg-gold text-green-dark" : "bg-gold/20 text-gold-dark"}`} title="Must-see messages">
          ★ {pinnedIn(key)}
        </span>
      )}
    </button>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader photo="community"
        icon="chat"
        eyebrow="Group chats"
        title="Community"
        sub="Talk with members across the UK or in your own city. Be respectful: messages that break the rules are removed by moderators."
      />

      <div className="mt-6 grid gap-4 md:grid-cols-[230px_minmax(0,1fr)]">
        <div className="space-y-4" role="tablist" aria-label="Chat rooms">
          <div>
            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Whole community</p>
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] md:flex-col">{topics.map((r) => tab(r.key, r.label))}</div>
          </div>
          <div>
            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Cities</p>
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] md:max-h-[22rem] md:flex-col md:overflow-y-auto">
              {cities.map((c) =>
                tab(cityRoom(c), c, c === myCity ? <span className={`text-[10px] font-semibold ${room === cityRoom(c) ? "text-gold" : "text-green"}`}>Your city</span> : null)
              )}
            </div>
          </div>
        </div>
        <ChatRoom
          room={room}
          title={topic ? topic.label : roomLabel(room)}
          blurb={topic ? topic.blurb : `For members in and around ${room.slice(5)}: local news, meetups and help nearby.`}
        />
      </div>
    </div>
  );
}
