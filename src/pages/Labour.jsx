import { useState } from "react";
import { MapPin, Briefcase, CheckCircle2, Search } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { Modal, Rating, Field, inputCls } from "../components/ui";
import { workers, skills } from "../data2";
import { useLang } from "../i18n";
import { liveUser } from "../api";
import LiveLabour from "../components/LiveLabour";

export default function Labour() {
  return liveUser("farmer") ? <LiveLabour /> : <SampleLabour />;
}

function SampleLabour() {
  const { t, n, tk } = useLang();
  const [skill, setSkill] = useState(-1);
  const [q, setQ] = useState("");
  const [hire, setHire] = useState(null);
  const [days, setDays] = useState(3);
  const [done, setDone] = useState(false);
  const list = workers.filter((w) => (skill < 0 || w.skills.includes(skill)) && (t(w.name) + t(w.place)).toLowerCase().includes(q.toLowerCase()));
  const close = () => { setHire(null); setDone(false); setDays(3); };
  return (
    <>
      <PageTitle title={["কৃষি শ্রমিক", "Farm labour"]} sub={["যাচাইকৃত শ্রমিক ও যন্ত্র দল ভাড়া করুন, মজুরি bKash-এ", "Hire verified workers and machine crews, pay wages by bKash"]} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("নাম বা এলাকা খুঁজুন", "Search name or area")} className="rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3" /></div>
        <button onClick={() => setSkill(-1)} className={`chip px-3 py-1.5 text-sm ${skill < 0 ? "bg-leaf-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{t("সব কাজ", "All work")}</button>
        {skills.map((s, i) => <button key={s[1]} onClick={() => setSkill(i)} className={`chip px-3 py-1.5 text-sm ${skill === i ? "bg-leaf-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{t(s)}</button>)}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((w) => (
          <div key={w.id} className="card p-5">
            <div className="flex items-center gap-3">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-leaf-50 text-3xl">{w.emoji}</div>
              <div className="min-w-0"><b className="block truncate">{t(w.name)}</b><div className="flex items-center gap-1 text-sm text-slate-500"><MapPin size={13} /> {t(w.place)}</div></div>
              <span className={`chip ml-auto ${w.available ? "bg-leaf-100 text-leaf-700" : "bg-slate-100 text-slate-500"}`}>{w.available ? t("খালি", "Available") : t("ব্যস্ত", "Busy")}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">{w.skills.map((s) => <span key={s} className="chip bg-paddy-100 text-soil-700">{t(skills[s])}</span>)}</div>
            <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
              <span className="flex items-center gap-1"><Briefcase size={14} /> {n(w.exp)} {t("বছর", "yrs")} · {n(w.jobs)} {t("কাজ", "jobs")}</span><Rating value={w.rating} n={n} />
            </div>
            <div className="mt-4 flex items-center justify-between">
              <div><span className="text-xl font-bold text-leaf-700">{tk(w.wage)}</span><span className="text-sm text-slate-500">/{t("দিন", "day")}</span></div>
              <button disabled={!w.available} onClick={() => setHire(w)} className={w.available ? "btn-primary py-1.5" : "btn bg-slate-100 py-1.5 text-slate-400"}>{t("ভাড়া করুন", "Hire")}</button>
            </div>
          </div>
        ))}
        {list.length === 0 && <p className="col-span-full py-10 text-center text-slate-500">{t("কোনো শ্রমিক পাওয়া যায়নি।", "No workers match.")}</p>}
      </div>
      {hire && (
        <Modal onClose={close}>
          {done ? (
            <div className="text-center"><CheckCircle2 className="mx-auto text-leaf-600" size={48} /><h3 className="mt-2 text-xl font-bold">{t("অনুরোধ পাঠানো হয়েছে", "Request sent")}</h3><p className="text-sm text-slate-500">{t(`${hire.name[0]} নিশ্চিত করলে SMS পাবেন। কাজ শেষে মজুরি bKash-এ যাবে।`, `You'll get an SMS when ${hire.name[1]} confirms. Wages go by bKash when the job is done.`)}</p><button className="btn-primary mt-4 w-full" onClick={close}>{t("ঠিক আছে", "OK")}</button></div>
          ) : (
            <div className="space-y-4">
              <h3 className="text-xl font-bold">{hire.emoji} {t(hire.name)}</h3>
              <Field label={t("কাজের ধরন", "Type of work")}><select className={inputCls}>{hire.skills.map((s) => <option key={s}>{t(skills[s])}</option>)}</select></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("শুরুর তারিখ", "Start date")}><input type="date" defaultValue="2026-12-03" className={inputCls} /></Field>
                <Field label={t("কত দিন", "Days")}><input type="number" min={1} value={days} onChange={(e) => setDays(Math.max(1, Number(e.target.value)))} className={inputCls} /></Field>
              </div>
              <div className="flex justify-between rounded-xl bg-leaf-50 p-3 font-semibold"><span>{t("মোট মজুরি", "Total wages")}</span><span className="text-leaf-700">{tk(hire.wage * days)}</span></div>
              <button className="btn-primary w-full" onClick={() => setDone(true)}>{t("অনুরোধ পাঠান", "Send request")}</button>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
