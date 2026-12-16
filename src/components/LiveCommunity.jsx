// Farmer community backed by the API: posts, replies, likes.
import { useState } from "react";
import { Heart, MessageCircle, BadgeCheck, Send, Trash2 } from "lucide-react";
import { api, useApi } from "../api";
import { useLang } from "../i18n";
import { PageTitle } from "./Layout";

const TAGS = { question: ["প্রশ্ন", "Question"], success: ["সাফল্য", "Success"], market: ["বাজার", "Market"] };

export default function LiveCommunity() {
  const { t, n } = useLang();
  const { data, error, reload } = useApi("/community/posts");
  const [draft, setDraft] = useState("");
  const [tag, setTag] = useState("question");
  const [failed, setFailed] = useState(null);

  // Runs an API call, shows its error if any, reloads. Resolves to true on success.
  const run = async (path, method = "POST", body) => {
    setFailed(null);
    try {
      await api(path, { method, body });
      return true;
    } catch (e) {
      setFailed(e.message);
      return false;
    } finally {
      reload();
    }
  };
  const post = async (e) => {
    e.preventDefault();
    if (await run("/community/posts", "POST", { tag, body: draft })) setDraft("");
  };
  const ago = (s) => {
    const min = Math.max(0, Math.round((Date.now() - new Date(`${s.replace(" ", "T")}Z`)) / 60000));
    if (min < 1) return t("এইমাত্র", "Just now");
    if (min < 60) return t(`${n(min)} মিনিট আগে`, `${min} min ago`);
    if (min < 1440) return t(`${n(Math.round(min / 60))} ঘণ্টা আগে`, `${Math.round(min / 60)} h ago`);
    return t(`${n(Math.round(min / 1440))} দিন আগে`, `${Math.round(min / 1440)} d ago`);
  };

  return (
    <>
      <PageTitle title={["কৃষক কমিউনিটি", "Farmer community"]} sub={["প্রশ্ন করুন, অভিজ্ঞতা শেয়ার করুন", "Ask, and share what worked"]}>
        <button onClick={reload} className="btn-ghost">{t("রিফ্রেশ", "Refresh")}</button>
      </PageTitle>
      <div className="mx-auto max-w-3xl space-y-4">
        {(failed || error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || error}</p>}
        <form onSubmit={post} className="card p-4">
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} rows={2} required aria-label={t("নতুন পোস্ট", "New post")} placeholder={t("আপনার প্রশ্ন বা অভিজ্ঞতা লিখুন…", "Write a question or share an experience…")} className="w-full resize-none rounded-xl border border-slate-200 p-3" />
          <div className="mt-2 flex items-center justify-between gap-2">
            <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label={t("ধরন", "Type")} className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm">
              {Object.entries(TAGS).map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}
            </select>
            <button className="btn-primary py-1.5"><Send size={16} /> {t("পোস্ট করুন", "Post")}</button>
          </div>
        </form>
        {data?.posts.length === 0 && <p className="card p-5 text-slate-500">{t("এখনও কোনো পোস্ট নেই। প্রথম পোস্টটি আপনার হোক।", "No posts yet. Be the first.")}</p>}
        {data?.posts.map((p) => <Post key={p.id} p={p} t={t} n={n} ago={ago} run={run} />)}
      </div>
    </>
  );
}

function Post({ p, t, n, ago, run }) {
  const [open, setOpen] = useState(false);
  const reply = async (e) => {
    e.preventDefault();
    const form = e.target;
    if (await run(`/community/posts/${p.id}/replies`, "POST", { body: new FormData(form).get("body") })) form.reset();
  };
  return (
    <article className="card p-5">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-full bg-leaf-100 font-bold text-leaf-700">{p.author_name.charAt(0)}</div>
        <div><b>{p.author_name}</b><div className="text-xs text-slate-500">{p.district} · {ago(p.created_at)}</div></div>
        <span className="chip ml-auto bg-paddy-100 text-soil-700">{t(TAGS[p.tag])}</span>
      </div>
      <p className="mt-3 whitespace-pre-line">{p.body}</p>
      {p.replies.map((r) => (
        <div key={r.id} className={`mt-3 rounded-xl p-3 text-sm ${r.expert ? "bg-leaf-50" : "bg-slate-50"}`}>
          <b className="inline-flex items-center gap-1">{r.author_name} {r.expert && <BadgeCheck size={14} className="text-leaf-600" aria-label={t("যাচাইকৃত বিশেষজ্ঞ", "Verified expert")} />}</b>
          <p className="whitespace-pre-line">{r.body}</p>
        </div>
      ))}
      <div className="mt-3 flex items-center gap-5 border-t pt-3 text-sm text-slate-500">
        <button onClick={() => run(`/community/posts/${p.id}/like`)} aria-pressed={p.liked} className={`flex items-center gap-1 ${p.liked ? "text-red-500" : ""}`}><Heart size={16} className={p.liked ? "fill-red-500" : ""} /> {n(p.likes)}</button>
        <button onClick={() => setOpen(!open)} className="flex items-center gap-1"><MessageCircle size={16} /> {n(p.replies.length)} {t("উত্তর", "Reply")}</button>
        {p.mine && <button onClick={() => window.confirm(t("পোস্ট মুছে ফেলবেন?", "Delete this post?")) && run(`/community/posts/${p.id}`, "DELETE")} className="ml-auto flex items-center gap-1 text-slate-400 hover:text-red-500"><Trash2 size={15} /> {t("মুছুন", "Delete")}</button>}
      </div>
      {open && (
        <form onSubmit={reply} className="mt-3 flex gap-2">
          <input name="body" required maxLength={500} aria-label={t("আপনার উত্তর", "Your reply")} className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2" />
          <button className="btn-primary py-1.5">{t("পাঠান", "Send")}</button>
        </form>
      )}
    </article>
  );
}
