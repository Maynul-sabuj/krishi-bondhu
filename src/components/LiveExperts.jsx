// Farmer side of expert advice, backed by the API: ask a verified expert, read the reply.
import { useState } from "react";
import { api, useApi } from "../api";
import { useLang } from "../i18n";
import { PageTitle } from "./Layout";
import { Modal, Field, inputCls } from "./ui";
import RateStars, { AvgRating } from "./RateStars";
import { findRating } from "../ratings";

export default function LiveExperts() {
  const { t, n } = useLang();
  const experts = useApi("/experts");
  const items = useApi("/experts/consultations");
  const rated = useApi("/ratings/mine");
  const [pick, setPick] = useState(null);
  const [error, setError] = useState(null);

  const send = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    setError(null);
    try {
      await api("/experts/consultations", { method: "POST", body: { expert_id: pick.user_id, crop: f.get("crop"), question: f.get("question") } });
      setPick(null);
      items.reload();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <PageTitle title={["বিশেষজ্ঞ পরামর্শ", "Expert advice"]} sub={["যাচাইকৃত বিশেষজ্ঞকে লিখিত প্রশ্ন পাঠান", "Send a written question to a verified expert"]}>
        <button onClick={() => { experts.reload(); items.reload(); }} className="btn-ghost">{t("রিফ্রেশ", "Refresh")}</button>
      </PageTitle>
      <p className="mb-4 text-xs text-slate-500">{t("বিশেষজ্ঞের উত্তর সাধারণ পরামর্শ। কড়া কীটনাশক ব্যবহারের আগে স্থানীয় কৃষি অফিসে যাচাই করুন।", "Replies are general advice. Check with your local agriculture office before using strong chemicals.")}</p>
      {(experts.error || items.error) && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{experts.error || items.error}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {experts.data?.experts.map((x) => (
          <div key={x.user_id} className="card p-5">
            <b>{x.name}</b>
            <div className="flex items-center justify-between text-sm text-slate-500"><span>{x.district}</span><AvgRating value={x.rating} count={x.rating_count} /></div>
            <div className="mt-3 flex items-center justify-between"><span className="chip bg-paddy-100 text-soil-700">{x.field}</span><span className="text-sm text-slate-500">{n(x.answered)} {t("উত্তর", "answered")}</span></div>
            <button onClick={() => { setPick(x); setError(null); }} className="btn-primary mt-4 w-full">{t("প্রশ্ন করুন", "Ask a question")}</button>
          </div>
        ))}
        {experts.data?.experts.length === 0 && <p className="col-span-full text-slate-500">{t("এখনও কোনো যাচাইকৃত বিশেষজ্ঞ নেই।", "No verified experts yet.")}</p>}
      </div>

      {items.data?.consultations.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-xl font-bold text-leaf-900">{t("আমার প্রশ্ন", "My questions")}</h2>
          <div className="space-y-3">
            {items.data.consultations.map((c) => (
              <div key={c.id} className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b>{c.crop} · {c.expert_name}</b>
                  <span className={`chip ${c.status === "answered" ? "bg-leaf-100 text-leaf-700" : "bg-paddy-100 text-soil-700"}`}>{c.status === "answered" ? t("উত্তর এসেছে", "Answered") : t("অপেক্ষমাণ", "Waiting")}</span>
                </div>
                <p className="mt-1 whitespace-pre-line text-sm">{c.question}</p>
                {c.reply && <p className="mt-3 whitespace-pre-line rounded-xl bg-leaf-50 p-3 text-sm text-leaf-800">{c.reply}</p>}
                {c.status === "answered" && <div className="mt-3"><RateStars kind="consult" refId={c.id} stars={findRating(rated.data, "consult", c.id)} onDone={() => { rated.reload(); experts.reload(); }} /></div>}
              </div>
            ))}
          </div>
        </>
      )}

      {pick && (
        <Modal onClose={() => setPick(null)}>
          <form onSubmit={send} className="space-y-4">
            <h3 className="text-xl font-bold">{pick.name}</h3>
            <Field label={t("ফসল", "Crop")}><input name="crop" required maxLength={60} className={inputCls} /></Field>
            <Field label={t("সমস্যা লিখুন", "Describe the problem")}><textarea name="question" required maxLength={1000} rows={4} className={inputCls} /></Field>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
            <button className="btn-primary w-full">{t("পাঠান", "Send")}</button>
          </form>
        </Modal>
      )}
    </>
  );
}
