// Shrink a phone photo before upload: 960 px and JPEG quality 0.72 keeps a crop photo near 100 KB.
export function shrinkPhoto(file, max = 960, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("unreadable")); };
    img.src = url;
  });
}


// A certificate may be a photo (shrunk to 1600 px so the text stays readable) or a PDF (3 MB at most).
export async function readCertificate(file) {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    if (file.size > 3 * 1024 * 1024) throw new Error("big");
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error("unreadable"));
      r.readAsDataURL(file);
    });
  }
  return shrinkPhoto(file, 1600, 0.8);
}
