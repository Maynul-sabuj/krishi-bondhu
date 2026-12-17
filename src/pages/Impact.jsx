import { Target, Coins, Cpu, Rocket } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { impact, revenue } from "../data";
import { useLang } from "../i18n";
import LiveStats from "../components/LiveStats";
import { useStats } from "../api";

const arch = [
  { t: ["ফ্রন্টএন্ড", "Frontend"], d: ["React + Tailwind PWA, কম দামের অ্যান্ড্রয়েডে চলে, বাংলা-প্রথম, অফলাইন ছবি সংরক্ষণ", "React + Tailwind PWA, runs on low-end Android, Bangla-first, offline photo queue"] },
  { t: ["ব্যাকএন্ড (১১ ডিসেম্বর থেকে)", "Backend (from Dec 11)"], d: ["Node/Express API, PostgreSQL, bKash/Nagad পেমেন্ট ও এসক্রো, ফিচার ফোনের জন্য SMS", "Node/Express API, PostgreSQL, bKash/Nagad payment and escrow, SMS for feature phones"] },
  { t: ["AI ১ · দাম", "AI 1 · Price"], d: ["DAM পাইকারি দাম, স্থানীয় চাহিদা ও আবহাওয়া থেকে ন্যায্য দামের পূর্বাভাস", "Fair-price forecast from DAM wholesale prices, local demand and weather"] },
  { t: ["AI ২ · ক্রেডিট", "AI 2 · Credit"], d: ["ব্যাখ্যাযোগ্য ক্রেডিট মডেল (গ্রেডিয়েন্ট বুস্টিং): বিক্রি, মোবাইল মানি, ফলন পূর্বাভাস ও আবহাওয়া ঝুঁকি", "Explainable credit model (gradient boosting) on sales, mobile money, yield forecast and weather risk"] },
  { t: ["AI ৩ · ফসল ডাক্তার", "AI 3 · Crop doctor"], d: ["বাংলাদেশি ফসলের রোগের ছবিতে প্রশিক্ষিত ইমেজ মডেল, DAE/BARI চিকিৎসা তথ্যভাণ্ডার ও বাংলা ভয়েস", "Image classifier trained on Bangladeshi crop disease photos, a DAE/BARI treatment knowledge base and Bangla voice"] },
];

const gtm = [
  { t: ["পাইলট (২০২৭ প্রথম প্রান্তিক)", "Pilot (Q1 2027)"], d: ["ঝিনাইদহ ও যশোরের সবজি অঞ্চল: ৫০০ কৃষক, ৩০টি দোকান, ২টি সুপারশপ, ১টি MFI পার্টনার", "Jhenaidah and Jashore vegetable belt: 500 farmers, 30 shops, 2 supershops, 1 MFI partner"] },
  { t: ["বিস্তার (২০২৭)", "Grow (2027)"], d: ["ইউনিয়ন ডিজিটাল সেন্টার ও DAE মাঠকর্মীর মাধ্যমে ১০ জেলায় ২০,০০০ কৃষক", "Onboard via Union Digital Centres and DAE field officers: 10 districts, 20,000 farmers"] },
  { t: ["দেশজুড়ে (২০২৮)", "Scale (2028)"], d: ["সারা দেশে; ব্যাংকের জন্য ক্রেডিট ডেটা API; উপকরণ মার্কেটপ্লেস", "Nationwide; credit data API for banks; input marketplace"] },
];

