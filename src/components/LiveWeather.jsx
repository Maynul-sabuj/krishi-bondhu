// Real forecast for the farmer's district (Open-Meteo). Shows an alert and a 7-day strip.
import { AlertTriangle, Cloud, CloudRain, Sun } from "lucide-react";
import { useLang } from "../i18n";
import { weatherKind } from "../weatherCodes";

const ICON = { sun: <Sun size={16} className="mx-auto my-1 text-paddy-400" />, cloud: <Cloud size={16} className="mx-auto my-1 text-slate-400" />, rain: <CloudRain size={16} className="mx-auto my-1" /> };
const dayName = (date, lang) => new Date(`${date}T00:00:00`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "short" });

export function WeatherAlert({ w }) {
  const { t, n, lang } = useLang();
  if (!w?.alert) return null;
  const day = new Date(`${w.alert.date}T00:00:00`).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "long" });
  return (
    <div className="mt-6 flex items-start gap-3 rounded-2xl border border-paddy-400 bg-paddy-100 p-4">
      <AlertTriangle className="mt-0.5 shrink-0 text-paddy-600" />
      <div><b>{t("আবহাওয়া সতর্কতা", "Weather alert")}</b>
        <p className="text-sm text-soil-700">{t(`${day} ভারী বৃষ্টির সম্ভাবনা (${n(w.alert.prob)}%, ${n(w.alert.mm)} মিমি)। পাকা ফসল আগে তুলুন এবং জমির নালা পরিষ্কার রাখুন।`, `Heavy rain likely on ${day} (${w.alert.prob}%, ${w.alert.mm} mm). Harvest ripe crops early and keep field drains clear.`)}</p></div>
    </div>
  );
}

export function WeatherCard({ w, error }) {
  const { t, n, lang } = useLang();
  if (error) return <div className="card p-5"><h2 className="mb-3 font-bold">{t("৭ দিনের আবহাওয়া", "7-day weather")}</h2><p className="text-sm text-slate-500">{t("আবহাওয়ার তথ্য এখন পাওয়া যাচ্ছে না।", "Weather is not available right now.")}</p></div>;
  if (!w) return null;
  const [cond, kind] = weatherKind(w.current.code);
  return (
    <div className="card p-5">
      <h2 className="mb-3 font-bold">{t("৭ দিনের আবহাওয়া", "7-day weather")} · {w.district}</h2>
      <div className="mb-3 flex items-center gap-3">
        {kind === "rain" ? <CloudRain className="text-blue-500" size={36} /> : kind === "cloud" ? <Cloud className="text-slate-400" size={36} /> : <Sun className="text-paddy-400" size={36} />}
        <div><div className="text-3xl font-bold">{n(w.current.temp)}°</div><div className="text-sm text-slate-500">{t(cond)} · {t("বৃষ্টির সম্ভাবনা", "Rain chance")} {n(w.days[0].rain)}%</div></div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {w.days.map((d) => (
          <div key={d.date} className={`rounded-lg p-1.5 ${d.rain >= 60 ? "bg-blue-50 text-blue-700" : "bg-slate-50"}`}>
            <div>{dayName(d.date, lang)}</div>{ICON[weatherKind(d.code)[1]]}<div className="font-semibold">{n(d.tmax)}°</div><div>{n(d.rain)}%</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-slate-400">{t("তথ্য: Open-Meteo", "Data: Open-Meteo")}</p>
    </div>
  );
}
