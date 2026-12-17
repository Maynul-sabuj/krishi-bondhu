// Farmer side of labour hiring, backed by the API: browse workers, send requests, finish jobs.
import { useState } from "react";
import { api, useApi } from "../api";
import { skills } from "../data2";
import { useLang } from "../i18n";
import { PageTitle } from "./Layout";
import { Modal, Field, inputCls } from "./ui";
import { HIRE_STATUS } from "../hireStatus";
import RateStars, { AvgRating } from "./RateStars";
import { findRating } from "../ratings";

const today = () => new Date().toISOString().slice(0, 10);

export default function LiveLabour() {
  const { t, n, tk } = useLang();
  const workers = useApi("/labour/workers");
  const requests = useApi("/labour/requests");
  const rated = useApi("/ratings/mine");
  const [hire, setHire] = useState(null);
  const [error, setError] = useState(null);
  const [days, setDays] = useState(3);
  const [failed, setFailed] = useState(null);

  const reloadAll = () => { workers.reload(); requests.reload(); };
  const send = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    setError(null);
    try {
      await api("/labour/requests", { method: "POST", body: { worker_id: hire.user_id, skill: Number(f.get("skill")), start_date: f.get("start_date"), days } });
      setHire(null);
      reloadAll();
    } catch (err) {
      setError(err.message);
    }
  };
  const act = async (id, action) => {
    setFailed(null);
    try { await api(`/labour/requests/${id}/${action}`, { method: "POST" }); } catch (e) { setFailed(e.message); }
    reloadAll();
  };

  return (
    <>
      <PageTitle title={["কৃষি শ্রমিক", "Farm labour"]} sub={["শ্রমিকদের কাছে কাজের অনুরোধ পাঠান", "Send work requests to farm workers"]}>
        <button onClick={reloadAll} className="btn-ghost">{t("রিফ্রেশ", "Refresh")}</button>
      </PageTitle>
      <p className="mb-4 text-xs text-slate-500">{t("মজুরি ডেমো মাত্র, কোনো টাকা লেনদেন হয় না।", "Wages are a demo. No money moves.")}</p>
      {(workers.error || requests.error || failed) && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{workers.error || requests.error || failed}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {workers.data?.workers.map((w) => (
          <div key={w.user_id} className="card p-5">
            <div className="flex items-start justify-between gap-2">
              <div><b>{w.name}</b><div className="text-sm text-slate-500">{w.district} · {n(w.jobs)} {t("কাজ", "jobs")}</div><AvgRating value={w.rating} count={w.rating_count} /></div>
              <span className={`chip ${w.available ? "bg-leaf-100 text-leaf-700" : "bg-slate-100 text-slate-500"}`}>{w.available ? t("খালি", "Available") : t("ব্যস্ত", "Busy")}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">{w.skills.map((s) => <span key={s} className="chip bg-paddy-100 text-soil-700">{t(skills[s])}</span>)}</div>
            <div className="mt-4 flex items-center justify-between">
              <div><span className="text-xl font-bold text-leaf-700">{tk(w.wage)}</span><span className="text-sm text-slate-500">/{t("দিন", "day")}</span></div>
              <button disabled={!w.available || w.skills.length === 0} onClick={() => { setHire(w); setError(null); }} className="btn-primary py-1.5 disabled:opacity-40">{t("ভাড়া করুন", "Hire")}</button>
            </div>
          </div>
        ))}
        {workers.data?.workers.length === 0 && <p className="col-span-full text-slate-500">{t("কোনো শ্রমিক নেই।", "No workers yet.")}</p>}
      </div>

      {requests.data?.requests.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-xl font-bold text-leaf-900">{t("আমার অনুরোধ", "My requests")}</h2>
          <div className="space-y-3">
            {requests.data.requests.map((h) => (
              <div key={h.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
                <div><b>{h.worker_name}</b> · {t(skills[h.skill])}<div className="text-sm text-slate-500">{h.start_date} · {n(h.days)} {t("দিন", "days")}</div></div>
                <div className="font-bold">{tk(h.wage * h.days)}</div>
                <span className={`chip ${HIRE_STATUS[h.status][1]}`}>{t(HIRE_STATUS[h.status][0])}</span>
                <div className="flex gap-2">
                  {h.status === "completed" && <RateStars kind="hire" refId={h.id} stars={findRating(rated.data, "hire", h.id)} onDone={() => { rated.reload(); workers.reload(); }} />}
                  {h.status === "accepted" && <button onClick={() => act(h.id, "complete")} className="btn-primary py-1.5 text-sm">{t("কাজ শেষ", "Mark done")}</button>}
                  {["pending", "accepted"].includes(h.status) && <button onClick={() => act(h.id, "cancel")} className="btn-ghost py-1.5 text-sm">{t("বাতিল", "Cancel")}</button>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {hire && (
        <Modal onClose={() => setHire(null)}>
          <form onSubmit={send} className="space-y-4">
            <h3 className="text-xl font-bold">{hire.name}</h3>
            <Field label={t("কাজের ধরন", "Type of work")}><select name="skill" className={inputCls}>{hire.skills.map((s) => <option key={s} value={s}>{t(skills[s])}</option>)}</select></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("শুরুর তারিখ", "Start date")}><input name="start_date" type="date" required min={today()} defaultValue={today()} className={inputCls} /></Field>
              <Field label={t("কত দিন", "Days")}><input type="number" min={1} max={60} value={days} onChange={(e) => setDays(Math.max(1, Math.min(60, Math.round(Number(e.target.value)) || 1)))} className={inputCls} /></Field>
            </div>
            <div className="flex justify-between rounded-xl bg-leaf-50 p-3 font-semibold"><span>{t("মোট মজুরি", "Total wages")}</span><span className="text-leaf-700">{tk(hire.wage * days)}</span></div>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
            <button className="btn-primary w-full">{t("অনুরোধ পাঠান", "Send request")}</button>
          </form>
        </Modal>
      )}
    </>
  );
}