export default function Impact() {
  const { t, n } = useLang();
  const stats = useStats();
  // Only the first-loan indicator can be measured from platform data today.
  const progress = (i) => (!stats ? null : i === 1
    ? t(`এখন: ${n(stats.loans.farmers)} জন`, `So far: ${stats.loans.farmers}`)
    : t("এখনও পরিমাপ হচ্ছে না", "Not measured yet"));
  return (
    <>
      <PageTitle title={["SDG 2.3 প্রভাব ও বিজনেস মডেল", "SDG 2.3 impact and business model"]} sub={["প্রভাব, আয়ের মডেল ও সিস্টেম আর্কিটেকচার", "Impact, revenue model and system architecture"]} />
      <div className="card bg-leaf-900 p-6 text-white">
        <div className="flex items-center gap-2 text-paddy-400"><Target size={18} /> UN SDG Target 2.3</div>
        <p className="mt-2 text-lg">{t(
          "২০৩০ সালের মধ্যে ক্ষুদ্র খাদ্য উৎপাদকদের কৃষি উৎপাদনশীলতা ও আয় দ্বিগুণ করা, জমি, উপকরণ, জ্ঞান, আর্থিক সেবা, বাজার ও মূল্য সংযোজনের সুযোগে নিরাপদ ও সমান প্রবেশাধিকারের মাধ্যমে।",
          "\"By 2030, double the agricultural productivity and incomes of small-scale food producers… through secure and equal access to land, other productive resources and inputs, knowledge, financial services, markets and opportunities for value addition.\"")}</p>
        <div className="mt-4 grid gap-2 text-sm text-leaf-100 md:grid-cols-3">
          <div>✓ {t("বাজার → সরাসরি বাজার", "Markets → Direct market")}</div><div>✓ {t("আর্থিক সেবা → কৃষি ক্রেডিট", "Financial services → Krishi credit")}</div><div>✓ {t("জ্ঞান ও উপকরণ → ফসল ডাক্তার", "Knowledge and inputs → Crop doctor")}</div>
        </div>
      </div>

      {stats && <div className="mt-6"><h2 className="mb-3 text-xl font-bold text-leaf-900">{t("প্ল্যাটফর্মে এখন", "On the platform now")}</h2><LiveStats /></div>}

      <h2 className="mb-3 mt-8 text-xl font-bold text-leaf-900">{t("পরিমাপযোগ্য সূচক (১ম বছরের লক্ষ্য)", "Measurable indicators (year 1 targets)")}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {impact.map((m, i) => (
          <div key={m.k[1]} className="card p-5"><div className="text-2xl font-bold text-leaf-700">{t(m.target)}</div><div className="mt-1 font-semibold">{t(m.k)}</div><div className="mt-2 text-[11px] text-leaf-600">{t(m.indicator)}</div>{progress(i) && <div className="mt-2 rounded-lg bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-600">{progress(i)}</div>}</div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <div className="flex items-center gap-2 font-bold"><Coins size={18} className="text-paddy-600" /> {t("আয়ের উৎস", "Revenue model")}</div>
          <p className="text-sm text-slate-500">{t("কৃষকদের জন্য সম্পূর্ণ ফ্রি।", "Completely free for farmers.")}</p>
          <ul className="mt-3 space-y-3">{revenue.map((r) => <li key={r.k[1]} className="rounded-xl bg-slate-50 p-3"><b>{t(r.k)}</b><div className="text-sm text-slate-600">{t(r.d)}</div></li>)}</ul>
        </div>
        <div className="card p-6">
          <div className="flex items-center gap-2 font-bold"><Cpu size={18} className="text-leaf-600" /> {t("সিস্টেম আর্কিটেকচার", "System architecture")}</div>
          <ul className="mt-3 space-y-3">{arch.map((a) => <li key={a.t[1]} className="border-l-4 border-leaf-500 pl-3"><b>{t(a.t)}</b><div className="text-sm text-slate-600">{t(a.d)}</div></li>)}</ul>
        </div>
      </div>

      <div className="card mt-6 p-6">
        <div className="flex items-center gap-2 font-bold"><Rocket size={18} className="text-leaf-600" /> {t("বাজারে আসার পরিকল্পনা", "Go-to-market")}</div>
        <ol className="mt-3 grid gap-3 text-sm md:grid-cols-3">
          {gtm.map((g) => <li key={g.t[1]} className="rounded-xl bg-leaf-50 p-3"><b>{t(g.t)}</b><br />{t(g.d)}</li>)}
        </ol>
      </div>
    </>
  );
}
