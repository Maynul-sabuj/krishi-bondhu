import { useParams, Link } from "react-router-dom";
import { CheckCircle2, Circle, Truck, Phone, Thermometer, MapPin } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { orders, trackSteps } from "../data";
import { useLang } from "../i18n";
import { liveUser } from "../api";
import LiveTrack from "../components/LiveTrack";

export default function Track({ basePath = "/app/market" }) {
  const { id } = useParams();
  const role = basePath === "/buyer" ? "buyer" : "farmer";
  // Real order ids are numbers; the sample orders use ids like "KB-2041".
  return liveUser(role) && /^\d+$/.test(id) ? <LiveTrack id={id} basePath={basePath} /> : <SampleTrack id={id} basePath={basePath} />;
}

function SampleTrack({ id, basePath }) {
  const { t, n, tk } = useLang();
  const o = orders.find((x) => x.id === id) ?? orders[0];
  return (
    <>
      <PageTitle title={[`অর্ডার ${o.id}`, `Order ${o.id}`]} sub={["লোকাল ডেলিভারি ট্র্যাকিং", "Local delivery tracking"]}><Link to={basePath} className="btn-ghost">← {t("ফিরে যান", "Back")}</Link></PageTitle>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          <div className="relative h-56 overflow-hidden rounded-xl bg-gradient-to-br from-leaf-100 to-blue-50">
            <svg viewBox="0 0 400 200" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
              <path d="M40 160 C 120 150, 140 60, 220 80 S 330 40, 360 40" stroke="#2f7634" strokeWidth="4" fill="none" strokeDasharray="8 6" />
              <circle cx="40" cy="160" r="8" fill="#2f7634" /><circle cx="360" cy="40" r="8" fill="#b9861a" />
            </svg>
            <div className="absolute left-[50%] top-[36%] -translate-x-1/2 rounded-full bg-white p-2 shadow"><Truck className="text-leaf-700" /></div>
            <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-lg bg-white/90 px-2 py-1 text-xs"><MapPin size={12} /> {t("মহেশপুর হাব", "Maheshpur hub")}</div>
            <div className="absolute right-3 top-3 flex items-center gap-1 rounded-lg bg-white/90 px-2 py-1 text-xs"><MapPin size={12} /> {t(o.buyer)}</div>
          </div>
          <ol className="mt-6 space-y-4">
            {trackSteps.map((s, i) => (
              <li key={s.t[1]} className="flex gap-3">
                {i <= o.status ? <CheckCircle2 className="shrink-0 text-leaf-600" /> : <Circle className="shrink-0 text-slate-300" />}
                <div><div className={`font-semibold ${i > o.status ? "text-slate-400" : ""}`}>{t(s.t)}</div><div className="text-xs text-slate-500">{t(s.time)}</div></div>
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-4">
          <div className="card p-5"><div className="text-sm text-slate-500">{t("পণ্য", "Product")}</div><b>{t(o.crop)}</b><div className="mt-2 text-sm text-slate-500">{t("মোট", "Total")}</div><b className="text-xl text-leaf-700">{tk(o.amount)}</b><div className="mt-2 text-xs text-slate-500">{t("পেমেন্ট এসক্রোতে রাখা আছে, ডেলিভারির পর bKash-এ কৃষকের কাছে যাবে।", "Payment is held in escrow and goes to the farmer's bKash after delivery.")}</div></div>
          <div className="card p-5"><div className="font-semibold">{t("ড্রাইভার: জসিম (কোল্ড ভ্যান)", "Driver: Jashim (cold van)")}</div><div className="mt-1 flex items-center gap-1 text-sm text-slate-500"><Thermometer size={14} /> {n(8)}°C · {t("তাজা অবস্থায়", "kept fresh")}</div><button className="btn-ghost mt-3 w-full"><Phone size={16} /> {t("কল করুন", "Call")}</button></div>
        </div>
      </div>
    </>
  );
}
