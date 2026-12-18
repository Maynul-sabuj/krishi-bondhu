// Farmer profile backed by the API: real details, totals and recent activity.
import { useState } from "react";
import { MapPin, Phone, Sprout, Pencil, Award, ShoppingBag, Landmark, BookOpen } from "lucide-react";
import { Field, inputCls } from "./ui";
import LivePayments from "./LivePayments";
import { api, getSession, setSession, useApi } from "../api";
import { DISTRICTS } from "../districts";
import { describe } from "../notifyText";
import { useLang } from "../i18n";

export default function LiveProfile() {
  const lang = useLang();
  const { t, n } = lang;
  const { data, error, reload } = useApi("/profile");
  const [edit, setEdit] = useState(false);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(null);
  const [form, setForm] = useState(null);

  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>;
  if (!data) return null;
  const { user, profile, stats, activity } = data;
  const crops = profile.crops.split(",").map((c) => c.trim()).filter(Boolean);

  const startEdit = () => {
    setForm({ name: user.name, district: user.district ?? DISTRICTS[0][1], village: profile.village, land_acres: profile.land_acres ?? "", crops: profile.crops });
    setSaved(false); setFailed(null); setEdit(true);
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    setFailed(null);
    try {
      const res = await api("/profile", { method: "PUT", body: { ...form, land_acres: form.land_acres === "" ? null : Number(form.land_acres) } });
      const s = getSession();
      if (s) setSession({ ...s, user: { ...s.user, name: res.user.name, district: res.user.district } });
      setEdit(false); setSaved(true);
      reload();
      window.location.reload(); // the sidebar reads the name from the session
    } catch (err) { setFailed(err.message); }
  };
  const tiles = [
    { i: ShoppingBag, v: n(stats.sales), l: ["সফল বিক্রি", "Completed sales"] },
    { i: Landmark, v: n(stats.score), l: ["ক্রেডিট স্কোর", "Credit score"] },
    { i: BookOpen, v: n(stats.courses), l: ["কোর্স শুরু", "Courses started"] },
    { i: Award, v: n(stats.certificates), l: ["সার্টিফিকেট", "Certificates"] },
  ];
  const when = (s) => new Date(s.replace(" ", "T") + "Z").toLocaleDateString(lang.lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short" });

  return (
    <>
      <div className="card overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-leaf-900 via-leaf-700 to-paddy-400" />
        <div className="flex flex-wrap items-end gap-4 px-6 pb-6">
          <div className="-mt-12 grid h-24 w-24 place-items-center rounded-3xl border-4 border-white bg-leaf-100 text-5xl shadow">👨🏽‍🌾</div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-leaf-900">{user.name}</h1>
            <div className="flex flex-wrap gap-3 text-sm text-slate-500">
              <span className="flex items-center gap-1"><MapPin size={14} /> {[profile.village, user.district].filter(Boolean).join(", ")}</span>
              <span className="flex items-center gap-1"><Phone size={14} /> {user.phone}</span>
              {profile.land_acres != null && <span className="flex items-center gap-1"><Sprout size={14} /> {n(profile.land_acres)} {t("একর", "acres")}</span>}
            </div>
          </div>
          <button onClick={startEdit} className="btn-ghost"><Pencil size={16} /> {t("প্রোফাইল সম্পাদনা", "Edit profile")}</button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(({ i: I, v, l }) => <div key={l[1]} className="card flex items-center gap-3 p-5"><span className="grid h-11 w-11 place-items-center rounded-xl bg-leaf-50 text-leaf-700"><I size={20} /></span><div><div className="text-2xl font-bold">{v}</div><div className="text-sm text-slate-500">{t(l)}</div></div></div>)}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          {edit ? (
            <form className="space-y-4" onSubmit={save}>
              <h2 className="font-bold">{t("তথ্য হালনাগাদ", "Update details")}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("নাম", "Name")}><input required maxLength={80} className={inputCls} value={form.name} onChange={set("name")} /></Field>
                <Field label={t("মোবাইল", "Mobile")}><input disabled className={`${inputCls} bg-slate-50 text-slate-500`} value={user.phone} /></Field>
                <Field label={t("জেলা", "District")}><select className={inputCls} value={form.district} onChange={set("district")}>{DISTRICTS.map((d) => <option key={d[1]} value={d[1]}>{t(d)}</option>)}</select></Field>
                <Field label={t("গ্রাম", "Village")}><input maxLength={80} className={inputCls} value={form.village} onChange={set("village")} /></Field>
                <Field label={t("জমির পরিমাণ (একর)", "Land (acres)")}><input type="number" min="0" step="0.01" className={inputCls} value={form.land_acres} onChange={set("land_acres")} /></Field>
                <Field label={t("প্রধান ফসল", "Main crops")}><input maxLength={120} className={inputCls} value={form.crops} onChange={set("crops")} placeholder={t("ধান, টমেটো", "Rice, tomato")} /></Field>
              </div>
              {failed && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed}</p>}
              <div className="flex gap-2"><button className="btn-primary">{t("সংরক্ষণ করুন", "Save")}</button><button type="button" onClick={() => setEdit(false)} className="btn-ghost">{t("বাতিল", "Cancel")}</button></div>
            </form>
          ) : (
            <>
              <h2 className="font-bold">{t("সাম্প্রতিক কার্যক্রম", "Recent activity")}</h2>
              {saved && <p className="mt-2 rounded-xl bg-leaf-50 p-2 text-sm text-leaf-700">{t("প্রোফাইল হালনাগাদ হয়েছে ✓", "Profile updated ✓")}</p>}
              {activity.length === 0 && <p className="mt-3 text-sm text-slate-500">{t("এখনও কোনো কার্যক্রম নেই।", "No activity yet.")}</p>}
              <ul className="mt-3 divide-y">{activity.map((a) => <li key={a.id} className="flex items-center gap-3 py-3"><span className="flex-1">{describe(a.kind, a.params, lang)}</span><span className="text-xs text-slate-400">{when(a.created_at)}</span></li>)}</ul>
            </>
          )}
        </div>
        <div className="card p-5 self-start">
          <h3 className="font-bold">{t("আমার ফসল", "My crops")}</h3>
          {crops.length === 0 ? <p className="mt-3 text-sm text-slate-500">{t("প্রোফাইল সম্পাদনা করে ফসল যোগ করুন।", "Edit your profile to add crops.")}</p>
            : <div className="mt-3 flex flex-wrap gap-2">{crops.map((c) => <span key={c} className="chip bg-leaf-50 px-3 py-1.5 text-sm text-leaf-700">🌱 {c}</span>)}</div>}
        </div>
      </div>
      <h2 className="mb-3 mt-8 text-xl font-bold text-leaf-900">{t("পেমেন্ট ইতিহাস", "Payment history")}</h2>
      <LivePayments />
    </>
  );
}
