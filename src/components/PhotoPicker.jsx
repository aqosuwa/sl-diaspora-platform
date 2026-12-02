import { useRef, useState } from "react";
import { Avatar } from "./ProfessionalCard";
import Icon from "./Icon";
import { PHOTO_ACCEPT, preparePhoto, savePhoto, deletePhoto } from "../lib/photo";

// A large profile picture with buttons to add, change or remove an optional photo.
export default function PhotoPicker({ id, name, photo, onChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const dataUrl = await preparePhoto(file);
      const saved = await savePhoto(dataUrl, photo);
      onChange(saved);
    } catch (err) {
      setError(err.message || "Your photo couldn't be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setError("");
    setBusy(true);
    try {
      await deletePhoto(photo);
      onChange(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <Avatar id={id} name={name} photo={photo} size={88} bg="#e3b341" className="text-3xl ring-4 ring-gold/25 ring-offset-2" />
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full bg-green text-white shadow ring-2 ring-white transition hover:bg-green-dark disabled:opacity-60"
          aria-label={photo ? "Change photo" : "Add a photo"}
        >
          <Icon name="camera" size={16} />
        </button>
      </div>
      <input ref={input} type="file" accept={PHOTO_ACCEPT} className="hidden" onChange={pick} />
      <div className="mt-3 flex items-center gap-3 text-xs font-semibold">
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="text-green hover:underline disabled:opacity-60">
          {busy ? "Saving…" : photo ? "Change photo" : "Add a photo (optional)"}
        </button>
        {photo && !busy && (
          <button type="button" onClick={remove} className="text-muted hover:text-red-700 hover:underline">
            Remove
          </button>
        )}
      </div>
      {error && <p className="mt-2 max-w-[16rem] text-center text-xs text-red-700">{error}</p>}
    </div>
  );
}
