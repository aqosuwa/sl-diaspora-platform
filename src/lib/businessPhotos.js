// Photos for a business listing's gallery, and links to maps and directions.
import { backendEnabled, supabase } from "./supabase";
import { makeId } from "./id";

export const MAX_BUSINESS_PHOTOS = 6;
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
const BUCKET = "business-photos";

function readDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Couldn't read that photo."));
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
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => reject(new Error("That photo couldn't be opened. Try a different one."));
    img.src = dataUrl;
  });
}

export async function prepareBusinessPhoto(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Choose JPG, PNG or WebP photos.");
  if (file.size > 15 * 1024 * 1024) throw new Error("That photo is too large. Choose one under 15 MB.");
  return { id: makeId("bph"), dataUrl: await shrink(await readDataUrl(file)) };
}

async function toBlob(dataUrl) {
  return (await fetch(dataUrl)).blob();
}

// Saves prepared photos for a business; returns what to keep on the listing.
export async function saveBusinessPhotos(memberId, businessId, photos) {
  if (!backendEnabled) return photos.map(({ id, dataUrl }) => ({ id, dataUrl }));
  return Promise.all(
    photos.map(async (p) => {
      const path = `${memberId}/${businessId}/${p.id}.jpg`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, await toBlob(p.dataUrl), { contentType: "image/jpeg", upsert: true });
      if (error) throw error;
      return { id: p.id, path };
    })
  );
}

export function businessPhotoUrl(photo) {
  if (!photo) return null;
  if (photo.dataUrl) return photo.dataUrl;
  if (photo.path && supabase) return supabase.storage.from(BUCKET).getPublicUrl(photo.path).data.publicUrl;
  return null;
}

// Where the business is: its address if given, otherwise its name and city.
export function businessLocation(b) {
  const parts = b.address || b.postcode ? [b.address, b.postcode, b.city] : [b.name, b.city];
  return [...parts.filter(Boolean), "UK"].join(", ");
}

export const mapEmbedUrl = (b) => `https://maps.google.com/maps?q=${encodeURIComponent(businessLocation(b))}&z=15&output=embed`;
export const directionsUrl = (b) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(businessLocation(b))}`;
