// Real totals from the backend. Renders nothing when no backend answers (e.g. GitHub Pages).
import { useStats } from "../api";
import { useLang } from "../i18n";

export default function LiveStats({ dark = false }) {
  const { t, n, tk } = useLang();
  const s = useStats();
  if (!s) return null;
  const items = [
    [n(s.users.farmers), ["কৃষক", "Farmers"]],
    [n(s.users.buyers), ["ক্রেতা", "Buyers"]],
    [tk(s.sales.value), ["সম্পন্ন বিক্রি", "Completed sales"]],
    [n(s.loans.approved), ["অনুমোদিত ঋণ", "Loans approved"]],
    [n(s.jobs), ["সম্পন্ন কাজ", "Jobs completed"]],
    [n(s.answers), ["বিশেষজ্ঞের উত্তর", "Expert answers"]],
  ];
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {items.map(([v, l]) => (
          <div key={l[1]} className={`rounded-xl p-4 text-center ${dark ? "bg-white/10" : "card"}`}>
            <div className={`text-2xl font-bold ${dark ? "text-paddy-400" : "text-leaf-700"}`}>{v}</div>
            <div className={`text-xs ${dark ? "text-leaf-100" : "text-slate-500"}`}>{t(l)}</div>
          </div>
        ))}
      </div>
      <p className={`mt-2 text-xs ${dark ? "text-leaf-100" : "text-slate-400"}`}>{t("এই সার্ভারের ডাটাবেস থেকে সরাসরি। ডেমো অ্যাকাউন্ট ও সিমুলেটেড পেমেন্ট সহ।", "Live from this server's database. Includes demo accounts and simulated payments.")}</p>
    </div>
  );
}
