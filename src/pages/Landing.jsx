import { Link } from "react-router-dom";
import { Store, Landmark, ScanLine, ArrowRight, Users, TrendingUp, ShieldCheck, Smartphone } from "lucide-react";
import { Logo } from "../components/Layout";
import { priceCompare } from "../data";
import { useLang, LangToggle } from "../i18n";
import LiveStats from "../components/LiveStats";
import Photo, { PhotoBg } from "../components/Photo";
import { MarketArt, CreditArt, DoctorArt } from "../components/Art";

const pillars = [
  { photo: "harvest", art: MarketArt, bg: "from-leaf-100 to-paddy-100", icon: Store, t: ["সরাসরি বাজার", "Direct B2B market"], d: ["ফড়িয়া ছাড়াই সুপারশপ, মুদি দোকান ও রেস্টুরেন্টের কাছে সরাসরি বিক্রি। AI ন্যায্য দাম সাজেস্ট করে, লোকাল ডেলিভারি ট্র্যাক করা যায়।", "Sell straight to supershops, grocery shops and restaurants with no middlemen. AI suggests a fair price and local delivery is tracked."], to: "/app/market" },
  { photo: "woman", art: CreditArt, bg: "from-paddy-100 to-leaf-100", icon: Landmark, t: ["কৃষি ক্রেডিট", "AI credit and micro-loans"], d: ["জমির দলিল ছাড়াই ঋণ। বিক্রির ইতিহাস, bKash লেনদেন, আবহাওয়া ও ফলন পূর্বাভাস থেকে AI স্কোর।", "Loans without land papers. An AI score built from sales history, bKash activity, weather and yield forecasts."], to: "/app/credit" },
  { photo: "fertilizer", art: DoctorArt, bg: "from-leaf-100 to-sky-100", icon: ScanLine, t: ["ফসল ডাক্তার", "Bangla AI crop doctor"], d: ["অসুস্থ গাছের ছবি তুলুন, রোগ চিনে নিন, বাংলায় সঠিক মাত্রায় চিকিৎসা ও আবহাওয়া সতর্কতা পান।", "Snap a sick plant, identify the disease, and get treatment with the right dose plus weather alerts, in Bangla."], to: "/app/doctor" },
];

const problems = [
  { n: ["৪৫%", "45%"], d: ["কর্মসংস্থান কৃষিতে", "of Bangladesh's workforce is in farming"] },
  { n: ["৮০%", "80%"], d: ["কৃষক ক্ষুদ্র ও প্রান্তিক, জামানত নেই", "of farmers are smallholders with no collateral"] },
  { n: ["৩০–৪০%", "30–40%"], d: ["লাভ যায় মধ্যস্বত্বভোগীর কাছে", "of value is lost to middlemen"] },
];

const steps = [
  { i: Smartphone, t: ["১. নিবন্ধন", "1. Register"], d: ["মোবাইল নম্বর ও NID দিয়ে, স্মার্টফোন না থাকলে ইউনিয়ন ডিজিটাল সেন্টার এজেন্টের মাধ্যমে", "With phone number and NID, or through a Union Digital Centre agent if no smartphone"] },
  { i: Store, t: ["২. ফসল তালিকা", "2. List crops"], d: ["ছবি ও পরিমাণ দিন, AI ন্যায্য দাম জানাবে, ক্রেতারা অফার দেবে", "Add a photo and quantity, AI suggests a fair price, buyers make offers"] },
  { i: TrendingUp, t: ["৩. স্কোর বাড়ে", "3. Score grows"], d: ["প্রতিটি বিক্রি ও bKash পেমেন্ট ক্রেডিট স্কোর বাড়ায়", "Every sale and bKash payment builds the credit score"] },
  { i: ShieldCheck, t: ["৪. ঋণ ও সুরক্ষা", "4. Loans and protection"], d: ["পার্টনার MFI থেকে ঋণ, ফসল ডাক্তার দিয়ে ক্ষতি কমান", "Loans from partner MFIs, crop doctor cuts losses"] },
];

