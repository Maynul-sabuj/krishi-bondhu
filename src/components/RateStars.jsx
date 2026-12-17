// Five tappable stars for rating a finished order, hire or expert answer. Read-only once rated.
import { useState } from "react";
import { Star } from "lucide-react";
import { api } from "../api";
import { useLang } from "../i18n";

export default function RateStars({ kind, refId, stars, onDone }) {
  const { t, n } = useLang();
  const [error, setError] = useState(null);
  const rate = async (value) => {
    setError(null);
    try { await api("/ratings", { method: "POST", body: { kind, ref_id: refId, stars: value } }); } catch (e) { setError(e.message); }
    onDone();
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-slate-500">{stars ? t("আপনার রেটিং", "Your rating") : t("রেটিং দিন", "Rate")}</span>
      <span className="inline-flex">
        {[1, 2, 3, 4, 5].map((v) => (
          <button key={v} disabled={Boolean(stars)} onClick={() => rate(v)} aria-label={t(`${n(v)} তারা`, `${v} stars`)} className="p-0.5 disabled:cursor-default">
            <Star size={18} className={v <= (stars ?? 0) ? "fill-paddy-400 text-paddy-400" : "text-slate-300"} />
          </button>
        ))}
      </span>
      {error && <span role="alert" className="text-red-600">{error}</span>}
    </div>
  );
}

export function AvgRating({ value, count }) {
  const { n, t } = useLang();
  if (!count) return <span className="text-xs text-slate-400">{t("এখনও রেটিং নেই", "No ratings yet")}</span>;
  return <span className="inline-flex items-center gap-1 text-sm font-semibold text-paddy-600"><Star size={14} className="fill-paddy-400 text-paddy-400" />{n(value)} <span className="font-normal text-slate-400">({n(count)})</span></span>;
}
