import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CHAT_CITIES, youthRoom } from "../../data/master";
import { useApp } from "../../context/AppContext";
import Card from "../../components/Card";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import { Field, Input, Textarea } from "../../components/FormField";
import ChatRoom from "../../components/ChatRoom";
import PageHeader from "../../components/PageHeader";

export default function Youth() {
  const { state, actions, currentMember } = useApp();
  const [params, setParams] = useSearchParams();
  const myCity = CHAT_CITIES.includes(currentMember.city) ? currentMember.city : null;
  const youthCities = myCity ? [myCity, ...CHAT_CITIES.filter((c) => c !== myCity)] : CHAT_CITIES;
  const requestedRoom = params.get("room");
  const chatRoom = requestedRoom && (requestedRoom === youthRoom() || CHAT_CITIES.some((c) => youthRoom(c) === requestedRoom)) ? requestedRoom : youthRoom();
  const chatCity = chatRoom === youthRoom() ? null : chatRoom.slice(6);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");

  const posts = [...(state.youthPosts || [])].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  const youthEvents = state.events
    .filter((e) => e.category === "Youth")
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  function nameFor(id) {
    return state.members.find((m) => m.id === id)?.fullName || "Member";
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError("Add a title and a message before posting.");
      return;
    }
    actions.addYouthPost(currentMember.id, { title: title.trim(), body: body.trim() });
    setTitle("");
    setBody("");
    setError("");
    setOpen(false);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
      <PageHeader photo="children"
        icon="leaf"
        eyebrow="Second generation"
        title="Youth connection"
        sub="Ask for mentorship, share ideas, and find events for second-generation members."
        action={{ label: "New post", onClick: () => setOpen(true) }}
      />

      <div className="mt-4">
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="Youth chat rooms">
          {[null, ...youthCities].map((c) => {
            const key = youthRoom(c);
            const active = chatRoom === key;
            return (
              <button
                key={key}
                role="tab"
                aria-selected={active}
                onClick={() => setParams({ room: key }, { replace: true })}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition ${active ? "bg-green-dark text-white" : "bg-white text-charcoal ring-1 ring-green-dark/[0.06] hover:bg-green-50"}`}
              >
                {c ? c : "All UK"}
                {c && c === myCity && <span className={`ml-1.5 text-[10px] ${active ? "text-gold" : "text-green"}`}>· your city</span>}
              </button>
            );
          })}
        </div>
        <ChatRoom
          room={chatRoom}
          title={chatCity ? `${chatCity} youth chat` : "Youth group chat: all UK"}
          blurb={chatCity ? `For young members in and around ${chatCity}: meetups, study groups and local events.` : "One shared space for young members across the UK to chat, ask questions and make plans together."}
        />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <h2 className="font-serif text-lg font-semibold text-charcoal">Community board</h2>
          <div className="mt-4 space-y-4">
            {posts.length === 0 ? (
              <EmptyState title="No posts yet" body="Start the conversation with a new post." />
            ) : (
              posts.map((p) => (
                <Card key={p.id}>
                  <h3 className="font-serif text-base font-semibold text-charcoal">{p.title}</h3>
                  <p className="text-xs text-muted">
                    {nameFor(p.memberId)} · {new Date(p.createdAt).toLocaleDateString("en-GB")}
                  </p>
                  <p className="mt-2 text-sm text-charcoal/80">{p.body}</p>
                  {p.memberId === currentMember.id && (
                    <button
                      onClick={() => actions.deleteYouthPost(p.id)}
                      className="mt-3 text-xs font-medium text-red-600 hover:underline"
                    >
                      Delete my post
                    </button>
                  )}
                </Card>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          <h2 className="font-serif text-lg font-semibold text-charcoal">Youth events</h2>
          <div className="mt-4 space-y-4">
            {youthEvents.length === 0 ? (
              <EmptyState title="No youth events scheduled" />
            ) : (
              youthEvents.map((e) => (
                <Card key={e.id}>
                  <p className="text-xs text-muted">
                    {new Date(e.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {e.city}
                  </p>
                  <h3 className="mt-1 font-serif text-base font-semibold text-charcoal">{e.title}</h3>
                  <p className="mt-1 text-sm text-charcoal/80">{e.description}</p>
                </Card>
              ))
            )}
          </div>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="New post">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Title">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Message">
            <Textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className="btn-primary w-full">
            Post to the board
          </button>
        </form>
      </Modal>
    </div>
  );
}
