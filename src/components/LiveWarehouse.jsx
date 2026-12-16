// Warehouse bookings backed by the API.
import { useState } from "react";
import { api, useApi } from "../api";
import { useLang } from "../i18n";
import { PageTitle } from "./Layout";
import { Modal, Field, inputCls } from "./ui";

export default function LiveWarehouse() {
  const { t, n, tk } = useLang();
  const list = useApi("/warehouses");
  const mine = useApi("/warehouses/bookings");
  const [type, setType] = useState("all");
  const [book, setBook] = useState(null);
  const [tons, setTons] = useState(5);
  const [months, setMonths] = useState(2);
  const [error, setError] = useState(null);
  const [failed, setFailed] = useState(null);
  const reloadAll = () => { list.reload(); mine.reload(); };
  const items = list.data?.warehouses.filter((w) => type === "all" || w.type === type) ?? [];

  const confirm = async () => {
    setError(null);
    try {
      await api("/warehouses/bookings", { method: "POST", body: { warehouse_id: book.id, tons, months } });
      setBook(null);
      reloadAll();
    } catch (e) {
      setError(e.message);
    }
  };
  const cancel = async (id) => {
    setFailed(null);
    try { await api(`/warehouses/bookings/${id}/cancel`, { method: "POST" }); } catch (e) { setFailed(e.message); }
    reloadAll();
  };
  const state = { active: [["চলমান", "Active"], "bg-leaf-100 text-leaf-700"], ended: [["শেষ", "Ended"], "bg-slate-100 text-slate-500"], cancelled: [["বাতিল", "Cancelled"], "bg-slate-100 text-slate-500"] };

  return (
    <>
      <PageTitle title={["গুদাম ভাড়া", "Warehouse rent"]} sub={["ফসল সংরক্ষণের জায়গা বুক করুন", "Reserve space to store your crop"]}>
        <button onClick={reloadAll} className="btn-ghost">{t("রিফ্রেশ", "Refresh")}</button>
      </PageTitle>
      <p className="mb-4 text-xs text-slate-500">{t("ভাড়া ডেমো মাত্র, কোনো টাকা লেনদেন হয় না। গুদামগুলো নমুনা।", "Rent is a demo, no money moves. The warehouses are sample listings.")}</p>
      {(list.error || mine.error || failed) && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{list.error || mine.error || failed}</p>}
      <div className="mb-5 inline-flex rounded-xl bg-white p-1 shadow-sm">
        {[["all", ["সব", "All"]], ["dry", ["শুকনো", "Dry"]], ["cold", ["কোল্ড", "Cold"]]].map(([k, l]) => (
          <button key={k} onClick={() => setType(k)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${type === k ? "bg-leaf-600 text-white" : "text-slate-600"}`}>{t(l)}</button>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {items.map((w) => (
          <div key={w.id} className="card p-5">
            <div className="flex items-start justify-between gap-2">
              <div><b className="text-lg">{t(w.name_bn, w.name_en)}</b><div className="text-sm text-slate-500">{t(w.place_bn, w.place_en)} · {t(w.owner_bn, w.owner_en)}</div></div>
              <span className="chip bg-slate-100 text-slate-600">{w.type === "cold" ? t("কোল্ড", "Cold") : t("শুকনো", "Dry")}</span>
            </div>
            <div className="mt-3 flex justify-between text-sm"><span>{t("খালি জায়গা", "Space free")}</span><b>{n(w.free)} / {n(w.cap)} {t("টন", "t")}</b></div>
            <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-leaf-500" style={{ width: `${Math.round(((w.cap - w.free) / w.cap) * 100)}%` }} /></div>
            <div className="mt-3 flex flex-wrap gap-1.5">{w.feats.map((f) => <span key={f[1]} className="chip bg-slate-100 text-slate-600">{t(f)}</span>)}</div>
            <div className="mt-4 flex items-center justify-between">
              <div><span className="text-xl font-bold text-leaf-700">{tk(w.per_ton_month)}</span><span className="text-sm text-slate-500"> /{t("টন/মাস", "ton/month")}</span></div>
              <button disabled={w.free <= 0} onClick={() => { setBook(w); setError(null); setTons(Math.min(5, w.free)); }} className="btn-primary py-1.5 disabled:opacity-40">{w.free > 0 ? t("বুক করুন", "Book space") : t("পূর্ণ", "Full")}</button>
            </div>
          </div>
        ))}
      </div>

      {mine.data?.bookings.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-xl font-bold text-leaf-900">{t("আমার বুকিং", "My bookings")}</h2>
          <div className="space-y-3">
            {mine.data.bookings.map((b) => (
              <div key={b.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
                <div><b>{t(b.name_bn, b.name_en)}</b><div className="text-sm text-slate-500">{n(b.tons)} {t("টন", "t")} · {n(b.months)} {t("মাস", "months")} · {t("শেষ", "until")} {b.end_date}</div></div>
                <div className="font-bold">{tk(b.rent)}</div>
                <span className={`chip ${state[b.state][1]}`}>{t(state[b.state][0])}</span>
                {b.state === "active" && <button onClick={() => cancel(b.id)} className="btn-ghost py-1.5 text-sm">{t("বাতিল", "Cancel")}</button>}
              </div>
            ))}
          </div>
        </>
      )}

      {book && (
        <Modal onClose={() => setBook(null)}>
          <div className="space-y-4">
            <h3 className="text-xl font-bold">{t(book.name_bn, book.name_en)}</h3>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("কত টন", "Tons")}><input type="number" min={0.1} step="any" max={book.free} value={tons} onChange={(e) => setTons(Number(e.target.value))} className={inputCls} /></Field>
              <Field label={t("কত মাস", "Months")}><input type="number" min={1} max={12} step={1} value={months} onChange={(e) => setMonths(Math.max(1, Math.min(12, Math.round(Number(e.target.value)) || 1)))} className={inputCls} /></Field>
            </div>
            <div className="flex justify-between rounded-xl bg-leaf-50 p-3 font-semibold"><span>{t("মোট ভাড়া", "Total rent")}</span><span className="text-leaf-700">{tk(Math.round(book.per_ton_month * tons * months * 100) / 100)}</span></div>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
            <button onClick={confirm} disabled={!(tons > 0)} className="btn-primary w-full disabled:opacity-50">{t("নিশ্চিত করুন", "Confirm booking")}</button>
          </div>
        </Modal>
      )}
    </>
  );
}
