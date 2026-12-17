import { Link } from "react-router-dom";
import { CloudRain, Sun, AlertTriangle, ArrowRight, Store, Landmark, ScanLine, Truck } from "lucide-react";
import { dashboardStats, weather, buyerRequests, orders, credit, trackSteps } from "../data";
import { useLang } from "../i18n";
import { PhotoBg } from "../components/Photo";
import { farmer } from "../data";
import { liveUser, useApi } from "../api";
import { cropLabel } from "../crops";
import { WeatherAlert, WeatherCard } from "../components/LiveWeather";

const ORDER_STATUS = {
  placed: ["অর্ডার হয়েছে", "Placed"], paid_escrow: ["পাঠানোর অপেক্ষায়", "Ready to ship"], in_transit: ["পথে আছে", "In transit"], delivered: ["পৌঁছেছে", "Delivered"],
};

export default function Dashboard() {
  const { t, n, tk } = useLang();
  const user = liveUser("farmer");
  const { data: live } = useApi(user ? "/dashboard" : null);
  const wx = useApi(user ? "/weather" : null);
  const reqs = useApi(user ? "/requests" : null).data?.requests.slice(0, 3);
  // Signed in to the backend: the cards, orders and credit score are the farmer's own data.
  const stats = live ? [
    { label: ["আয় (গত ৬ মাস)", "Income (last 6 months)"], value: { tk: live.sales.income }, delta: [`${live.sales.orders}টি সম্পন্ন অর্ডার`, `${live.sales.orders} completed orders`] },
    { label: ["সরাসরি বিক্রি", "Direct sales"], value: { num: live.sales.kg, unit: ["কেজি", "kg"] }, delta: ["গত ৬ মাসে", "in the last 6 months"] },
    { label: ["ক্রেডিট স্কোর", "Credit score"], value: { num: live.credit.score }, delta: live.credit.band },
    { label: ["সক্রিয় তালিকা", "Active listings"], value: { num: live.listings }, delta: [`${live.open_count}টি চলমান অর্ডার`, `${live.open_count} open orders`] },
  ] : dashboardStats;
  const val = (v) => (v.tk !== undefined ? tk(v.tk) : `${n(v.num)}${v.unit ? (v.unit[0] === "%" ? "%" : " " + t(v.unit)) : ""}`);
  return (
    <>
      <div className="hero-sky relative mb-6 overflow-hidden rounded-3xl text-white shadow-lg">
        <PhotoBg name="paddy" sceneClass="h-40 md:h-48" />
        <div className="relative flex flex-wrap items-start justify-between gap-4 p-6 pb-36 md:p-8 md:pb-40">
          <div>
            <div className="text-sm text-leaf-100">{t("শুভ বিকাল", "Good afternoon")}, {user ? user.name : t(farmer.name)} 👋</div>
            <h1 className="text-3xl font-bold drop-shadow md:text-4xl">{t("আমার খামার", "My farm")}</h1>
            <div className="mt-1 text-sm text-leaf-100">{user ? user.district : <>{t(farmer.village)} · {n(farmer.land)} {t("একর", "acres")} · {t("ধান, টমেটো, বেগুন", "Rice, tomato, brinjal")}</>}</div>
          </div>
          <Link to="/app/market" className="btn bg-paddy-400 text-leaf-900 hover:bg-paddy-600"><Store size={18} /> {t("নতুন ফসল তালিকা", "New crop listing")}</Link>
        </div>
      </div>

      {user && <p className="mb-3 rounded-xl bg-slate-100 p-3 text-xs text-slate-600">{t("সংখ্যা, অর্ডার, ক্রেতার অনুরোধ ও ক্রেডিট স্কোর আপনার আসল তথ্য। আবহাওয়া Open-Meteo থেকে।", "The figures, orders, buyer requests and credit score are your real data. Weather is from Open-Meteo.")}</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label[1]} className="card p-5">
            <div className="text-sm text-slate-500">{t(s.label)}</div>
            <div className="mt-1 text-2xl font-bold text-leaf-900">{val(s.value)}</div>
            <div className="mt-1 text-xs font-semibold text-leaf-600">{t(s.delta)}</div>
          </div>
        ))}
      </div>

      {user && <WeatherAlert w={wx.data} />}
      {!user && <div className="mt-6 flex items-start gap-3 rounded-2xl border border-paddy-400 bg-paddy-100 p-4">
        <AlertTriangle className="mt-0.5 shrink-0 text-paddy-600" />
        <div><b>{t("AI আবহাওয়া সতর্কতা", "AI weather alert")}</b><p className="text-sm text-soil-700">{t(weather.alert)}</p></div>
      </div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">{t("কাছের ক্রেতাদের চাহিদা", "Buyer requests near you")}</h2><Link to="/app/market" className="text-sm font-semibold text-leaf-700">{t("সব দেখুন", "See all")}</Link></div>
          <div className="divide-y">
            {user && reqs?.length === 0 && <p className="py-3 text-sm text-slate-500">{t("এখন কোনো খোলা অনুরোধ নেই।", "No open buyer requests right now.")}</p>}
            {user && reqs?.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div><div className="font-semibold">{t(cropLabel(r.crop_en))} · {n(r.qty)} {t("কেজি", "kg")}</div><div className="text-sm text-slate-500">{r.buyer_name}</div></div>
                <div className="text-right"><div className="font-bold text-leaf-700">{tk(r.offer_price)}/{t("কেজি", "kg")}</div>{r.needed_by && <div className="text-xs text-slate-500">{t("ডেলিভারি", "Needed by")} {r.needed_by}</div>}</div>
                <Link to="/app/market" className="btn-ghost py-1.5 text-sm">{r.my_offer?.status === "pending" ? t("অফার পাঠানো হয়েছে ✓", "Offer sent ✓") : t("অফার দিন", "Make offer")}</Link>
              </div>
            ))}
            {!user && buyerRequests.map((r) => (
              <div key={r.buyer[1]} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div><div className="font-semibold">{t(r.need)}</div><div className="text-sm text-slate-500">{t(r.buyer)} · {t(r.type)}</div></div>
                <div className="text-right"><div className="font-bold text-leaf-700">{tk(r.price)}/{t("কেজি", "kg")}</div><div className="text-xs text-slate-500">{t("ডেলিভারি", "Delivery")} {t(r.by)}</div></div>
                <button className="btn-ghost py-1.5 text-sm">{t("অফার দিন", "Make offer")}</button>
              </div>
            ))}
          </div>
        </div>

        {user && <WeatherCard w={wx.data} error={wx.error} />}
        {!user && <div className="card p-5">
          <h2 className="mb-3 font-bold">{t("৭ দিনের আবহাওয়া", "7-day weather")}</h2>
          <div className="mb-3 flex items-center gap-3"><Sun className="text-paddy-400" size={36} /><div><div className="text-3xl font-bold">{n(weather.today.temp)}°</div><div className="text-sm text-slate-500">{t(weather.today.cond)} · {t("বৃষ্টি", "rain")} {n(weather.today.rain)}%</div></div></div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {weather.days.map((d) => (
              <div key={d.d[1]} className={`rounded-lg p-1.5 ${d.r > 60 ? "bg-blue-50 text-blue-700" : "bg-slate-50"}`}>
                <div>{t(d.d)}</div>{d.r > 40 ? <CloudRain size={16} className="mx-auto my-1" /> : <Sun size={16} className="mx-auto my-1 text-paddy-400" />}<div className="font-semibold">{n(d.t)}°</div><div>{n(d.r)}%</div>
              </div>
            ))}
          </div>
        </div>}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="card p-5">
          <div className="flex items-center gap-2 font-bold"><Truck size={18} className="text-leaf-600" /> {t("চলমান অর্ডার", "Active orders")}</div>
          {live && live.open_orders.length === 0 && <p className="mt-3 text-sm text-slate-500">{t("এখন কোনো চলমান অর্ডার নেই।", "No open orders right now.")}</p>}
          {live && live.open_orders.map((o) => (
            <Link to={`/app/track/${o.id}`} key={o.id} className="mt-3 block rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
              <div className="flex justify-between gap-2 text-sm"><b>KB-{o.id}</b><span className="chip bg-blue-50 text-blue-700">{t(ORDER_STATUS[o.status])}</span></div>
              <div className="mt-1 text-sm">{t(o.crop_bn, o.crop_en)} → {o.buyer_name}</div><div className="text-sm font-semibold">{tk(o.amount)}</div>
            </Link>
          ))}
          {!live && orders.map((o) => (
            <Link to={`/app/track/${o.id}`} key={o.id} className="mt-3 block rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
              <div className="flex justify-between gap-2 text-sm"><b>{o.id}</b><span className={`chip ${o.status >= 4 ? "bg-leaf-100 text-leaf-700" : "bg-blue-50 text-blue-700"}`}>{t(trackSteps[o.status].t)}</span></div>
              <div className="mt-1 text-sm">{t(o.crop)} → {t(o.buyer)}</div><div className="text-sm font-semibold">{tk(o.amount)}</div>
            </Link>
          ))}
        </div>
        <Link to="/app/credit" className="card p-5 hover:shadow-md">
          <div className="flex items-center gap-2 font-bold"><Landmark size={18} className="text-leaf-600" /> {t("কৃষি ক্রেডিট স্কোর", "Krishi credit score")}</div>
          <div className="mt-4 text-5xl font-bold text-leaf-700">{n(live ? live.credit.score : credit.score)}</div>
          <div className="text-sm text-slate-500">{t(live ? live.credit.band : credit.band)} · {(live ? live.credit.maxLoan : credit.maxLoan) ? t(`আপনি সর্বোচ্চ ${tk(live ? live.credit.maxLoan : credit.maxLoan)} ঋণের যোগ্য`, `Eligible for up to ${tk(live ? live.credit.maxLoan : credit.maxLoan)}`) : t("এখনও ঋণের যোগ্য নন", "Not eligible for a loan yet")}</div>
          <span className="mt-4 inline-flex items-center gap-1 font-semibold text-leaf-700">{t("ঋণ অফার দেখুন", "See loan offers")} <ArrowRight size={16} /></span>
        </Link>
        <Link to="/app/doctor" className="card bg-leaf-700 p-5 text-white hover:shadow-md">
          <div className="flex items-center gap-2 font-bold"><ScanLine size={18} /> {t("ফসল ডাক্তার ও AI সহকারী", "Crop doctor & AI assistant")}</div>
          <p className="mt-3 text-leaf-100">{t("গাছে দাগ বা পোকা দেখছেন? ছবি পাঠান বা প্রশ্ন করুন, ১০ সেকেন্ডে রোগ ও বাংলায় চিকিৎসা জানুন।", "Spots or pests? Send a photo or ask a question, and get the disease and treatment in Bangla in 10 seconds.")}</p>
          <span className="btn mt-4 bg-paddy-400 text-leaf-900">{t("ছবি স্ক্যান করুন", "Scan a photo")}</span>
        </Link>
      </div>
    </>
  );
}
