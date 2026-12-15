// Lender dashboard backed by the API. Shows only applications farmers consented to share.
import { useState } from "react";
import { api, useApi } from "../api";
import { useLang } from "../i18n";
import { RoleHeader } from "./Layout";
import { Modal } from "./ui";
import { LOAN_STATUS } from "../loanStatus";
import ScoreFactors from "./ScoreFactors";

export default function LiveLender({ user }) {
  const { t, n, tk } = useLang();
  const { data, error, reload } = useApi("/credit/applications");
  const [open, setOpen] = useState(null);
  const [failed, setFailed] = useState(null);
  const apps = data?.applications ?? [];
  const approved = apps.filter((a) => a.status === "approved");
  const kpis = [
    [n(apps.filter((a) => a.status === "pending").length), ["অপেক্ষমাণ আবেদন", "Pending applications"]],
    [n(approved.length), ["অনুমোদিত ঋণ", "Approved loans"]],
    [tk(approved.reduce((sum, a) => sum + a.amount, 0)), ["অনুমোদিত মোট টাকা", "Total amount approved"]],
  ];
  const decide = async (status) => {
    setFailed(null);
    try { await api(`/credit/applications/${open.id}`, { method: "PATCH", body: { status } }); } catch (e) { setFailed(e.message); }
    setOpen(null);
    reload();
  };
  return (
    <div className="min-h-screen">
      <RoleHeader chip={[`ঋণদাতা: ${user.name}`, `Lender: ${user.name}`]} />
      <div className="mx-auto max-w-6xl p-5 md:p-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-2xl font-bold text-leaf-900 md:text-3xl">{t("ঋণদাতা ড্যাশবোর্ড", "Lender dashboard")}</h1>
          <button onClick={reload} className="btn-ghost">{t("রিফ্রেশ", "Refresh")}</button>
        </div>
        {(failed || error) && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || error}</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          {kpis.map(([v, l]) => <div key={l[1]} className="card p-5"><div className="text-2xl font-bold">{v}</div><div className="text-sm text-slate-500">{t(l)}</div></div>)}
        </div>
        <div className="mt-6 space-y-3">
          {data && apps.length === 0 && <p className="card p-5 text-slate-500">{t("এখনও কোনো আবেদন নেই।", "No applications yet.")}</p>}
          {apps.map((a) => (
            <div key={a.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
              <div><b>LA-{a.id}</b> · {a.farmer_name}<div className="text-sm text-slate-500">{a.district} · {a.purpose}</div></div>
              <div className="font-bold">{tk(a.amount)}</div>
              <div className="text-sm">{t("স্কোর", "Score")} <b>{n(a.credit.score)}</b></div>
              <span className={`chip ${LOAN_STATUS[a.status][1]}`}>{t(LOAN_STATUS[a.status][0])}</span>
              <button onClick={() => setOpen(a)} className="btn-ghost py-1 text-sm">{t("দেখুন", "Review")}</button>
            </div>
          ))}
        </div>
      </div>
      {open && (
        <Modal wide onClose={() => setOpen(null)}>
          <h3 className="text-xl font-bold">{open.farmer_name} · {tk(open.amount)}</h3>
          <p className="text-sm text-slate-500">{open.district} · {open.purpose}</p>
          <div className="mt-4 text-5xl font-bold text-leaf-700">{n(open.credit.score)}</div>
          <p className="text-xs text-slate-500">{t("আবেদনের সময়ের স্কোর", "Score at the time of application")}</p>
          <ScoreFactors factors={open.credit.factors} />
          {open.status === "pending" && (
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button onClick={() => decide("declined")} className="btn-ghost">{t("বাতিল", "Decline")}</button>
              <button onClick={() => decide("approved")} className="btn-primary">{t("অনুমোদন দিন", "Approve")}</button>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
