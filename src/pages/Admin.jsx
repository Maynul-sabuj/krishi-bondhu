import { useState } from "react";
import { BadgeCheck, Clock, Trash2, Warehouse } from "lucide-react";
import { api, liveUser, useApi } from "../api";
import { useLang } from "../i18n";
import { RoleHeader } from "../components/Layout";
import { Link } from "react-router-dom";

// Admin screen: verify the experts who signed up themselves, and list real storage warehouses. Needs the backend and an admin login.
export default function Admin() {
  const user = liveUser("admin");
  return user ? <LiveAdmin user={user} /> : <NeedsLogin />;
}

function NeedsLogin() {
  const { t } = useLang();
  return (
    <div className="min-h-screen">
      <RoleHeader chip={["অ্যাডমিন", "Admin"]} />
      <div className="mx-auto max-w-xl p-8 text-center">
        <p className="card p-6 text-slate-600">{t("অ্যাডমিন স্ক্রিন দেখতে ব্যাকএন্ড চালু করে অ্যাডমিন হিসেবে লগইন করুন।", "To see this screen, run the backend and log in as admin.")}</p>
        <Link to="/login" className="btn-primary mt-4 inline-block">{t("লগইন", "Log in")}</Link>
      </div>
    </div>
  );
}

function LiveAdmin({ user }) {
  const { t, n } = useLang();
  const { data, error, reload } = useApi("/admin/experts");
  const [failed, setFailed] = useState(null);
  const [tab, setTab] = useState("pending");
  const [section, setSection] = useState("experts");
  const all = data?.experts ?? [];
  const shown = all.filter((e) => (tab === "pending" ? !e.verified : e.verified));

  const decide = async (id, verified) => {
    setFailed(null);
    try { await api(`/admin/experts/${id}/verify`, { method: "POST", body: { verified } }); } catch (e) { setFailed(e.message); }
    reload();
  };

  return (
    <div className="min-h-screen">
      <RoleHeader chip={[`অ্যাডমিন: ${user.name}`, `Admin: ${user.name}`]} chipCls="bg-slate-100 text-slate-700" />
      <div className="mx-auto max-w-3xl p-5 md:p-8">
        <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          {[["experts", ["বিশেষজ্ঞ", "Experts"]], ["warehouses", ["গুদাম", "Warehouses"]]].map(([k, l]) => (
            <button key={k} onClick={() => setSection(k)} className={`rounded-lg py-2 ${section === k ? "bg-white text-leaf-700 shadow-sm" : "text-slate-500"}`}>{t(l)}</button>
          ))}
        </div>
        {section === "warehouses" ? <Warehouses /> : <>
        <h1 className="text-2xl font-bold text-leaf-900 md:text-3xl">{t("বিশেষজ্ঞ যাচাই", "Expert verification")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("যাচাই না হওয়া পর্যন্ত বিশেষজ্ঞ কৃষকদের তালিকায় দেখা যায় না।", "Experts stay hidden from farmers until you verify them.")}</p>
        <div className="mt-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          {[["pending", ["অপেক্ষমাণ", "Pending"], all.filter((e) => !e.verified).length], ["verified", ["যাচাইকৃত", "Verified"], all.filter((e) => e.verified).length]].map(([k, l, c]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-lg py-2 ${tab === k ? "bg-white text-leaf-700 shadow-sm" : "text-slate-500"}`}>{t(l)} ({n(c)})</button>
          ))}
        </div>
        {(failed || error) && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || error}</p>}
        <div className="mt-4 space-y-3">
          {data && shown.length === 0 && <p className="card p-5 text-slate-500">{tab === "pending" ? t("কেউ অপেক্ষায় নেই।", "Nobody is waiting.") : t("এখনও কেউ যাচাই হয়নি।", "No verified experts yet.")}</p>}
          {shown.map((e) => (
            <div key={e.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <div className="font-bold">{e.name}</div>
                <div className="text-sm text-slate-500">{e.phone} · {e.district}</div>
                <div className="mt-1 text-sm">{e.field}</div>
              </div>
              {e.verified
                ? <button onClick={() => decide(e.id, false)} className="btn-ghost py-1 text-sm"><BadgeCheck size={15} className="mr-1 inline" />{t("প্রত্যাহার", "Remove")}</button>
                : <button onClick={() => decide(e.id, true)} className="btn-primary py-1 text-sm"><Clock size={15} className="mr-1 inline" />{t("যাচাই করুন", "Verify")}</button>}
            </div>
          ))}
        </div>
        </>}
      </div>
    </div>
  );
}

