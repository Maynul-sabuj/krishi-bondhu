import { useEffect, useState } from "react";
import { api, apiConfigured, clearSession, setSession } from "../api";
import { useNavigate } from "react-router-dom";
import { Tractor, Store, Landmark, HardHat, Stethoscope, ShieldCheck } from "lucide-react";
import { Logo } from "../components/Layout";
import { useLang, LangToggle } from "../i18n";
import { DISTRICTS } from "../districts";
import { PhotoBg } from "../components/Photo";
import LenderApply from "../components/LenderApply";
import { readCertificate } from "../imageUtil";

const DEMO_PHONE = { farmer: "01711000001", buyer: "01811000003", worker: "01611000005", expert: "01511000007", lender: "01911000004", admin: "01999000000" }; // seeded accounts
const HOME = { farmer: "/app", buyer: "/buyer", worker: "/labour", expert: "/expert", lender: "/lender", admin: "/admin" };

const roles = [
  { k: "farmer", t: ["কৃষক", "Farmer"], icon: Tractor, to: "/app" },
  { k: "buyer", t: ["ক্রেতা / দোকান", "Buyer / shop"], icon: Store, to: "/buyer" },
  { k: "labour", t: ["শ্রমিক", "Farm worker"], icon: HardHat, to: "/labour" },
  { k: "expert", t: ["বিশেষজ্ঞ", "Expert"], icon: Stethoscope, to: "/expert" },
  { k: "lender", t: ["ঋণদাতা", "Lender (MFI)"], icon: Landmark, to: "/lender" },
  { k: "admin", t: ["অ্যাডমিন", "Admin"], icon: ShieldCheck, to: "/admin" },
];

