// Lesson videos are links an admin pastes: a YouTube address or a direct .mp4/.webm file. Anything else is refused,
// and YouTube links are turned into the privacy-friendly embed address so the page never runs foreign scripts.
const YT_ID = /^[A-Za-z0-9_-]{11}$/;

export function parseVideo(input) {
  let u;
  try { u = new URL(String(input).trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\.|^m\./, "");
  let id = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else { const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/); id = m?.[1] ?? null; }
  }
  if (id !== null) return YT_ID.test(id) ? { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}` } : null;
  if (/\.(mp4|webm)$/i.test(u.pathname)) return { kind: "file", src: u.href };
  return null;
}

// "Title | link" lines (or an array of {title, url}) become the stored list. Returns {videos} or {error}.
export function parseVideoList(input) {
  const items = Array.isArray(input) ? input : null;
  if (!items || items.length > 40) return { error: "Send a list of up to 40 lessons" };
  const videos = [];
  for (const [i, it] of items.entries()) {
    const title = typeof it?.title === "string" ? it.title.trim() : "";
    if (!title || title.length > 120) return { error: `Lesson ${i + 1}: write a title (120 characters at most)` };
    const v = parseVideo(it?.url);
    if (!v) return { error: `Lesson ${i + 1}: the link must be a YouTube address or a direct https .mp4/.webm file` };
    videos.push({ title, ...v });
  }
  return { videos };
}