const BLANK = { name: "", place: "", owner: "", type: "dry", cap: "", per_ton_month: "", feats: "" };

function Warehouses() {
  const { t, n } = useLang();
  const { data, error, reload } = useApi("/admin/warehouses");
  const [f, setF] = useState(BLANK);
  const [failed, setFailed] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const add = async (e) => {
    e.preventDefault();
    setFailed(null);
    try {
      await api("/admin/warehouses", { method: "POST", body: { ...f, cap: Number(f.cap), per_ton_month: Number(f.per_ton_month), feats: f.feats.split(",").map((x) => x.trim()).filter(Boolean) } });
      setF(BLANK);
    } catch (err) { setFailed(err.message); }
    reload();
  };
  const remove = async (w) => {
    if (!window.confirm(t("এই গুদাম মুছবেন?", `Remove ${w.name_en}?`))) return;
    setFailed(null);
    try { await api(`/admin/warehouses/${w.id}`, { method: "DELETE" }); } catch (err) { setFailed(err.message); }
    reload();
  };
  const input = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm";

  return (
    <div>
      <h1 className="text-2xl font-bold text-leaf-900 md:text-3xl">{t("গুদাম তালিকা", "Warehouse list")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("শুধু আসল গুদাম যোগ করুন। কৃষকরা এখানে থেকেই জায়গা বুক করেন।", "Add real storage facilities only. Farmers book space from this list.")}</p>
      <form onSubmit={add} className="card mt-5 grid gap-3 p-5 sm:grid-cols-2">
        <input required className={input} placeholder={t("গুদামের নাম", "Warehouse name")} value={f.name} onChange={set("name")} maxLength={80} />
        <input required className={input} placeholder={t("এলাকা / জেলা", "Place / district")} value={f.place} onChange={set("place")} maxLength={80} />
        <input required className={input} placeholder={t("মালিক", "Owner")} value={f.owner} onChange={set("owner")} maxLength={80} />
        <select className={input} value={f.type} onChange={set("type")}><option value="dry">{t("শুকনো গুদাম", "Dry store")}</option><option value="cold">{t("হিমাগার", "Cold storage")}</option></select>
        <input required type="number" min="1" step="any" className={input} placeholder={t("ধারণক্ষমতা (টন)", "Capacity (tons)")} value={f.cap} onChange={set("cap")} />
        <input required type="number" min="1" step="1" className={input} placeholder={t("ভাড়া (৳ প্রতি টন, মাসে)", "Rent (৳ per ton per month)")} value={f.per_ton_month} onChange={set("per_ton_month")} />
        <input className={`${input} sm:col-span-2`} placeholder={t("সুবিধা, কমা দিয়ে (যেমন: নিরাপত্তা, বিদ্যুৎ)", "Features, comma separated (e.g. Security, Power backup)")} value={f.feats} onChange={set("feats")} />
        <button className="btn-primary sm:col-span-2">{t("গুদাম যোগ করুন", "Add warehouse")}</button>
      </form>
      {(failed || error) && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || error}</p>}
      <div className="mt-4 space-y-3">
        {data && data.warehouses.length === 0 && <p className="card p-5 text-slate-500">{t("এখনও কোনো গুদাম নেই।", "No warehouses yet. Farmers will see an empty list until you add one.")}</p>}
        {data?.warehouses.map((w) => (
          <div key={w.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <div className="font-bold"><Warehouse size={15} className="mr-1 inline" />{w.name_en}</div>
              <div className="text-sm text-slate-500">{w.place_en} · {w.owner_en} · {w.type === "cold" ? t("হিমাগার", "Cold") : t("শুকনো", "Dry")}</div>
              <div className="mt-1 text-sm">{n(w.cap)} {t("টন", "t")} · ৳{n(w.per_ton_month)}/{t("টন/মাস", "t/month")}{w.active_bookings > 0 && <span className="ml-2 text-leaf-700">{n(w.active_bookings)} {t("সক্রিয় বুকিং", "active bookings")}</span>}</div>
            </div>
            <button onClick={() => remove(w)} className="btn-ghost py-1 text-sm text-red-600"><Trash2 size={15} className="mr-1 inline" />{t("মুছুন", "Remove")}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
