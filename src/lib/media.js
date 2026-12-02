// Photos, short videos and files people attach to chat messages.
import { makeId } from "./id";

export const CHAT_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.pdf,.doc,.docx,.xls,.xlsx,.txt";
export const MAX_ATTACHMENTS = 4;
export const MAX_VIDEO_SECONDS = 60;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const DOC_TYPES = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain",
};

export function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function readDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error(`Couldn't read ${file.name}.`));
    r.readAsDataURL(file);
  });
}

// Downscale photos so they're quick to send and view.
function shrink(dataUrl, maxSide = 1600, quality = 0.82) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function videoDuration(url) {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => resolve(v.duration);
    v.onerror = () => resolve(NaN);
    v.src = url;
  });
}

// Returns an attachment ready to send, or throws an Error with a message for people.
export async function prepareAttachment(file) {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const id = makeId("att");
  if (/^image\//.test(file.type)) {
    if (file.size > MAX_IMAGE_BYTES) throw new Error(`${file.name} is too large. Photos can be up to ${formatBytes(MAX_IMAGE_BYTES)}.`);
    if (file.type === "image/gif") {
      if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name} is too large. GIFs can be up to 5 MB.`);
      const dataUrl = await readDataUrl(file);
      return { id, kind: "image", name: file.name, size: file.size, type: file.type, dataUrl };
    }
    const dataUrl = await shrink(await readDataUrl(file));
    const size = Math.round((dataUrl.length - dataUrl.indexOf(",") - 1) * 0.75);
    return { id, kind: "image", name: file.name.replace(/\.\w+$/, ".jpg"), size, type: "image/jpeg", dataUrl };
  }
  if (/^video\//.test(file.type)) {
    if (file.size > MAX_VIDEO_BYTES) throw new Error(`${file.name} is too large. Videos can be up to ${formatBytes(MAX_VIDEO_BYTES)}.`);
    const localUrl = URL.createObjectURL(file);
    const duration = await videoDuration(localUrl);
    if (!(duration > 0)) {
      URL.revokeObjectURL(localUrl);
      throw new Error(`${file.name} couldn't be played. Try an MP4 video.`);
    }
    if (duration > MAX_VIDEO_SECONDS + 0.5) {
      URL.revokeObjectURL(localUrl);
      throw new Error(`${file.name} is ${Math.round(duration)} seconds long. Videos can be up to 1 minute.`);
    }
    return { id, kind: "video", name: file.name, size: file.size, type: file.type, duration: Math.round(duration), file, localUrl };
  }
  if (DOC_TYPES[ext]) {
    if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} is too large. Files can be up to ${formatBytes(MAX_FILE_BYTES)}.`);
    return { id, kind: "file", name: file.name, size: file.size, type: file.type || DOC_TYPES[ext], file, localUrl: URL.createObjectURL(file) };
  }
  throw new Error(`${file.name} isn't supported. Send photos, videos up to 1 minute, or PDF, Word, Excel and text files.`);
}

// Turn web addresses in a message into links.
const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;
export function splitLinks(text) {
  const parts = [];
  let last = 0;
  (text || "").replace(URL_RE, (m, _g, offset) => {
    if (offset > last) parts.push({ text: text.slice(last, offset) });
    parts.push({ href: m, text: m });
    last = offset + m.length;
    return m;
  });
  if (last < (text || "").length) parts.push({ text: text.slice(last) });
  return parts;
}
