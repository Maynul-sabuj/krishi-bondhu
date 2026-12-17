// Buyer side of requests: post what you need, then accept or decline farmers' offers.
import { useState } from "react";
import { Link } from "react-router-dom";
import { api, useApi } from "../api";
import { CROPS, cropLabel } from "../crops";
import { useLang } from "../i18n";
import { inputCls } from "./ui";

const STATUS = { open: ["খোলা", "Open", "bg-blue-50 text-blue-700"], fulfilled: ["সম্পন্ন", "Fulfilled", "bg-leaf-100 text-leaf-700"], closed: ["বন্ধ", "Closed", "bg-slate-100 text-slate-500"] };

export default function LiveBuyerRequests({ onOrder }) {
  const { t, n, tk } = useLang();
  const { data, error, reload } = useApi("/requests");
  const [form, setForm] = useState({ crop_en: CROPS[0][1], qty: "", offer_price: "", needed_by: "" });
  const [failed, setFailed] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const run = async (fn) => { setFailed(null); try { await fn(); } catch (e) { setFailed(e.message); } reload(); };
  const post = (e) => {
    e.preventDefault();
    run(async () => {
      await api("/requests", { method: "POST", body: { crop_en: form.crop_en, qty: Number(form.qty), offer_price: Number(form.offer_price), needed_by: form.needed_by || null } });
      setForm({ ...form, qty: "", offer_price: "", needed_by: "" });
    });
  };
  const decide = (q, o, action) => run(async () => {
    const r = await api(`/requests/${q.id}/offers/${o.id}/${action}`, { method: "POST" });
    if (action === "accept") onOrder?.(r.order_id);
  });

  return (
    <div className="space-y-4">
      <form onSubmit={post} className="card grid gap-3 p-5 sm:grid-cols-5">
        <label className="block text-sm font-semibold">{t("ফসল", "Crop")}<select className={`${inputCls} mt-1 font-normal`} value={form.crop_en} onChange={set("crop_en")}>{CROPS.map((c) => <option key={c[1]} value={c[1]}>{t(c)}</option>)}</select></label>
        <label className="block text-sm font-semibold">{t("পরিমাণ (কেজি)", "Quantity (kg)")}<input required type="number" min="1" max="100000" className={`${inputCls} mt-1 font-normal`} value={form.qty} onChange={set("qty")} /></label>
        <label className="block text-sm font-semibold">{t("দাম (৳/কেজি)", "Price (৳/kg)")}<input required type="number" min="1" step="0.5" className={`${inputCls} mt-1 font-normal`} value={form.offer_price} onChange={set("offer_price")} /></label>
        <label className="block text-sm font-semibold">{t("কবে লাগবে", "Needed by")}<input type="date" className={`${inputCls} mt-1 font-normal`} value={form.needed_by} onChange={set("needed_by")} /></label>
        <button className="btn-primary self-end">{t("অনুরোধ পাঠান", "Post request")}</button>
      </form>
      {(failed || error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || error}</p>}
      {data && data.requests.length === 0 && <p className="card p-5 text-slate-500">{t("এখনও কোনো অনুরোধ নেই। কৃষকেরা এখানে আপনাকে অফার পাঠাবেন।", "No requests yet. Farmers will send you offers here.")}</p>}
      {data?.requests.map((q) => {
        const st = STATUS[q.status];
        return (
          <div key={q.id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><b>{t(cropLabel(q.crop_en))}</b> · {n(q.qty)} {t("কেজি", "kg")} · {tk(q.offer_price)}/{t("কেজি", "kg")}{q.needed_by && <span className="text-sm text-slate-500"> · {t("লাগবে", "by")} {q.needed_by}</span>}</div>
              <div className="flex items-center gap-2">
                <span className={`chip ${st[2]}`}>{t(st)}</span>
                {q.status === "open" && <button onClick={() => run(() => api(`/requests/${q.id}/close`, { method: "POST" }))} className="btn-ghost py-1 text-sm">{t("বন্ধ করুন", "Close")}</button>}
              </div>
            </div>
            {q.offers.length > 0 && (
              <ul className="mt-3 divide-y">
                {q.offers.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <span><b>{o.farmer_name}</b> · {o.farmer_district} · {n(o.qty)} {t("কেজি", "kg")} <span className="text-slate-500">({tk(o.qty * q.offer_price)})</span></span>
                    {o.status === "pending" && q.status === "open"
                      ? <span className="flex gap-2"><button onClick={() => decide(q, o, "accept")} className="btn-primary py-1 text-sm">{t("গ্রহণ", "Accept")}</button><button onClick={() => decide(q, o, "decline")} className="btn-ghost py-1 text-sm">{t("প্রত্যাখ্যান", "Decline")}</button></span>
                      : <span className={`chip ${o.status === "accepted" ? "bg-leaf-100 text-leaf-700" : "bg-slate-100 text-slate-500"}`}>{o.status === "accepted" ? t("গৃহীত", "Accepted") : t("প্রত্যাখ্যাত", "Declined")}</span>}
                  </li>
                ))}
              </ul>
            )}
            {q.status === "fulfilled" && <Link to="#" onClick={(e) => { e.preventDefault(); document.getElementById("my-orders")?.scrollIntoView({ behavior: "smooth" }); }} className="mt-2 inline-block text-sm font-semibold text-leaf-700">{t("অর্ডার দেখুন ↓", "See the order ↓")}</Link>}
          </div>
        );
      })}
    </div>
  );
}
