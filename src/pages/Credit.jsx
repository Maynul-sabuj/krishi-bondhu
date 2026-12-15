import { useState } from "react";
import { Sparkles, CheckCircle2, ShieldCheck, Info } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { credit } from "../data";
import { useLang } from "../i18n";
import { CreditArt } from "../components/Art";
import { liveUser } from "../api";
import LiveCredit from "../components/LiveCredit";

export default function Credit() {
  return liveUser("farmer") ? <LiveCredit /> : <SampleCredit />;
}

function SampleCredit() {
  const { t, n, tk } = useLang();
  const [applied, setApplied] = useState(null);
  const pct = ((credit.score - 300) / 600) * 100;
  return (
    <>
      <PageTitle title={["কৃষি ক্রেডিট", "Krishi credit"]} sub={["AI ক্রেডিট স্কোর ও জামানতবিহীন ক্ষুদ্রঋণ", "AI credit score and collateral-free micro-loans"]}><CreditArt className="hidden h-24 w-auto sm:block" /></PageTitle>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 text-center">
          <div className="text-sm text-slate-500">{t("আপনার কৃষি বন্ধু স্কোর", "Your Krishi Bondhu score")}</div>
          <div className="relative mx-auto mt-4 h-40 w-40">
            <svg viewBox="0 0 36 36" className="h-40 w-40 -rotate-90">
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e2e8f0" strokeWidth="3" />
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="#3f9142" strokeWidth="3" strokeDasharray={`${pct} 100`} strokeLinecap="round" />
            </svg>
            <div className="absolute inset-0 grid place-items-center"><div><div className="text-4xl font-bold text-leaf-700">{n(credit.score)}</div><div className="text-sm">{t(credit.band)}</div></div></div>
          </div>
          <div className="mt-2 text-xs text-slate-400">{t(`${n(300)} থেকে ${n(900)}`, "Range 300 to 900")}</div>
          <div className="mt-4 rounded-xl bg-leaf-50 p-3 text-sm">{t("সর্বোচ্চ ঋণযোগ্যতা", "Maximum loan eligibility")} <b className="text-leaf-700">{tk(credit.maxLoan)}</b></div>
          <div className="mt-3 flex items-start gap-2 text-left text-xs text-slate-500"><ShieldCheck size={14} className="mt-0.5 shrink-0" /> {t("জমির দলিল লাগবে না। আপনার অনুমতি ছাড়া কোনো তথ্য ঋণদাতার সাথে শেয়ার হবে না।", "No land papers needed. Nothing is shared with a lender without your permission.")}</div>
        </div>

        <div className="card p-6 lg:col-span-2">
          <div className="flex items-center gap-2 font-bold"><Sparkles size={18} className="text-leaf-600" /> {t("স্কোর কেন এমন?", "Why this score?")}</div>
          <p className="text-sm text-slate-500">{t("প্রতিটি বিষয় কতটা প্রভাব ফেলছে, AI তা সহজ ভাষায় ব্যাখ্যা করে, যাতে কৃষক বুঝে স্কোর বাড়াতে পারেন।", "The AI explains how much each factor counts in plain language, so farmers know how to raise their score.")}</p>
          <div className="mt-4 space-y-4">
            {credit.factors.map((f) => (
              <div key={f.k[1]}>
                <div className="flex justify-between text-sm"><span className="font-semibold">{t(f.k)}</span><span>{n(f.v)}/{n(100)}</span></div>
                <div className="mt-1 h-2.5 rounded-full bg-slate-100"><div className={`h-2.5 rounded-full ${f.v >= 75 ? "bg-leaf-500" : f.v >= 60 ? "bg-paddy-400" : "bg-orange-400"}`} style={{ width: `${f.v}%` }} /></div>
                <div className="mt-0.5 text-xs text-slate-500">{t(f.note)}</div>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-start gap-2 rounded-xl bg-paddy-100 p-3 text-sm text-soil-700"><Info size={16} className="mt-0.5 shrink-0" /> {t("পরামর্শ: আরও ৩টি অর্ডার প্ল্যাটফর্মে সম্পন্ন করলে ও ফসল বীমা নিলে স্কোর আনুমানিক ৪০ পয়েন্ট বাড়বে।", "Tip: completing 3 more orders on the platform and taking crop insurance would raise your score by about 40 points.")}</div>
        </div>
      </div>

      <h2 className="mb-3 mt-8 text-xl font-bold text-leaf-900">{t("আপনার জন্য ঋণ অফার", "Matched loan offers")}</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {credit.offers.map((o) => (
          <div key={o.lender[1]} className={`card p-5 ${o.best ? "ring-2 ring-leaf-500" : ""}`}>
            {o.best && <span className="chip bg-leaf-600 text-white">{t("সবচেয়ে উপযুক্ত", "Best match")}</span>}
            <div className="mt-2 text-lg font-bold">{t(o.lender)}</div>
            <div className="mt-3 text-3xl font-bold text-leaf-700">{tk(o.amount)}</div>
            <dl className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between gap-2"><dt>{t("সুদ", "Interest")}</dt><dd className="font-semibold">{t(o.rate)}</dd></div>
              <div className="flex justify-between gap-2"><dt>{t("মেয়াদ", "Term")}</dt><dd className="font-semibold">{t(o.term)}</dd></div>
              <div className="flex justify-between gap-2"><dt>{t("উদ্দেশ্য", "Purpose")}</dt><dd className="text-right font-semibold">{t(o.purpose)}</dd></div>
            </dl>
            <button onClick={() => setApplied(o)} className="btn-primary mt-4 w-full">{t("আবেদন করুন", "Apply")}</button>
          </div>
        ))}
      </div>

      {applied && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4" onClick={() => setApplied(null)}>
          <div className="card w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <CheckCircle2 className="text-leaf-600" size={40} />
            <h3 className="mt-2 text-xl font-bold">{t("আবেদন জমা হয়েছে", "Application submitted")}</h3>
            <p className="text-sm text-slate-500">{t(applied.lender)} · {tk(applied.amount)} · {t(applied.term)}</p>
            <p className="mt-3 text-sm">{t("ঋণের টাকা সরাসরি সার ও বীজ ডিলারের কাছে যাবে (ইনপুট-লিংকড), বাকি অংশ আপনার bKash-এ। ফসল বিক্রির টাকা থেকে কিস্তি স্বয়ংক্রিয়ভাবে কাটা যাবে।", "The loan goes straight to the seed and fertiliser dealer (input-linked), and the rest to your bKash. Instalments are deducted automatically from crop sales.")}</p>
            <div className="mt-4 grid grid-cols-3 gap-1 text-center text-xs sm:grid-cols-6">
              {credit.schedule.map((s) => <div key={s.m[1]} className="rounded-lg bg-slate-50 p-1.5"><div>{t(s.m)}</div><b>{tk(s.amt)}</b></div>)}
            </div>
            <button className="btn-primary mt-5 w-full" onClick={() => setApplied(null)}>{t("ঠিক আছে", "OK")}</button>
          </div>
        </div>
      )}
    </>
  );
}
