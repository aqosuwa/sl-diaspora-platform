// Optional profile photos. Photos are cropped to a square and kept small.
// With the backend on they're stored privately and shown through short-lived
// links; without it the photo itself is kept with the profile.
import { useEffect, useState } from "react";
import { backendEnabled } from "./supabase";

export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_BYTES = 15 * 1024 * 1024;
const SIDE = 320;

function readDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Couldn't read that photo."));
    r.readAsDataURL(file);
  });
}

// Returns a square JPEG data URL, or throws an Error with a message for people.
export async function preparePhoto(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Choose a JPG, PNG or WebP photo.");
  if (file.size > MAX_BYTES) throw new Error("That photo is too large. Choose one under 15 MB.");
  const src = await readDataUrl(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const c = document.createElement("canvas");
      c.width = c.height = SIDE;
      c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("That photo couldn't be opened. Try a different one."));
    img.src = src;
  });
}

// Saves a prepared photo and returns the value to keep on the profile.
export async function savePhoto(dataUrl, previous) {
  if (!backendEnabled) return dataUrl;
  const { uploadAvatar } = await import("./remote");
  return uploadAvatar(dataUrl, previous);
}

export async function deletePhoto(previous) {
  if (!backendEnabled || !previous) return;
  const { removeAvatar } = await import("./remote");
  await removeAvatar(previous);
}

// The address to show a profile photo at (null while loading or if there's none).
export function usePhotoUrl(photo) {
  const direct = photo && (photo.startsWith("data:") || !backendEnabled) ? photo : null;
  const [signed, setSigned] = useState({ path: null, url: null });
  useEffect(() => {
    if (!photo || direct) return;
    let live = true;
    import("./remote")
      .then(({ signedAvatarUrl }) => signedAvatarUrl(photo))
      .then((url) => live && setSigned({ path: photo, url }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [photo, direct]);
  return direct || (signed.path === photo ? signed.url : null);
}
