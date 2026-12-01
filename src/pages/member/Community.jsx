import { useState } from "react";
import { CHAT_ROOMS } from "../../data/master";
import ChatRoom from "../../components/ChatRoom";
import PageHeader from "../../components/PageHeader";

export default function Community() {
  const rooms = CHAT_ROOMS.filter((r) => !r.hidden);
  const [room, setRoom] = useState(rooms[0].key);
  const current = rooms.find((r) => r.key === room);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader
        icon="chat"
        eyebrow="Group chats"
        title="Community"
        sub="Talk with other members. Be respectful. Messages that break the rules are removed by moderators."
      />

      <div className="mt-6 grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
        <div className="flex gap-2 overflow-x-auto md:flex-col" role="tablist" aria-label="Chat rooms">
          {rooms.map((r) => (
            <button
              key={r.key}
              role="tab"
              aria-selected={room === r.key}
              onClick={() => setRoom(r.key)}
              className={`whitespace-nowrap rounded-2xl px-4 py-3 text-left text-sm font-semibold transition ${
                room === r.key ? "bg-green-dark text-white" : "bg-white text-charcoal ring-1 ring-green-dark/[0.06] hover:bg-green-50"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <ChatRoom room={current.key} title={current.label} blurb={current.blurb} />
      </div>
    </div>
  );
}
