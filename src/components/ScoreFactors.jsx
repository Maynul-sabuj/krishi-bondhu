import { useLang } from "../i18n";

export default function ScoreFactors({ factors }) {
  const { t, n } = useLang();
  return (
    <div className="mt-3 space-y-3">
      {factors.map((f) => (
        <div key={f.key}>
          <div className="flex justify-between text-sm"><span className="font-semibold">{t(f.label)} <span className="font-normal text-slate-400">({n(f.weight)}%)</span></span><span>{n(f.value)}/{n(100)}</span></div>
          <div className="mt-1 h-2.5 rounded-full bg-slate-100"><div className="h-2.5 rounded-full bg-leaf-500" style={{ width: `${f.value}%` }} /></div>
          <div className="mt-0.5 text-xs text-slate-500">{t(f.note)}</div>
        </div>
      ))}
    </div>
  );
}
