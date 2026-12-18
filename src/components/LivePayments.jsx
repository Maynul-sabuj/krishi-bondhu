// Money history: what you paid, received or got back, with the bKash transaction id.
import { useApi } from "../api";
import { useLang } from "../i18n";

const KIND = {
  charge: [["পেমেন্ট", "Paid"], "text-slate-700", "−"],
  payout: [["পেয়েছেন", "Received"], "text-leaf-700", "+"],
  refund: [["ফেরত", "Refunded"], "text-blue-700", "+"],
};

export default function LivePayments() {
  const lang = useLang();
  const { t, tk } = lang;
  const { data, error } = useApi("/payments");
  const when = (s) => new Date(s.replace(" ", "T") + "Z").toLocaleDateString(lang.lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
  if (error) return <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>;
  if (!data) return null;
  const { totals, payments } = data;
  const tiles = [["paid", ["মোট পেমেন্ট", "Total paid"]], ["received", ["মোট পেয়েছেন", "Total received"]], ["refunded", ["মোট ফেরত", "Total refunded"]]].filter(([k]) => totals[k] > 0);
  return (
    <div className="card p-5">
      <p className="mb-3 text-xs text-slate-500">{t("ডেমো পেমেন্ট: আসল টাকার লেনদেন নয়।", "Demo payments: no real money moves.")}</p>
      {tiles.length > 0 && <div className="mb-3 flex flex-wrap gap-4">{tiles.map(([k, l]) => <div key={k}><div className="text-xs text-slate-500">{t(l)}</div><div className="text-xl font-bold text-leaf-700">{tk(totals[k])}</div></div>)}</div>}
      {payments.length === 0 && <p className="text-sm text-slate-500">{t("এখনও কোনো লেনদেন নেই।", "No payments yet.")}</p>}
      <ul className="divide-y">
        {payments.slice(0, 10).map((p) => {
          const [label, color, sign] = KIND[p.kind];
          return (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <div><b>{t(label)}</b> · KB-{p.order_id} · {t(p.crop_bn, p.crop_en)}<div className="text-xs text-slate-400">{p.trx_id} · {when(p.completed_at)}</div></div>
              <b className={color}>{sign}{tk(p.amount)}</b>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
