// Order tracking backed by the API: the real status and the time each step happened.
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, XCircle } from "lucide-react";
import { PageTitle } from "./Layout";
import { useApi, unitLabel } from "../api";
import { useLang } from "../i18n";

const STEPS = [
  ["placed", ["অর্ডার দেওয়া হয়েছে", "Order placed"]],
  ["paid_escrow", ["টাকা এসক্রোতে জমা", "Payment held in escrow"]],
  ["in_transit", ["কৃষক পাঠিয়েছেন", "Shipped by the farmer"]],
  ["delivered", ["পৌঁছেছে", "Delivered"]],
  ["released", ["ক্রেতা নিশ্চিত করেছেন, টাকা কৃষকের কাছে", "Buyer confirmed, payment released to the farmer"]],
];

export default function LiveTrack({ id, basePath }) {
  const lang = useLang();
  const { t, n, tk } = lang;
  const { data, error } = useApi(`/orders/${id}`);
  const when = (s) => new Date(s.replace(" ", "T") + "Z").toLocaleString(lang.lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const back = <Link to={basePath} className="btn-ghost">← {t("ফিরে যান", "Back")}</Link>;

  if (error) return <><PageTitle title={["অর্ডার", "Order"]}>{back}</PageTitle><p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p></>;
  if (!data) return null;
  const { order: o, events, payments } = data;
  const at = { placed: o.created_at, ...Object.fromEntries(events.map((e) => [e.status, e.created_at])) }; // older orders have no step log
  const cancelled = o.status === "cancelled";
  const reached = STEPS.findIndex(([k]) => k === o.status);

  return (
    <>
      <PageTitle title={[`অর্ডার KB-${o.id}`, `Order KB-${o.id}`]} sub={["অর্ডারের অবস্থা", "Order status"]}>{back}</PageTitle>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          {cancelled && <p className="mb-4 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-600"><XCircle size={18} /> {t("অর্ডার বাতিল হয়েছে", "This order was cancelled")}{at.cancelled && ` · ${when(at.cancelled)}`}</p>}
          <ol className="space-y-4">
            {STEPS.map(([k, label], i) => {
              const done = !cancelled ? i <= reached : Boolean(at[k]);
              return (
                <li key={k} className="flex gap-3">
                  {done ? <CheckCircle2 className="shrink-0 text-leaf-600" /> : <Circle className="shrink-0 text-slate-300" />}
                  <div><div className={`font-semibold ${done ? "" : "text-slate-400"}`}>{t(label)}</div>{at[k] && <div className="text-xs text-slate-500">{when(at[k])}</div>}</div>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="card self-start p-5">
          <div className="text-sm text-slate-500">{t("পণ্য", "Product")}</div>
          <b>{t(o.crop_bn, o.crop_en)} · {n(o.qty)} {t(unitLabel(o.unit))}</b>
          <div className="mt-2 text-sm text-slate-500">{t("মোট", "Total")}</div>
          <b className="text-xl text-leaf-700">{tk(o.amount)}</b>
          <div className="mt-2 text-sm text-slate-500">{t("কৃষক", "Farmer")}: {o.farmer_name}</div>
          <div className="text-sm text-slate-500">{t("ক্রেতা", "Buyer")}: {o.buyer_name}</div>
          {payments.length > 0 && <div className="mt-3 border-t pt-3 text-xs text-slate-500">{payments.map((p) => <div key={p.id}>{{ charge: t("পেমেন্ট", "Paid"), payout: t("কৃষককে দেওয়া হয়েছে", "Paid out"), refund: t("ফেরত", "Refunded") }[p.kind]} · {p.trx_id}</div>)}</div>}
          <div className="mt-3 text-xs text-slate-500">{t("পেমেন্ট এখনও সিমুলেটেড। ডেলিভারি নিশ্চিত হলে টাকা কৃষকের কাছে যায়।", "Payments are still simulated. Money goes to the farmer once delivery is confirmed.")}</div>
        </div>
      </div>
    </>
  );
}
