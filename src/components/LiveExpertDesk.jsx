// Expert dashboard backed by the API: incoming questions and replies.
import { useState } from "react";
import { api, useApi } from "../api";
import { useLang } from "../i18n";
import { RoleHeader } from "./Layout";
import { Modal } from "./ui";
import CertificateUpload from "./CertificateUpload";

export default function LiveExpertDesk({ user }) {
  const { t, n } = useLang();
  const me = useApi("/experts/me");
  const items = useApi("/experts/consultations");
  const [open, setOpen] = useState(null);
  const [answer, setAnswer] = useState("");
  const [tab, setTab] = useState("open");
  const [failed, setFailed] = useState(null);
  const all = items.data?.consultations ?? [];
  const shown = all.filter((c) => c.status === tab);

  const send = async () => {
    setFailed(null);
    try {
      await api(`/experts/consultations/${open.id}/reply`, { method: "POST", body: { reply: answer } });
      setOpen(null);
      setAnswer("");
    } catch (e) {
      setFailed(e.message);
    }
    items.reload();
  };
  const saveField = async (e) => {
    const field = e.target.value.trim();
    if (!field || field === me.data?.profile.field) return;
    setFailed(null);
    try { await api("/experts/me", { method: "PUT", body: { field } }); } catch (err) { setFailed(err.message); }
    me.reload();
  };
  const p = me.data?.profile;

  return (
    <div className="min-h-screen">
      <RoleHeader chip={["বিশেষজ্ঞ", "Expert"]} chipCls="bg-sky-50 text-sky-700" />
      <div className="mx-auto max-w-4xl space-y-6 p-5 md:p-8">
        {(failed || me.error || items.error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || me.error || items.error}</p>}
        {p && (
          <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
            <div><h1 className="text-2xl font-bold text-leaf-900">{user.name}</h1><div className="text-sm text-slate-500">{user.district}</div></div>
            <label className="text-sm">{t("বিশেষজ্ঞতার ক্ষেত্র", "Field of expertise")}
              <input key={p.field} defaultValue={p.field} maxLength={60} onBlur={saveField} className="mt-1 block rounded-xl border border-slate-300 px-3 py-2" />
            </label>
            <span className={`chip ${p.verified ? "bg-leaf-100 text-leaf-700" : "bg-paddy-100 text-soil-700"}`}>{p.verified ? t("যাচাইকৃত", "Verified") : t("যাচাই অপেক্ষমাণ: কৃষকরা এখনও আপনাকে দেখতে পাবেন না", "Pending verification: farmers cannot see you yet")}</span>
          </div>
        )}
        <CertificateUpload userId={user.id} />
        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">{t("কৃষকদের প্রশ্ন", "Farmer questions")}</h2>
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
              {[["open", ["অপেক্ষমাণ", "Waiting"]], ["answered", ["উত্তর দেওয়া", "Answered"]]].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1 ${tab === k ? "bg-white text-leaf-700 shadow-sm" : "text-slate-500"}`}>{t(l)} ({n(all.filter((c) => c.status === k).length)})</button>)}
            </div>
          </div>
          <div className="mt-3 space-y-3">
            {items.data && shown.length === 0 && <p className="py-6 text-center text-slate-500">{t("কোনো প্রশ্ন নেই।", "No questions here.")}</p>}
            {shown.map((c) => (
              <div key={c.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><b>{c.farmer_name}</b> <span className="text-sm text-slate-500">· {c.farmer_district} · {c.crop}</span></div>
                  {c.status === "open" && <button onClick={() => { setOpen(c); setAnswer(""); }} className="btn-primary py-1.5 text-sm">{t("উত্তর দিন", "Respond")}</button>}
                </div>
                <p className="mt-1 whitespace-pre-line text-sm">{c.question}</p>
                {c.reply && <p className="mt-2 whitespace-pre-line rounded-xl bg-leaf-50 p-3 text-sm text-leaf-800">{c.reply}</p>}
              </div>
            ))}
          </div>
          <button onClick={() => { items.reload(); me.reload(); }} className="btn-ghost mt-4 py-1 text-sm">{t("রিফ্রেশ", "Refresh")}</button>
        </div>
      </div>
      {open && (
        <Modal wide onClose={() => setOpen(null)}>
          <h3 className="text-xl font-bold">{open.farmer_name} · {open.crop}</h3>
          <p className="mt-3 whitespace-pre-line rounded-xl bg-slate-50 p-3">{open.question}</p>
          <textarea rows={5} maxLength={2000} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={t("আপনার পরামর্শ লিখুন…", "Write your advice…")} aria-label={t("আপনার পরামর্শ", "Your advice")} className="mt-3 w-full rounded-xl border border-slate-300 p-3" />
          <button disabled={!answer.trim()} onClick={send} className="btn-primary mt-3 w-full disabled:opacity-50">{t("পরামর্শ পাঠান", "Send advice")}</button>
        </Modal>
      )}
    </div>
  );
}
