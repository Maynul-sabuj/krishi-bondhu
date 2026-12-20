// Photos and certificates are stored as base64 text. The browser shrinks photos before upload; the limits here protect the server.
import { sniffImage } from "./doctor.js";

export const MAX_PHOTO_BYTES = 500 * 1024;
export const MAX_CERT_BYTES = 3 * 1024 * 1024;

// Returns {mime, data} or {error}. `input` is a bare base64 string or a data URL.
export function readUpload(input, { pdf = false, max = MAX_PHOTO_BYTES } = {}) {
  if (typeof input !== "string" || !input) return { error: "Send a file" };
  const b64 = input.replace(/^data:[a-z]+\/[a-z+.-]+;base64,/i, "");
  if (!/^[A-Za-z0-9+/]+=*$/.test(b64)) return { error: "The file could not be read" };
  const buf = Buffer.from(b64, "base64");
  if (buf.length > max) return { error: `The file is too large (${max >= 1024 * 1024 ? `${max / 1024 / 1024} MB` : `${Math.round(max / 1024)} KB`} at most)` };
  let mime = sniffImage(buf);
  if (!mime && pdf && buf.length > 5 && buf.subarray(0, 5).toString() === "%PDF-") mime = "application/pdf";
  if (!mime) return { error: pdf ? "Use a JPEG, PNG, WebP or PDF file" : "Use a JPEG, PNG or WebP photo" };
  return { mime, data: b64 };
}

export const saveImage = (d, kind, refId, img) =>
  d.run("INSERT INTO product_images (kind, ref_id, mime, data) VALUES (?, ?, ?, ?) ON CONFLICT (kind, ref_id) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data", kind, refId, img.mime, img.data);

export const HAS_IMAGE = (kind, col) => `EXISTS (SELECT 1 FROM product_images pi WHERE pi.kind = '${kind}' AND pi.ref_id = ${col})`;
