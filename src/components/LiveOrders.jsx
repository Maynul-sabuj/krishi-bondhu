import { useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { api, useApi, unitLabel } from "../api";
import { useLang } from "../i18n";
import RateStars from "./RateStars";
import PayModal from "./PayModal";
import { findRating } from "../ratings";

const STATUS = {
  placed: ["অর্ডার হয়েছে", "Placed"],
  paid_escrow: ["টাকা এসক্রোতে", "Paid into escrow"],
  in_transit: ["পথে আছে", "In transit"],
  delivered: ["পৌঁছেছে", "Delivered"],
  released: ["সম্পন্ন", "Completed"],
  cancelled: ["বাতিল", "Cancelled"],
};
// status -> the next step each side can take
const NEXT = {
  buyer: { placed: ["pay", ["বিকাশে পেমেন্ট করুন", "Pay with bKash"]], delivered: ["confirm", ["পেয়েছি", "Confirm received"]] },
  farmer: { paid_escrow: ["ship", ["পাঠিয়ে দিন", "Mark shipped"]], in_transit: ["deliver", ["পৌঁছে দিয়েছি", "Mark delivered"]] },
};

export default function LiveOrders({ role, onChange }) {
  const { t, n, tk } = useLang();
  const { data, error, reload } = useApi("/orders");
  const rated = useApi("/ratings/mine");
  const [failed, setFailed] = useState(null);
  const [paying, setPaying] = useState(null);
  const [paid, setPaid] = useState(false);
  const act = async (id, action) => {
    setFailed(null);
    try { await api(`/orders/${id}/${action}`, { method: "POST" }); } catch (e) { setFailed(e.message); }
    reload();
    if (["confirm", "cancel"].includes(action)) onChange?.(); // money moves back or out
  };
  const closePay = () => { setPaying(null); reload(); if (paid) { setPaid(false); onChange?.(); } };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">{t("বিকাশ পেমেন্ট এখনও ডেমো, আসল টাকা কাটা হয় না।", "bKash payment is still a demo. No real money moves.")}</p>
        <button onClick={reload} className="btn-ghost py-1 text-sm"><RefreshCw size={14} /> {t("রিফ্রেশ", "Refresh")}</button>
      </div>
      {(failed || error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || error}</p>}
      {data?.orders.length === 0 && <p className="card p-5 text-slate-500">{t("এখনও কোনো অর্ডার নেই।", "No orders yet.")}</p>}
      {data?.orders.map((o) => {
        const next = NEXT[role][o.status];
        return (
          <div key={o.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <b>KB-{o.id}</b> · {t(o.crop_bn, o.crop_en)} {n(o.qty)} {t(unitLabel(o.unit))}
              <div className="text-sm text-slate-500">{role === "farmer" ? o.buyer_name : o.farmer_name}</div>
            </div>
            <div className="font-bold">{tk(o.amount)}</div>
            <span className="chip bg-blue-50 text-blue-700">{t(STATUS[o.status])}</span>
            <div className="flex flex-wrap gap-2">
              <Link to={`${role === "buyer" ? "/buyer" : "/app"}/track/${o.id}`} className="btn-ghost py-1.5 text-sm">{t("ট্র্যাক", "Track")}</Link>
              {next && <button onClick={() => (next[0] === "pay" ? setPaying(o) : act(o.id, next[0]))} className="btn-primary py-1.5 text-sm">{t(next[1])}</button>}
              {role === "buyer" && o.status === "released" && <RateStars kind="order" refId={o.id} stars={findRating(rated.data, "order", o.id)} onDone={rated.reload} />}
              {["placed", "paid_escrow"].includes(o.status) && <button onClick={() => act(o.id, "cancel")} className="btn-ghost py-1.5 text-sm">{t("বাতিল", "Cancel")}</button>}
            </div>
          </div>
        );
      })}
      {paying && <PayModal order={paying} onClose={closePay} onPaid={() => setPaid(true)} />}
    </div>
  );
}
