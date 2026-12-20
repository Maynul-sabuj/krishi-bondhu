import { useState } from "react";
import { Landmark } from "lucide-react";
import { api } from "../api";
import { Logo } from "./Layout";
import { useLang, LangToggle } from "../i18n";
import { DISTRICTS } from "../districts";
import { PhotoBg } from "./Photo";

// An MFI applies for a lender account: prove the phone with an OTP, send the details, wait for an admin to approve.
export default function LenderApply({ onBack }) {
  const { t } = useLang();
  const inp = "mt-1 w-full rounded-xl border border-slate-300 p-2.5";
  const [f, setF] = useState({ org_name: "", contact_name: "", license_no: "", place: "Dhaka", phone: "", code: "" });
  const [sent, setSent] = useState(false);
  const [texted, setTexted] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); if (k === "phone") setSent(false); };

  const submit = async (e) => {
    e.preventDefault();
    setError(null); setBusy(true);
    try {
      if (!sent) {
        const res = await api("/auth/request-otp", { method: "POST", body: { phone: f.phone } });
        setF((x) => ({ ...x, code: res.devCode ?? "" })); setTexted(res.devCode === undefined); setSent(true);
      } else {
        await api("/auth/lender-apply", { method: "POST", body: f });
        setDone(true);
      }
    } catch (err) {
      setSent(false); setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="hero-sky relative min-h-screen overflow-hidden">
      <PhotoBg name="sack" sceneClass="h-[300px]" overlay="bg-leaf-900/45" />
      <div className="relative mx-auto grid max-w-lg gap-6 p-6 pt-12">
        <div className="flex items-center justify-between"><Logo light /><LangToggle dark /></div>
        <div className="card space-y-4 p-6 shadow-2xl">
          {done ? (
            <>
              <Landmark className="text-leaf-600" size={32} />
              <h1 className="text-xl font-bold">{t("আবেদন জমা হয়েছে", "Application received")}</h1>
              <p className="text-sm text-slate-600">{t("আমাদের অ্যাডমিন আপনার লাইসেন্স যাচাই করবেন। অনুমোদন পেলে এই নম্বর দিয়ে ঋণদাতা হিসেবে লগইন করতে পারবেন।", "Our admin will check your licence. Once approved, log in as a lender with this phone number.")}</p>
              <button className="btn-primary w-full" onClick={onBack}>{t("লগইন পাতায় ফিরুন", "Back to log in")}</button>
            </>
          ) : (
            <form className="space-y-4" onSubmit={submit}>
              <h1 className="flex items-center gap-2 text-xl font-bold"><Landmark className="text-leaf-600" /> {t("ঋণদাতা (MFI) হিসেবে আবেদন", "Apply as a lender (MFI)")}</h1>
              <p className="text-sm text-slate-500">{t("ঋণদাতারা কৃষকদের ক্রেডিট তথ্য দেখতে পারেন, তাই অ্যাডমিনের অনুমোদন লাগে।", "Lenders can see farmers' credit data, so an admin must approve every account.")}</p>
              <label className="block"><span className="text-sm font-semibold">{t("প্রতিষ্ঠানের নাম", "Organisation name")}</span><input required maxLength={100} className={inp} value={f.org_name} onChange={set("org_name")} /></label>
              <label className="block"><span className="text-sm font-semibold">{t("যোগাযোগকারীর নাম", "Contact person")}</span><input required maxLength={80} className={inp} value={f.contact_name} onChange={set("contact_name")} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="text-sm font-semibold">{t("MRA লাইসেন্স নম্বর", "MRA licence no.")}</span><input required maxLength={60} className={inp} value={f.license_no} onChange={set("license_no")} /></label>
                <label className="block"><span className="text-sm font-semibold">{t("জেলা", "District")}</span><select className={inp} value={f.place} onChange={set("place")}>{DISTRICTS.map((d) => <option key={d[1]} value={d[1]}>{t(d)}</option>)}</select></label>
              </div>
              <label className="block"><span className="text-sm font-semibold">{t("মোবাইল নম্বর", "Mobile number")}</span><input type="tel" required className={inp} value={f.phone} onChange={set("phone")} placeholder="01XXXXXXXXX" /></label>
              {sent && <label className="block"><span className="text-sm font-semibold">{texted ? t("আপনার ফোনে পাঠানো ৬ সংখ্যার কোড", "The 6-digit code we texted you") : t("OTP কোড (ডেমোতে স্ক্রিনে দেখানো)", "OTP code (shown here in the demo)")}</span><input required inputMode="numeric" maxLength={6} className={inp} value={f.code} onChange={set("code")} /></label>}
              {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
              <button disabled={busy} className="btn-primary w-full">{sent ? t("আবেদন জমা দিন", "Submit application") : t("OTP পাঠান", "Send OTP")}</button>
              <button type="button" onClick={onBack} className="w-full text-center text-sm text-slate-500 underline">{t("ফিরে যান", "Back")}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
