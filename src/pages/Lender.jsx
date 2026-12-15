import { useState } from "react";
import { Link } from "react-router-dom";
import { Landmark, TrendingUp, Users, AlertTriangle, CheckCircle2, X , LogOut } from "lucide-react";
import { Logo } from "../components/Layout";
import { Modal } from "../components/ui";
import { loanApplicants } from "../data2";
import { credit } from "../data";
import { useLang, LangToggle } from "../i18n";
import { liveUser } from "../api";
import LiveLender from "../components/LiveLender";

const riskCls = { low: "bg-leaf-100 text-leaf-700", medium: "bg-paddy-100 text-soil-700", high: "bg-red-50 text-red-600" };
const riskTxt = { low: ["কম ঝুঁকি", "Low risk"], medium: ["মাঝারি", "Medium"], high: ["বেশি ঝুঁকি", "High risk"] };
const statusTxt = { pending: ["অপেক্ষমাণ", "Pending"], approved: ["অনুমোদিত", "Approved"], review: ["পর্যালোচনা", "In review"], declined: ["বাতিল", "Declined"] };

export default function Lender() {
  const user = liveUser("lender");
  return user ? <LiveLender user={user} /> : <SampleLender />;
}

function SampleLender() {
  const { t, n, tk } = useLang();
  const [apps, setApps] = useState(loanApplicants);
  const [open, setOpen] = useState(null);
  const decide = (id, status) => { setApps(apps.map((a) => (a.id === id ? { ...a, status } : a))); setOpen(null); };
  const kpis = [
    { i: Landmark, v: tk(1840000), l: ["সক্রিয় ঋণ পোর্টফোলিও", "Active portfolio"] },
    { i: Users, v: n(64), l: ["সক্রিয় কৃষক ঋণগ্রহীতা", "Active farmer borrowers"] },
    { i: TrendingUp, v: `${n(97.2)}%`, l: ["সময়মত পরিশোধ", "On-time repayment"] },
    { i: AlertTriangle, v: n(2), l: ["প্রাথমিক ঝুঁকি সতর্কতা", "Early-risk alerts"] },
  ];
  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-5 py-3">
        <Logo />
        <div className="flex flex-wrap items-center gap-3"><LangToggle /><span className="chip bg-blue-50 text-blue-700">{t("ঋণদাতা: ব্র্যাক ক্ষুদ্রঋণ (ঝিনাইদহ শাখা)", "Lender: BRAC Microfinance (Jhenaidah)")}</span><Link to="/login" className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"><LogOut size={15} /> {t("লগআউট", "Log out")}</Link></div>
      </header>
      <div className="mx-auto max-w-6xl p-5 md:p-8">
        <h1 className="text-2xl font-bold text-leaf-900 md:text-3xl">{t("ঋণদাতা ড্যাশবোর্ড", "Lender dashboard")}</h1>
        <p className="mb-6 text-slate-500">{t("কৃষকের সম্মতিতে শেয়ার করা, ব্যাখ্যাযোগ্য AI ক্রেডিট প্রোফাইল", "Explainable AI credit profiles, shared with each farmer's consent")}</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map(({ i: I, v, l }) => <div key={l[1]} className="card p-5"><I className="text-leaf-600" size={20} /><div className="mt-2 text-2xl font-bold">{v}</div><div className="text-sm text-slate-500">{t(l)}</div></div>)}
        </div>
        <div className="card mt-6 overflow-x-auto p-5">
          <h2 className="mb-3 font-bold">{t("নতুন ঋণ আবেদন", "Loan applications")}</h2>
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="text-left text-slate-500"><th className="pb-2">{t("আবেদন", "Application")}</th><th>{t("কৃষক", "Farmer")}</th><th>{t("পরিমাণ", "Amount")}</th><th>{t("স্কোর", "Score")}</th><th>{t("ঝুঁকি", "Risk")}</th><th>{t("অবস্থা", "Status")}</th><th /></tr></thead>
            <tbody>
              {apps.map((a) => (
                <tr key={a.id} className="border-t">
                  <td className="py-3 font-mono text-xs">{a.id}</td>
                  <td><b>{t(a.name)}</b><div className="text-xs text-slate-500">{t(a.place)}</div></td>
                  <td>{tk(a.amount)}<div className="text-xs text-slate-500">{t(a.purpose)}</div></td>
                  <td className="font-bold">{n(a.score)}</td>
                  <td><span className={`chip ${riskCls[a.risk]}`}>{t(riskTxt[a.risk])}</span></td>
                  <td>{t(statusTxt[a.status])}</td>
                  <td className="text-right"><button onClick={() => setOpen(a)} className="btn-ghost py-1 text-sm">{t("দেখুন", "Review")}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {open && (
        <Modal wide onClose={() => setOpen(null)}>
          <h3 className="text-xl font-bold">{t(open.name)} · {tk(open.amount)}</h3>
          <p className="text-sm text-slate-500">{t(open.place)} · {t(open.purpose)} · {t("এই মৌসুমে বিক্রি", "Sales this season")} {tk(open.sales)}</p>
          <div className="mt-4 flex items-center gap-4"><div className="text-5xl font-bold text-leaf-700">{n(open.score)}</div><span className={`chip ${riskCls[open.risk]}`}>{t(riskTxt[open.risk])}</span></div>
          <h4 className="mt-4 font-semibold">{t("স্কোরের ব্যাখ্যা", "Why this score")}</h4>
          <div className="mt-2 space-y-2">{credit.factors.map((f) => { const v = Math.round(f.v * (open.score / credit.score)); return <div key={f.k[1]}><div className="flex justify-between text-sm"><span>{t(f.k)}</span><span>{n(Math.min(v, 99))}</span></div><div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-leaf-500" style={{ width: `${Math.min(v, 99)}%` }} /></div></div>; })}</div>
          <p className="mt-3 text-xs text-slate-500">{t("প্রোটোটাইপ: নমুনা ব্যাখ্যা। আসল মডেল ১১ ডিসেম্বর থেকে তৈরি হবে।", "Prototype: sample explanation. The real model is built from Dec 11.")}</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button onClick={() => decide(open.id, "declined")} className="btn-ghost"><X size={16} /> {t("বাতিল", "Decline")}</button>
            <button onClick={() => decide(open.id, "approved")} className="btn-primary"><CheckCircle2 size={16} /> {t("অনুমোদন দিন", "Approve")}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
