// Optional event flyers: a photo (JPG, PNG, WebP) or a PDF. Photos are resized
// so they load quickly. With the backend on they're kept in public storage
// (events are public); without it the flyer is kept with the event.
import { backendEnabled, supabase } from "./supabase";

export const FLYER_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf,.pdf";
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_PDF_BYTES = 8 * 1024 * 1024;

function readDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Couldn't read that file."));
    r.readAsDataURL(file);
  });
}

function shrink(dataUrl, maxSide = 1600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("That image couldn't be opened. Try a different one."));
    img.src = dataUrl;
  });
}

// Returns { name, type, dataUrl } ready to save, or throws an Error with a message for people.
export async function prepareFlyer(file) {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) throw new Error("That PDF is too large. Flyers can be up to 8 MB.");
    return { name: file.name, type: "application/pdf", dataUrl: await readDataUrl(file) };
  }
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Choose a JPG, PNG or WebP image, or a PDF.");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("That image is too large. Choose one under 15 MB.");
  return { name: file.name.replace(/\.\w+$/, ".jpg"), type: "image/jpeg", dataUrl: await shrink(await readDataUrl(file)) };
}

// Saves a prepared flyer for an event and returns what to keep on the event.
export async function saveFlyer(eventId, prepared) {
  if (!backendEnabled) return prepared;
  const { uploadFlyer } = await import("./remote");
  return uploadFlyer(eventId, prepared.dataUrl, prepared.type, prepared.name);
}

export async function deleteFlyer(flyer) {
  if (!backendEnabled || !flyer?.path) return;
  const { removeFlyer } = await import("./remote");
  await removeFlyer(flyer.path);
}

export const isPdfFlyer = (flyer) => flyer?.type === "application/pdf";

// Where to show or open a flyer.
export function flyerUrl(flyer) {
  if (!flyer) return null;
  if (flyer.dataUrl) return flyer.dataUrl;
  if (flyer.path && supabase) return supabase.storage.from("event-flyers").getPublicUrl(flyer.path).data.publicUrl;
  return null;
}
