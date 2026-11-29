import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Tractor, Store, Landmark } from "lucide-react";
import { Logo } from "../components/Layout";
import { useLang, LangToggle } from "../i18n";
import { PhotoBg } from "../components/Photo";

const roles = [
  { k: "farmer", t: ["কৃষক", "Farmer"], icon: Tractor, to: "/app" },
  { k: "buyer", t: ["ক্রেতা / দোকান", "Buyer / shop"], icon: Store, to: "/buyer" },
  { k: "lender", t: ["ঋণদাতা", "Lender (MFI)"], icon: Landmark, to: "/app/credit" },
];

export default function Login() {
  const { t } = useLang();
  const [role, setRole] = useState(roles[0]);
  const [otp, setOtp] = useState(false);
  const nav = useNavigate();
  return (
    <div className="hero-sky relative min-h-screen overflow-hidden">
      <PhotoBg name="sack" sceneClass="h-[300px]" overlay="bg-leaf-900/45" />
      <div className="relative mx-auto grid max-w-md gap-6 p-6 pt-12">
        <div className="flex items-center justify-between"><Logo light /><LangToggle dark /></div>
        <form className="card space-y-4 p-6 shadow-2xl" onSubmit={(e) => { e.preventDefault(); otp ? nav(role.to) : setOtp(true); }}>
          <h1 className="text-xl font-bold">{t("লগইন / নিবন্ধন", "Log in / Sign up")}</h1>
          <div className="grid grid-cols-3 gap-2">
            {roles.map((r) => (
              <button type="button" key={r.k} onClick={() => setRole(r)} className={`rounded-xl border p-3 text-center ${role.k === r.k ? "border-leaf-600 bg-leaf-50 text-leaf-700" : "border-slate-200"}`}>
                <r.icon className="mx-auto" /><div className="mt-1 text-sm font-semibold">{t(r.t)}</div>
              </button>
            ))}
          </div>
          <label className="block"><span className="text-sm font-semibold">{t("মোবাইল নম্বর", "Mobile number")}</span><input defaultValue="01712345678" className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>
          {otp && <label className="block"><span className="text-sm font-semibold">{t("OTP কোড (ডেমো: যেকোনো ৪ সংখ্যা)", "OTP code (demo: any 4 digits)")}</span><input defaultValue="1234" className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>}
          <button className="btn-primary w-full">{otp ? t("প্রবেশ করুন", "Enter") : t("OTP পাঠান", "Send OTP")}</button>
          <p className="text-center text-xs text-slate-500">{t("স্মার্টফোন নেই? নিকটস্থ ইউনিয়ন ডিজিটাল সেন্টারে এজেন্টের মাধ্যমে নিবন্ধন করুন।", "No smartphone? Register through an agent at your nearest Union Digital Centre.")}</p>
        </form>
      </div>
    </div>
  );
}
