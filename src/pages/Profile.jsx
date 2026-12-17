import { useState } from "react";
import { MapPin, Phone, Sprout, Pencil, Award, ShoppingBag, Landmark, BookOpen, CheckCircle2 } from "lucide-react";
import { Field, inputCls } from "../components/ui";
import { farmer, credit } from "../data";
import { profileActivity } from "../data2";
import { useLang } from "../i18n";
import { liveUser } from "../api";
import LiveProfile from "../components/LiveProfile";

export default function Profile() {
  return liveUser("farmer") ? <LiveProfile /> : <SampleProfile />;
}

function SampleProfile() {
  const { t, n, tk } = useLang();
  const [edit, setEdit] = useState(false);
  const [saved, setSaved] = useState(false);
  const stats = [
    { i: ShoppingBag, v: n(12), l: ["সফল বিক্রি", "Completed sales"] },
    { i: Landmark, v: n(credit.score), l: ["ক্রেডিট স্কোর", "Credit score"] },
    { i: BookOpen, v: n(3), l: ["কোর্স", "Courses"] },
    { i: Award, v: n(1), l: ["সার্টিফিকেট", "Certificates"] },
  ];
  return (
    <>
      <div className="card overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-leaf-900 via-leaf-700 to-paddy-400" />
        <div className="flex flex-wrap items-end gap-4 px-6 pb-6">
          <div className="-mt-12 grid h-24 w-24 place-items-center rounded-3xl border-4 border-white bg-leaf-100 text-5xl shadow">👨🏽‍🌾</div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-leaf-900">{t(farmer.name)}</h1>
            <div className="flex flex-wrap gap-3 text-sm text-slate-500"><span className="flex items-center gap-1"><MapPin size={14} /> {t(farmer.village)}</span><span className="flex items-center gap-1"><Phone size={14} /> 017XX-XXX678</span><span className="flex items-center gap-1"><Sprout size={14} /> {n(farmer.land)} {t("একর", "acres")}</span></div>
          </div>
          <span className="chip bg-leaf-100 text-leaf-700"><CheckCircle2 size={14} /> {t("NID যাচাইকৃত", "NID verified")}</span>
          <button onClick={() => { setEdit(!edit); setSaved(false); }} className="btn-ghost"><Pencil size={16} /> {t("প্রোফাইল সম্পাদনা", "Edit profile")}</button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ i: I, v, l }) => <div key={l[1]} className="card flex items-center gap-3 p-5"><span className="grid h-11 w-11 place-items-center rounded-xl bg-leaf-50 text-leaf-700"><I size={20} /></span><div><div className="text-2xl font-bold">{v}</div><div className="text-sm text-slate-500">{t(l)}</div></div></div>)}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          {edit ? (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setSaved(true); setEdit(false); }}>
              <h2 className="font-bold">{t("তথ্য হালনাগাদ", "Update details")}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("নাম", "Name")}><input className={inputCls} defaultValue={t(farmer.name)} /></Field>
                <Field label={t("মোবাইল", "Mobile")}><input className={inputCls} defaultValue="01712345678" /></Field>
                <Field label={t("জেলা", "District")}><input className={inputCls} defaultValue={t("ঝিনাইদহ", "Jhenaidah")} /></Field>
                <Field label={t("জমির পরিমাণ (একর)", "Land (acres)")}><input className={inputCls} defaultValue="1.5" /></Field>
                <Field label={t("bKash নম্বর", "bKash number")}><input className={inputCls} defaultValue="01712345678" /></Field>
                <Field label={t("প্রধান ফসল", "Main crops")}><input className={inputCls} defaultValue={t("ধান, টমেটো, বেগুন", "Rice, tomato, brinjal")} /></Field>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" defaultChecked /> {t("ঋণের জন্য আমার বিক্রির তথ্য পার্টনার ঋণদাতার সাথে শেয়ার করতে সম্মতি দিচ্ছি", "I consent to share my sales data with partner lenders for loans")}</label>
              <button className="btn-primary">{t("সংরক্ষণ করুন", "Save")}</button>
            </form>
          ) : (
            <>
              <h2 className="font-bold">{t("সাম্প্রতিক কার্যক্রম", "Recent activity")}</h2>
              {saved && <p className="mt-2 rounded-xl bg-leaf-50 p-2 text-sm text-leaf-700">{t("প্রোফাইল হালনাগাদ হয়েছে ✓", "Profile updated ✓")}</p>}
              <ul className="mt-3 divide-y">{profileActivity.map((a) => <li key={a.t[1]} className="flex items-center gap-3 py-3"><span className="text-2xl">{a.icon}</span><span className="flex-1">{t(a.t)}</span><span className="text-xs text-slate-400">{t(a.ago)}</span></li>)}</ul>
            </>
          )}
        </div>
        <div className="space-y-4">
          <div className="card p-5"><h3 className="font-bold">{t("আমার ফসল", "My crops")}</h3><div className="mt-3 flex flex-wrap gap-2">{[["🌾", "ধান", "Rice"], ["🍅", "টমেটো", "Tomato"], ["🍆", "বেগুন", "Brinjal"]].map(([e, b, en]) => <span key={en} className="chip bg-leaf-50 px-3 py-1.5 text-sm text-leaf-700">{e} {t(b, en)}</span>)}</div></div>
          <div className="card p-5"><h3 className="font-bold">{t("এই মৌসুমের আয়", "Income this season")}</h3><div className="mt-2 text-3xl font-bold text-leaf-700">{tk(68400)}</div><div className="text-sm text-slate-500">{t("ফড়িয়া দামের চেয়ে +৩১%", "+31% vs. middleman price")}</div></div>
          <div className="card p-5"><h3 className="font-bold">{t("ভাষা ও নোটিফিকেশন", "Language and alerts")}</h3><label className="mt-3 flex items-center justify-between text-sm">{t("SMS সতর্কতা", "SMS alerts")}<input type="checkbox" defaultChecked /></label><label className="mt-2 flex items-center justify-between text-sm">{t("ভয়েস উত্তর", "Voice answers")}<input type="checkbox" defaultChecked /></label></div>
        </div>
      </div>
    </>
  );
}
