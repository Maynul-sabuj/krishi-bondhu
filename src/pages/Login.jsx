import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Tractor, Store, Landmark, HardHat, Stethoscope } from "lucide-react";
import { Logo } from "../components/Layout";
import { useLang, LangToggle } from "../i18n";
import { PhotoBg } from "../components/Photo";

const roles = [
  { k: "farmer", t: ["কৃষক", "Farmer"], icon: Tractor, to: "/app" },
  { k: "buyer", t: ["ক্রেতা / দোকান", "Buyer / shop"], icon: Store, to: "/buyer" },
  { k: "labour", t: ["শ্রমিক", "Farm worker"], icon: HardHat, to: "/labour" },
  { k: "expert", t: ["বিশেষজ্ঞ", "Expert"], icon: Stethoscope, to: "/expert" },
  { k: "lender", t: ["ঋণদাতা", "Lender (MFI)"], icon: Landmark, to: "/lender" },
];

export default function Login() {
  const { t } = useLang();
  const [role, setRole] = useState(roles[0]);
  const [otp, setOtp] = useState(false);
  const [signup, setSignup] = useState(false);
  const inp = "mt-1 w-full rounded-xl border border-slate-300 p-2.5";
  const nav = useNavigate();
  return (
    <div className="hero-sky relative min-h-screen overflow-hidden">
      <PhotoBg name="sack" sceneClass="h-[300px]" overlay="bg-leaf-900/45" />
      <div className="relative mx-auto grid max-w-lg gap-6 p-6 pt-12">
        <div className="flex items-center justify-between"><Logo light /><LangToggle dark /></div>
        <form className="card space-y-4 p-6 shadow-2xl" onSubmit={(e) => { e.preventDefault(); otp ? nav(role.to) : setOtp(true); }}>
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
            {[[false, ["লগইন", "Log in"]], [true, ["নতুন নিবন্ধন", "Sign up"]]].map(([v, l]) => (
              <button type="button" key={l[1]} onClick={() => { setSignup(v); setOtp(false); }} className={`rounded-lg py-2 ${signup === v ? "bg-white text-leaf-700 shadow-sm" : "text-slate-500"}`}>{t(l)}</button>
            ))}
          </div>
          <h1 className="text-xl font-bold">{signup ? t("কৃষি বন্ধুতে যোগ দিন", "Join Krishi Bondhu") : t("আবার স্বাগতম", "Welcome back")}</h1>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {roles.map((r) => (
              <button type="button" key={r.k} onClick={() => setRole(r)} className={`rounded-xl border px-1 py-3 text-center ${role.k === r.k ? "border-leaf-600 bg-leaf-50 text-leaf-700" : "border-slate-200"}`}>
                <r.icon className="mx-auto" /><div className="mt-1 text-xs font-semibold leading-tight">{t(r.t)}</div>
              </button>
            ))}
          </div>
          {signup && (
            <>
              <label className="block"><span className="text-sm font-semibold">{t("পুরো নাম", "Full name")}</span><input required placeholder={t("যেমন: রহিম উদ্দিন", "e.g. Rahim Uddin")} className={inp} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="text-sm font-semibold">{t("লিঙ্গ", "Gender")}</span>
                  <select className={inp}><option>{t("পুরুষ", "Male")}</option><option>{t("নারী", "Female")}</option><option>{t("অন্যান্য", "Other")}</option></select></label>
                <label className="block"><span className="text-sm font-semibold">{t("জেলা", "District")}</span>
                  <select className={inp}>{[["ঝিনাইদহ", "Jhenaidah"], ["যশোর", "Jashore"], ["দিনাজপুর", "Dinajpur"], ["বগুড়া", "Bogura"], ["মুন্সীগঞ্জ", "Munshiganj"], ["রংপুর", "Rangpur"]].map((d) => <option key={d[1]}>{t(d)}</option>)}</select></label>
              </div>
            </>
          )}
          <label className="block"><span className="text-sm font-semibold">{t("মোবাইল নম্বর", "Mobile number")}</span><input defaultValue="01712345678" className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>
          {otp && <label className="block"><span className="text-sm font-semibold">{t("OTP কোড (ডেমো: যেকোনো ৪ সংখ্যা)", "OTP code (demo: any 4 digits)")}</span><input defaultValue="1234" className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>}
          {signup && otp && <label className="flex items-start gap-2 text-sm"><input type="checkbox" required className="mt-1" /> {t("আমি শর্তাবলী মেনে নিচ্ছি। আমার তথ্য আমার সম্মতি ছাড়া কারো সাথে শেয়ার হবে না।", "I accept the terms. My data is never shared without my consent.")}</label>}
          <button className="btn-primary w-full">{otp ? (signup ? t("অ্যাকাউন্ট খুলুন", "Create account") : t("প্রবেশ করুন", "Enter")) : t("OTP পাঠান", "Send OTP")}</button>
          <p className="text-center text-xs text-slate-500">{t("স্মার্টফোন নেই? নিকটস্থ ইউনিয়ন ডিজিটাল সেন্টারে এজেন্টের মাধ্যমে নিবন্ধন করুন।", "No smartphone? Register through an agent at your nearest Union Digital Centre.")}</p>
        </form>
      </div>
    </div>
  );
}