export default function Landing() {
  const { t, tk } = useLang();
  return (
    <div className="min-h-screen">
      <section className="hero-sky relative overflow-hidden text-white">
        <PhotoBg name="hero" />
        <header className="relative mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <Logo light />
          <div className="flex items-center gap-2">
            <LangToggle dark />
            <Link to="/login" className="btn hidden border border-white/40 text-white hover:bg-white/10 sm:inline-flex">{t("লগইন", "Log in")}</Link>
            <Link to="/login" className="btn bg-paddy-400 text-leaf-900 hover:bg-paddy-600">{t("শুরু করুন", "Get started")}</Link>
          </div>
        </header>
        <div className="relative mx-auto grid max-w-6xl items-start gap-10 px-5 pb-56 pt-10 md:grid-cols-2 md:pb-64 md:pt-16">
          <div>
            <span className="chip bg-paddy-400 text-leaf-900">SDG Target 2.3 · Aethermind 2026 Agrotech</span>
            <h1 className="mt-4 text-4xl font-bold leading-tight drop-shadow md:text-5xl">
              {t("ন্যায্য দাম, সহজ ঋণ, সুস্থ ফসল।", "Fair prices, easy loans, healthy crops.")}<br />
              <span className="text-paddy-400">{t("এক অ্যাপে।", "One app.")}</span>
            </h1>
            <p className="mt-4 text-lg text-leaf-100">{t(
              "কৃষি বন্ধু বাংলাদেশের ক্ষুদ্র কৃষকদের সরাসরি ক্রেতার সাথে যুক্ত করে, তাদের বিক্রিকে জামানতবিহীন ঋণের ক্রেডিট স্কোরে রূপ দেয়, আর মোবাইলের ছবি থেকে অসুস্থ ফসল শনাক্ত করে, সবই বাংলায়।",
              "Krishi Bondhu connects Bangladesh's small farmers straight to buyers, turns their sales into a credit score for collateral-free loans, and diagnoses sick crops from a phone photo, all in Bangla.")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/app" className="btn bg-paddy-400 text-leaf-900 hover:bg-paddy-600">{t("কৃষক হিসেবে দেখুন", "See farmer view")} <ArrowRight size={18} /></Link>
              <Link to="/buyer" className="btn border border-white/40 text-white hover:bg-white/10">{t("ক্রেতা হিসেবে দেখুন", "See buyer view")}</Link>
            </div>
          </div>
          <div className="card bg-white/95 p-5 text-slate-800 shadow-2xl backdrop-blur">
            <div className="mb-3 flex items-center justify-between"><b>{t("কৃষক কত পান (৳/কেজি)", "What the farmer gets (৳/kg)")}</b></div>
            {priceCompare.slice(0, 3).map((p) => (
              <div key={p.crop[1]} className="mb-4">
                <div className="mb-1 flex justify-between text-sm"><span>{t(p.crop)}</span><span className="font-semibold text-leaf-700">+{Math.round((p.direct / p.middleman - 1) * 100)}%</span></div>
                <div className="space-y-1">
                  <Bar w={(p.middleman / p.city) * 100} c="bg-slate-300" label={`${t("ফড়িয়া", "Middleman")} ${tk(p.middleman)}`} />
                  <Bar w={(p.direct / p.city) * 100} c="bg-leaf-500" label={`${t("কৃষি বন্ধু", "Krishi Bondhu")} ${tk(p.direct)}`} />
                </div>
              </div>
            ))}
            <p className="text-xs text-slate-400">{t("নমুনা দাম। বিল্ড পর্বে কৃষি বিপণন অধিদপ্তরের (DAM) আসল তথ্য ব্যবহার হবে।", "Sample prices. Real data from the Department of Agricultural Marketing (DAM) in the build phase.")}</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-10 empty:hidden"><LiveStats /></section>

      <section className="mx-auto max-w-6xl px-5 py-14">
        <h2 className="text-center text-2xl font-bold text-leaf-900">{t("সমস্যা", "The problem")}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {problems.map((p) => (
            <div key={p.n[1]} className="card p-6 text-center"><div className="text-4xl font-bold text-leaf-600">{t(p.n)}</div><div className="mt-2 font-semibold">{t(p.d)}</div></div>
          ))}
        </div>
      </section>

      <section className="bg-gradient-to-b from-leaf-50 to-paddy-100/60 py-14">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center text-2xl font-bold text-leaf-900">{t("তিনটি সমাধান, একটি প্ল্যাটফর্ম", "Three solutions, one platform")}</h2>
          <p className="text-center text-slate-500">{t("বিক্রি থেকে ক্রেডিট তৈরি হয়, ক্রেডিট দিয়ে উপকরণ কেনা হয়, আর ফসল ডাক্তার ফসল রক্ষা করে।", "Sales build credit, credit buys inputs, and the crop doctor protects the harvest.")}</p>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {pillars.map(({ photo, art: Art, bg, t: title, d, to }) => (
              <Link key={to} to={to} className="card group overflow-hidden transition hover:-translate-y-1 hover:shadow-lg">
                <div className={`relative grid h-48 place-items-center overflow-hidden bg-gradient-to-br ${bg}`}><Photo name={photo} w={900} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" fallback={<Art className="h-32 w-auto" />} /></div>
                <div className="p-6 pt-4">
                <h3 className="text-xl font-bold">{t(title)}</h3>
                <p className="mt-3 text-slate-600">{t(d)}</p>
                <span className="mt-4 inline-flex items-center gap-1 font-semibold text-leaf-700">{t("দেখুন", "Open")} <ArrowRight size={16} className="transition group-hover:translate-x-1" /></span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14">
        <h2 className="text-center text-2xl font-bold text-leaf-900">{t("কীভাবে কাজ করে", "How it works")}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-4">
          {steps.map(({ i: I, t: title, d }) => (
            <div key={title[1]} className="card p-5"><I className="text-leaf-600" /><div className="mt-3 font-bold">{t(title)}</div><p className="mt-1 text-sm text-slate-600">{t(d)}</p></div>
          ))}
        </div>
      </section>

      <section className="bg-gradient-to-r from-leaf-900 to-leaf-700 py-12 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5">
          <div><div className="flex items-center gap-2 text-paddy-400"><Users size={18} /> {t("ব্যবহারকারী", "Users")}</div>
            <p className="mt-1 max-w-xl text-leaf-100">{t("কৃষক (ফ্রি) · সুপারশপ, মুদি দোকান ও রেস্টুরেন্ট (ক্রেতা) · MFI ও ব্যাংক (ঋণদাতা) · কৃষি সম্প্রসারণ কর্মকর্তা", "Farmers (free) · supershops, grocery shops and restaurants (buyers) · MFIs and banks (lenders) · agricultural extension officers")}</p></div>
          <Link to="/app/impact" className="btn bg-paddy-400 text-leaf-900">{t("SDG 2.3 প্রভাব ও বিজনেস মডেল", "SDG 2.3 impact and business model")} <ArrowRight size={18} /></Link>
        </div>
      </section>
      <footer className="py-6 text-center text-xs text-slate-400">© 2026 Krishi Bondhu · Aethermind 2026 Round 1 prototype · MIT licence</footer>
    </div>
  );
}

function Bar({ w, c, label }) {
  return (
    <div className="h-6 w-full rounded-md bg-slate-100">
      <div className={`flex h-6 items-center whitespace-nowrap rounded-md px-2 text-xs font-semibold text-slate-800 ${c}`} style={{ width: `${Math.max(w, 40)}%` }}>{label}</div>
    </div>
  );
}
