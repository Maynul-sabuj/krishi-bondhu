import { useState } from "react";
import { MapPin, Snowflake, Warehouse as WIcon, CheckCircle2, ShieldCheck } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { Modal, Field, inputCls } from "../components/ui";
import { warehouses } from "../data2";
import { useLang } from "../i18n";
import { liveUser } from "../api";
import LiveWarehouse from "../components/LiveWarehouse";

export default function Warehouse() {
  return liveUser("farmer") ? <LiveWarehouse /> : <SampleWarehouse />;
}

function SampleWarehouse() {
  const { t, n, tk } = useLang();
  const [type, setType] = useState("all");
  const [book, setBook] = useState(null);
  const [tons, setTons] = useState(5);
  const [months, setMonths] = useState(2);
  const [done, setDone] = useState(false);
  const list = warehouses.filter((w) => type === "all" || w.type === type);
  const close = () => { setBook(null); setDone(false); setTons(5); setMonths(2); };
  return (
    <>
      <PageTitle title={["গুদাম ভাড়া", "Warehouse rent"]} sub={["ফসল সংরক্ষণ করুন, দাম বাড়লে বিক্রি করুন", "Store your crop and sell when prices rise"]} />
      <div className="mb-5 inline-flex rounded-xl bg-white p-1 shadow-sm">
        {[["all", ["সব", "All"]], ["dry", ["শুকনো গুদাম", "Dry storage"]], ["cold", ["কোল্ড স্টোরেজ", "Cold storage"]]].map(([k, l]) => (
          <button key={k} onClick={() => setType(k)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${type === k ? "bg-leaf-600 text-white" : "text-slate-600"}`}>{t(l)}</button>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {list.map((w) => {
          const pct = Math.round(((w.cap - w.free) / w.cap) * 100);
          return (
            <div key={w.id} className="card overflow-hidden">
              <div className={`flex items-center justify-between p-5 ${w.type === "cold" ? "bg-gradient-to-r from-sky-50 to-blue-50" : "bg-gradient-to-r from-paddy-100 to-leaf-50"}`}>
                <div className="flex items-center gap-3">
                  <span className={`grid h-12 w-12 place-items-center rounded-xl ${w.type === "cold" ? "bg-sky-100 text-sky-700" : "bg-paddy-100 text-soil-700"}`}>{w.type === "cold" ? <Snowflake /> : <WIcon />}</span>
                  <div><b className="text-lg">{t(w.name)}</b><div className="flex items-center gap-1 text-sm text-slate-500"><MapPin size={13} /> {t(w.place)} · {n(w.dist)} {t("কিমি দূরে", "km away")}</div></div>
                </div>
                <span className="chip bg-white text-slate-600">{w.type === "cold" ? t("কোল্ড", "Cold") : t("শুকনো", "Dry")}</span>
              </div>
              <div className="p-5">
                <div className="flex justify-between text-sm"><span>{t("খালি জায়গা", "Space free")}</span><b>{n(w.free)} / {n(w.cap)} {t("টন", "t")}</b></div>
                <div className="mt-1 h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${pct > 90 ? "bg-red-400" : "bg-leaf-500"}`} style={{ width: `${pct}%` }} /></div>
                <div className="mt-3 flex flex-wrap gap-1.5">{w.feats.map((f) => <span key={f[1]} className="chip bg-slate-100 text-slate-600"><ShieldCheck size={12} /> {t(f)}</span>)}</div>
                <div className="mt-4 flex items-center justify-between">
                  <div><span className="text-xl font-bold text-leaf-700">{tk(w.perTonMonth)}</span><span className="text-sm text-slate-500"> /{t("টন/মাস", "ton/month")}</span><div className="text-xs text-slate-400">{t("মালিক", "Owner")}: {t(w.owner)}</div></div>
                  <button disabled={!w.free} onClick={() => setBook(w)} className={w.free ? "btn-primary py-1.5" : "btn bg-slate-100 py-1.5 text-slate-400"}>{w.free ? t("বুক করুন", "Book space") : t("পূর্ণ", "Full")}</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {book && (
        <Modal onClose={close}>
          {done ? (
            <div className="text-center"><CheckCircle2 className="mx-auto text-leaf-600" size={48} /><h3 className="mt-2 text-xl font-bold">{t("জায়গা সংরক্ষিত", "Space reserved")}</h3><p className="text-sm text-slate-500">{t("গুদামের রসিদ পাবেন, যা ঋণের জামানত হিসেবেও ব্যবহার করা যাবে।", "You'll get a warehouse receipt, which can also back a loan.")}</p><button className="btn-primary mt-4 w-full" onClick={close}>{t("ঠিক আছে", "OK")}</button></div>
          ) : (
            <div className="space-y-4">
              <h3 className="text-xl font-bold">{t(book.name)}</h3>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("কত টন", "Tons")}><input type="number" min={1} max={book.free} value={tons} onChange={(e) => setTons(Math.min(book.free, Math.max(1, Number(e.target.value))))} className={inputCls} /></Field>
                <Field label={t("কত মাস", "Months")}><input type="number" min={1} value={months} onChange={(e) => setMonths(Math.max(1, Number(e.target.value)))} className={inputCls} /></Field>
              </div>
              <div className="flex justify-between rounded-xl bg-leaf-50 p-3 font-semibold"><span>{t("মোট ভাড়া", "Total rent")}</span><span className="text-leaf-700">{tk(book.perTonMonth * tons * months)}</span></div>
              <p className="text-xs text-slate-500">{t("AI পূর্বাভাস: আলুর দাম ২ মাসে ১৮–২৪% বাড়তে পারে।", "AI forecast: potato prices may rise 18–24% in 2 months.")}</p>
              <button className="btn-primary w-full" onClick={() => setDone(true)}>{t("নিশ্চিত করুন", "Confirm booking")}</button>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
