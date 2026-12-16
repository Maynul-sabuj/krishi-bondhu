// Worker dashboard backed by the API: profile settings and incoming job requests.
import { useState } from "react";
import { api, useApi } from "../api";
import { skills } from "../data2";
import { useLang } from "../i18n";
import { RoleHeader } from "./Layout";
import { HIRE_STATUS } from "../hireStatus";

export default function LiveWorker({ user }) {
  const { t, n, tk } = useLang();
  const me = useApi("/labour/me");
  const requests = useApi("/labour/requests");
  const [failed, setFailed] = useState(null);
  const [draft, setDraft] = useState(null); // wage shown while the slider is dragged
  const p = me.data?.profile;

  const save = async (patch) => {
    setFailed(null);
    try { await api("/labour/me", { method: "PUT", body: patch }); } catch (e) { setFailed(e.message); }
    me.reload();
  };
  const act = async (id, action) => {
    setFailed(null);
    try { await api(`/labour/requests/${id}/${action}`, { method: "POST" }); } catch (e) { setFailed(e.message); }
    requests.reload();
  };
  const reqs = requests.data?.requests ?? [];
  const earned = reqs.filter((r) => r.status === "completed").reduce((s, r) => s + r.wage * r.days, 0);

  return (
    <div className="min-h-screen">
      <RoleHeader chip={["শ্রমিক", "Farm worker"]} chipCls="bg-paddy-100 text-soil-700" />
      <div className="mx-auto max-w-4xl space-y-6 p-5 md:p-8">
        {(failed || me.error || requests.error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || me.error || requests.error}</p>}
        {p && (
          <div className="card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h1 className="text-2xl font-bold text-leaf-900">{user.name}</h1><div className="text-sm text-slate-500">{user.district}</div></div>
              <button onClick={() => save({ available: !p.available })} className={`rounded-full px-4 py-2 font-semibold ${p.available ? "bg-leaf-100 text-leaf-700" : "bg-slate-100 text-slate-500"}`}>
                {p.available ? t("কাজের জন্য প্রস্তুত", "Available for work") : t("এখন ব্যস্ত", "Not available")}
              </button>
            </div>
            <div>
              <div className="mb-2 text-sm font-semibold">{t("আমি যে কাজ করি", "Work I do")}</div>
              <div className="flex flex-wrap gap-2">
                {skills.map((s, i) => {
                  const on = p.skills.includes(i);
                  return <button key={s[1]} aria-pressed={on} onClick={() => save({ skills: on ? p.skills.filter((x) => x !== i) : [...p.skills, i] })} className={`chip px-3 py-1.5 text-sm ${on ? "bg-leaf-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{t(s)}</button>;
                })}
              </div>
              {p.skills.length === 0 && <p className="mt-2 text-xs text-slate-500">{t("কমপক্ষে একটি কাজ বেছে নিন, নইলে কৃষক আপনাকে ভাড়া করতে পারবেন না।", "Pick at least one kind of work, or farmers cannot hire you.")}</p>}
            </div>
            <div>
              <div className="text-sm font-semibold">{t("আমার দৈনিক মজুরি", "My daily wage")}: <span className="text-leaf-700">{tk(draft ?? p.wage)}</span></div>
              <input type="range" min={400} max={1000} step={50} value={draft ?? p.wage} onChange={(e) => setDraft(Number(e.target.value))} onPointerUp={() => draft !== null && save({ wage: draft }).then(() => setDraft(null))} onKeyUp={() => draft !== null && save({ wage: draft }).then(() => setDraft(null))} aria-label={t("দৈনিক মজুরি", "Daily wage")} className="mt-2 w-full accent-leaf-600" />
            </div>
          </div>
        )}
        <div className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">{t("কাজের অনুরোধ", "Job requests")}</h2>
            <span className="text-sm text-slate-500">{t("সম্পন্ন কাজের মজুরি", "Wages for completed jobs")}: <b className="text-leaf-700">{tk(earned)}</b></span>
          </div>
          <div className="mt-3 space-y-3">
            {requests.data && reqs.length === 0 && <p className="text-slate-500">{t("এখনও কোনো অনুরোধ নেই।", "No requests yet.")}</p>}
            {reqs.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4">
                <div><b>{t(skills[h.skill])}</b><div className="text-sm text-slate-500">{h.farmer_name} · {h.farmer_district} · {h.start_date} · {n(h.days)} {t("দিন", "days")}</div></div>
                <div className="font-bold text-leaf-700">{tk(h.wage * h.days)}</div>
                <span className={`chip ${HIRE_STATUS[h.status][1]}`}>{t(HIRE_STATUS[h.status][0])}</span>
                {h.status === "pending" && (
                  <div className="flex gap-2">
                    <button onClick={() => act(h.id, "accept")} className="btn-primary py-1.5 text-sm">{t("গ্রহণ করুন", "Accept")}</button>
                    <button onClick={() => act(h.id, "decline")} className="btn-ghost py-1.5 text-sm">{t("না", "Decline")}</button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <button onClick={requests.reload} className="btn-ghost mt-4 py-1 text-sm">{t("রিফ্রেশ", "Refresh")}</button>
        </div>
      </div>
    </div>
  );
}
