import { useState } from "react";
import { Wallet, Briefcase, Star, CalendarDays, MapPin, Check, X, Phone } from "lucide-react";
import { RoleHeader } from "../components/Layout";
import { worker, workerJobs, workerWeek, workerPayouts } from "../data2";
import { useLang } from "../i18n";
import { liveUser } from "../api";
import LiveWorker from "../components/LiveWorker";

// Labour (shromik) dashboard. Prototype only: sample data, nothing is saved.
export default function WorkerDesk() {
  const user = liveUser("worker");
  return user ? <LiveWorker user={user} /> : <SampleWorkerDesk />;
}

function SampleWorkerDesk() {
  const { t, n, tk } = useLang();
  const [jobs, setJobs] = useState(workerJobs);
  const [available, setAvailable] = useState(true);
  const [wage, setWage] = useState(worker.wage);
  const setStatus = (id, status) => setJobs(jobs.map((j) => (j.id === id ? { ...j, status } : j)));
  const kpis = [
    { i: Wallet, v: tk(14600), l: ["এই মাসের আয়", "Earned this month"] },
    { i: Briefcase, v: n(152), l: ["সম্পন্ন কাজ", "Jobs completed"] },
    { i: Star, v: n(worker.rating), l: ["রেটিং", "Rating"] },
    { i: CalendarDays, v: n(workerWeek.filter((d) => d.job).length), l: ["এই সপ্তাহে বুকড দিন", "Days booked this week"] },
  ];
  return (
    <div className="min-h-screen">
      <RoleHeader chip={["শ্রমিক", "Farm worker"]} chipCls="bg-paddy-100 text-soil-700" />
      <div className="mx-auto max-w-6xl p-5 md:p-8">
        <div className="card flex flex-wrap items-center gap-4 p-5">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-paddy-100 text-4xl">👷🏽</div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-leaf-900">{t(worker.name)}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500"><MapPin size={14} /> {t(worker.place)} · {worker.skills.map((s) => <span key={s[1]} className="chip bg-leaf-50 text-leaf-700">{t(s)}</span>)}</div>
          </div>
          <button onClick={() => setAvailable(!available)} className={`flex items-center gap-3 rounded-full px-4 py-2 font-semibold ${available ? "bg-leaf-100 text-leaf-700" : "bg-slate-100 text-slate-500"}`}>
            <span className={`relative h-6 w-11 rounded-full transition ${available ? "bg-leaf-600" : "bg-slate-300"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${available ? "left-5" : "left-0.5"}`} /></span>
            {available ? t("কাজের জন্য প্রস্তুত", "Available for work") : t("এখন ব্যস্ত", "Not available")}
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map(({ i: I, v, l }) => <div key={l[1]} className="card p-5"><I className="text-leaf-600" size={20} /><div className="mt-2 text-2xl font-bold">{v}</div><div className="text-sm text-slate-500">{t(l)}</div></div>)}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-2">
            <h2 className="font-bold">{t("কাজের অনুরোধ", "Job requests")}</h2>
            <div className="mt-3 space-y-3">
              {jobs.map((j) => (
                <div key={j.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><b>{t(j.task)}</b><div className="text-sm text-slate-500">{t(j.farmer)} · {t(j.place)} · {n(j.km)} {t("কিমি", "km")}</div></div>
                    <div className="text-right"><div className="font-bold text-leaf-700">{tk(wage * j.days)}</div><div className="text-xs text-slate-500">{n(j.days)} {t("দিন", j.days === 1 ? "day" : "days")} × {tk(wage)} · {t("শুরু", "from")} {t(j.start)}</div></div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {j.status === "new" && <>
                      <button onClick={() => setStatus(j.id, "accepted")} className="btn-primary py-1.5 text-sm"><Check size={15} /> {t("গ্রহণ করুন", "Accept")}</button>
                      <button onClick={() => setStatus(j.id, "declined")} className="btn-ghost py-1.5 text-sm"><X size={15} /> {t("না", "Decline")}</button>
                    </>}
                    {j.status === "accepted" && <><span className="chip bg-leaf-100 text-leaf-700"><Check size={13} /> {t("গ্রহণ করা হয়েছে", "Accepted")}</span><button className="btn-ghost py-1 text-sm"><Phone size={14} /> {t("কৃষককে কল", "Call farmer")}</button></>}
                    {j.status === "declined" && <span className="chip bg-slate-100 text-slate-500">{t("বাতিল করেছেন", "Declined")}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <div className="card p-5">
              <h3 className="font-bold">{t("এই সপ্তাহের সময়সূচি", "This week")}</h3>
              <div className="mt-3 grid grid-cols-7 gap-1.5 text-center text-xs">
                {workerWeek.map((d) => <div key={d.d[1]} className={`rounded-xl p-2 ${d.job ? "bg-leaf-600 text-white" : "bg-slate-100 text-slate-500"}`}><b>{t(d.d)}</b><div className="mt-1 truncate text-[10px]">{d.job ? t(d.job).split(" ")[0] : t("ফাঁকা", "Free")}</div></div>)}
              </div>
            </div>
            <div className="card p-5">
              <h3 className="font-bold">{t("আমার দৈনিক মজুরি", "My daily wage")}</h3>
              <div className="mt-2 text-3xl font-bold text-leaf-700">{tk(wage)}</div>
              <input type="range" min={400} max={1000} step={50} value={wage} onChange={(e) => setWage(+e.target.value)} className="mt-2 w-full accent-leaf-600" />
              <p className="text-xs text-slate-500">{t("এলাকার গড়: ৳৫৫০–৳৭০০", "Local average: ৳550–৳700")}</p>
            </div>
            <div className="card p-5">
              <h3 className="font-bold">{t("bKash পেমেন্ট", "bKash payments")}</h3>
              <ul className="mt-2 divide-y text-sm">{workerPayouts.map((p) => <li key={p.who[1] + p.amt} className="flex justify-between gap-2 py-2"><span>{t(p.task)}<div className="text-xs text-slate-500">{t(p.who)} · {t(p.ago)}</div></span><b className="text-leaf-700">+{tk(p.amt)}</b></li>)}</ul>
            </div>
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">{t("প্রোটোটাইপ: নমুনা তথ্য।", "Prototype: sample data.")}</p>
      </div>
    </div>
  );
}