export default function Login() {
  const { t } = useLang();
  const [role, setRole] = useState(roles[0]);
  const [otp, setOtp] = useState(false);
  const [texted, setTexted] = useState(false); // true when the code was sent by SMS, not shown on screen
  const [signup, setSignup] = useState(false);
  const [applying, setApplying] = useState(false); // lender application screen
  const inp = "mt-1 w-full rounded-xl border border-slate-300 p-2.5";
  const nav = useNavigate();
  const [live, setLive] = useState(false); // true when the backend answers
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [gender, setGender] = useState("male");
  const [district, setDistrict] = useState("Jhenaidah");
  const [cert, setCert] = useState(null); // { name, data } an expert may attach at signup
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const apiRole = role.k === "labour" ? "worker" : role.k;
  const phoneValue = phone || (live ? !signup && DEMO_PHONE[apiRole] || "" : "01712345678");

  useEffect(() => {
    clearSession(); // arriving here means logged out
    if (apiConfigured) api("/health").then(() => setLive(true), () => setLive(false));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!live) return otp ? nav(role.to) : setOtp(true);
    setError(null);
    setBusy(true);
    try {
      if (!otp) {
        const res = await api("/auth/request-otp", { method: "POST", body: { phone: phoneValue } });
        setCode(res.devCode ?? ""); setTexted(res.devCode === undefined);
        setOtp(true);
      } else {
        const body = { phone: phoneValue, code, ...(signup && { name, gender, district, role: apiRole }) };
        const res = await api("/auth/verify-otp", { method: "POST", body });
        setSession(res);
        if (signup && cert && res.user.role === "expert") {
          try { await api("/certificate/me", { method: "PUT", body: { file: cert.data } }); } catch { /* the expert can upload it again from the dashboard */ }
        }
        nav(HOME[res.user.role]);
      }
    } catch (err) {
      setOtp(false); // the code is used up or wrong, so ask for a new one
      setError(err.data?.needsSignup
        ? t("এই নম্বরে কোনো অ্যাকাউন্ট নেই। নতুন নিবন্ধন করুন।", "No account for this number. Please sign up.")
        : err.message);
    } finally {
      setBusy(false);
    }
  };
  if (applying) return <LenderApply onBack={() => { setApplying(false); setSignup(false); setOtp(false); }} />;
  return (
    <div className="hero-sky relative min-h-screen overflow-hidden">
      <PhotoBg name="sack" sceneClass="h-[300px]" overlay="bg-leaf-900/45" />
      <div className="relative mx-auto grid max-w-lg gap-6 p-6 pt-12">
        <div className="flex items-center justify-between"><Logo light /><LangToggle dark /></div>
        <form className="card space-y-4 p-6 shadow-2xl" onSubmit={submit}>
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
            {[[false, ["লগইন", "Log in"]], [true, ["নতুন নিবন্ধন", "Sign up"]]].map(([v, l]) => (
              <button type="button" key={l[1]} onClick={() => { setSignup(v); setOtp(false); setError(null); if (v && (role.k === "lender" || role.k === "admin")) setRole(roles[0]); }} className={`rounded-lg py-2 ${signup === v ? "bg-white text-leaf-700 shadow-sm" : "text-slate-500"}`}>{t(l)}</button>
            ))}
          </div>
          <h1 className="text-xl font-bold">{signup ? t("কৃষি বন্ধুতে যোগ দিন", "Join Krishi Bondhu") : t("আবার স্বাগতম", "Welcome back")}</h1>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-3">
            {roles.filter((r) => !(r.k === "admin" && !live) && !(live && signup && (r.k === "lender" || r.k === "admin"))).map((r) => (
              <button type="button" key={r.k} onClick={() => { setRole(r); setPhone(""); setOtp(false); setError(null); }} className={`rounded-xl border px-1 py-3 text-center ${role.k === r.k ? "border-leaf-600 bg-leaf-50 text-leaf-700" : "border-slate-200"}`}>
                <r.icon className="mx-auto" /><div className="mt-1 text-xs font-semibold leading-tight">{t(r.t)}</div>
              </button>
            ))}
          </div>
          {signup && (
            <>
              <label className="block"><span className="text-sm font-semibold">{t("পুরো নাম", "Full name")}</span><input required value={name} onChange={(e) => setName(e.target.value)} placeholder={t("যেমন: রহিম উদ্দিন", "e.g. Rahim Uddin")} className={inp} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="text-sm font-semibold">{t("লিঙ্গ", "Gender")}</span>
                  <select className={inp} value={gender} onChange={(e) => setGender(e.target.value)}><option value="male">{t("পুরুষ", "Male")}</option><option value="female">{t("নারী", "Female")}</option><option value="other">{t("অন্যান্য", "Other")}</option></select></label>
                <label className="block"><span className="text-sm font-semibold">{t("জেলা", "District")}</span>
                  <select className={inp} value={district} onChange={(e) => setDistrict(e.target.value)}>{DISTRICTS.map((d) => <option key={d[1]} value={d[1]}>{t(d)}</option>)}</select></label>
              </div>
            </>
          )}
          {signup && live && apiRole === "expert" && (
            <label className="block"><span className="text-sm font-semibold">{t("যোগ্যতার সার্টিফিকেট (ছবি বা PDF)", "Qualification certificate (photo or PDF)")}</span>
              <input type="file" accept="image/*,application/pdf" data-testid="signup-cert" className={inp} onChange={async (e) => {
                const f = e.target.files?.[0];
                setCert(null);
                if (!f) return;
                try { setCert({ name: f.name, data: await readCertificate(f) }); setError(null); } catch (err) { setError(err.message === "big" ? t("ফাইল বড় (সর্বোচ্চ ৩ MB)।", "That file is too large (3 MB at most).") : t("ফাইলটি পড়া যায়নি।", "Could not read that file.")); e.target.value = ""; }
              }} />
              <span className="text-xs text-slate-500">{cert ? t(`${cert.name} যুক্ত হয়েছে`, `${cert.name} attached`) : t("অ্যাডমিন এটি দেখে আপনাকে যাচাই করবেন। পরে ড্যাশবোর্ড থেকেও দিতে পারবেন।", "An admin checks it before verifying you. You can also add it later from your dashboard.")}</span>
            </label>
          )}
          <label className="block"><span className="text-sm font-semibold">{t("মোবাইল নম্বর", "Mobile number")}</span><input type="tel" required value={phoneValue} onChange={(e) => { setPhone(e.target.value); setOtp(false); }} placeholder="01XXXXXXXXX" className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>
          {otp && <label className="block"><span className="text-sm font-semibold">{live ? (texted ? t("আপনার ফোনে পাঠানো ৬ সংখ্যার কোড", "The 6-digit code we texted you") : t("OTP কোড (ডেমো: স্বয়ংক্রিয়ভাবে বসানো)", "OTP code (demo: filled in for you)")) : t("OTP কোড (ডেমো: যেকোনো ৪ সংখ্যা)", "OTP code (demo: any 4 digits)")}</span><input {...(live ? { value: code, onChange: (e) => setCode(e.target.value), required: true } : { defaultValue: "1234" })} className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>}
          {signup && otp && <label className="flex items-start gap-2 text-sm"><input type="checkbox" required className="mt-1" /> {t("আমি শর্তাবলী মেনে নিচ্ছি। আমার তথ্য আমার সম্মতি ছাড়া কারো সাথে শেয়ার হবে না।", "I accept the terms. My data is never shared without my consent.")}</label>}
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
          <button disabled={busy} className="btn-primary w-full">{otp ? (signup ? t("অ্যাকাউন্ট খুলুন", "Create account") : t("প্রবেশ করুন", "Enter")) : t("OTP পাঠান", "Send OTP")}</button>
          {live && <p className="text-center text-sm">{t("ঋণদাতা প্রতিষ্ঠান (MFI)?", "A lender (MFI)?")} <button type="button" onClick={() => setApplying(true)} className="font-semibold text-leaf-700 underline">{t("এখানে আবেদন করুন", "Apply here")}</button></p>}
          <p className="text-center text-xs text-slate-500">{t("স্মার্টফোন নেই? নিকটস্থ ইউনিয়ন ডিজিটাল সেন্টারে এজেন্টের মাধ্যমে নিবন্ধন করুন।", "No smartphone? Register through an agent at your nearest Union Digital Centre.")}</p>
        </form>
      </div>
    </div>
  );
}
