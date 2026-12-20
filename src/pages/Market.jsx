import { useState } from "react";
import { api, liveUser, mediaUrl, useApi, unitLabel } from "../api";
import PhotoPicker from "../components/PhotoPicker";
import LiveOrders from "../components/LiveOrders";
import LiveRequests from "../components/LiveRequests";
import { AvgRating } from "../components/RateStars";
import { Link } from "react-router-dom";
import { BadgeCheck, Sparkles, MapPin, Camera, CheckCircle2, Truck } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { listings, buyerRequests, priceCompare, orders, trackSteps } from "../data";
import { useLang } from "../i18n";
import { MarketArt } from "../components/Art";

const tabs = [["sell", ["ফসল বিক্রি করুন", "Sell crops"]], ["requests", ["ক্রেতার চাহিদা", "Buyer requests"]], ["browse", ["বাজারের তালিকা", "Market listings"]], ["orders", ["আমার অর্ডার", "My orders"]]];

export default function Market() {
  const [tab, setTab] = useState("sell");
  const { t } = useLang();
  return (
    <>
      <PageTitle title={["সরাসরি বাজার", "Direct market"]} sub={["ফড়িয়া ছাড়াই দোকান, সুপারশপ ও রেস্টুরেন্টে বিক্রি করুন", "Sell to shops, supershops and restaurants with no middlemen"]}><MarketArt className="hidden h-24 w-auto sm:block" /></PageTitle>
      <div className="mb-6 flex flex-wrap gap-1 rounded-xl bg-white p-1 shadow-sm sm:inline-flex">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === k ? "bg-leaf-600 text-white" : "text-slate-600"}`}>{t(l)}</button>
        ))}
      </div>
      {tab === "sell" && <SellForm />}
      {tab === "requests" && (liveUser("farmer") ? <LiveRequests /> : <Requests />)}
      {tab === "browse" && <ListingGrid />}
      {tab === "orders" && (liveUser("farmer") ? <LiveOrders role="farmer" /> : <Orders />)}
    </>
  );
}

function SellForm() {
  const { t, n, tk } = useLang();
  const [id, setId] = useState(listings[0].id);
  const [done, setDone] = useState(false);
  const sel = listings.find((l) => l.id === Number(id));
  const live = liveUser("farmer");
  const { data: fair } = useApi(live ? `/listings/price-suggestion?crop=${encodeURIComponent(sel.crop[1])}` : null);
  const { data: fc } = useApi(live ? `/listings/price-forecast?crop=${encodeURIComponent(sel.crop[1])}` : null);
  const forecast = live && fc?.crop_en === sel.crop[1] ? fc : null;
  const suggestion = live ? (fair?.crop_en === sel.crop[1] ? [fair.low, fair.high] : null) : sel.ai;
  const [error, setError] = useState(null);
  const [photo, setPhoto] = useState(null);
  const publish = async (e) => {
    e.preventDefault();
    if (!live) return setDone(true);
    const form = new FormData(e.target);
    setError(null);
    try {
      await api("/listings", {
        method: "POST",
        body: {
          crop_bn: sel.crop[0], crop_en: sel.crop[1], unit: sel.unit[1],
          qty: Number(form.get("qty")), price: Number(form.get("price")), harvest_date: form.get("harvest_date") || null, ...(photo && { image: photo }),
        },
      });
      setDone(true);
    } catch (err) {
      setError(err.message);
    }
  };
  if (done)
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <CheckCircle2 className="mx-auto text-leaf-600" size={48} />
        <h2 className="mt-3 text-xl font-bold">{t("তালিকা প্রকাশিত হয়েছে!", "Listing published!")}</h2>
        <p className="mt-1 text-slate-500">{live ? t("ক্রেতারা এখন বাজারের তালিকায় এটি দেখতে পাবেন।", "Buyers can now see it in the market listings.") : t("আপনার এলাকার ২৩ জন ক্রেতাকে SMS ও অ্যাপ নোটিফিকেশন পাঠানো হয়েছে। অফার এলে জানাব।", "23 buyers in your area were notified by SMS and app. We'll tell you when offers arrive.")}</p>
        <button className="btn-primary mt-5" onClick={() => setDone(false)}>{t("আরেকটি তালিকা দিন", "Add another listing")}</button>
      </div>
    );
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <form className="card space-y-4 p-6 lg:col-span-3" onSubmit={publish}>
        <h2 className="font-bold">{t("নতুন ফসল তালিকা", "New listing")}</h2>
        <label className="block"><span className="text-sm font-semibold">{t("ফসল", "Crop")}</span>
          <select value={id} onChange={(e) => setId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 p-2.5">
            {listings.map((c) => <option key={c.id} value={c.id}>{t(c.crop)}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="block"><span className="text-sm font-semibold">{t("পরিমাণ", "Quantity")} ({t(sel.unit)})</span><input name="qty" type="number" min="1" step="any" required defaultValue="200" className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>
          <label className="block"><span className="text-sm font-semibold">{t("আপনার দাম (৳)", "Your price (৳)")}</span><input name="price" type="number" min="1" step="any" required defaultValue={sel.price} key={sel.id} className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>
        </div>
        <div className="flex items-start gap-3 rounded-xl bg-leaf-50 p-3 text-sm">
          <Sparkles className="shrink-0 text-leaf-600" size={18} />
          <div><b>{live ? t("ন্যায্য দাম", "Fair price") : t("AI ন্যায্য দাম", "AI fair price")}: {suggestion ? <>{tk(suggestion[0])}–{n(suggestion[1])}</> : t("এই ফসলের যথেষ্ট তথ্য নেই", "not enough data for this crop")}</b><div className="text-slate-600">{live ? t("গত ১৪ দিনের ডেমো বাজারদরের মধ্যমা থেকে হিসাব করা।", "Median of the last 14 days of demo market prices.") : t("আজকের পাইকারি দাম, আশেপাশের চাহিদা ও ৭ দিনের আবহাওয়া দেখে হিসাব করা।", "Based on today's wholesale price, nearby demand and the 7-day weather.")}</div></div>
        </div>
        {live && fc?.crop_en === sel.crop[1] && (
          <div className="rounded-xl border border-leaf-100 bg-white p-3 text-sm">
            <b>{t("আগামী ৭ দিনের দামের পূর্বাভাস", "Price outlook, next 7 days")}</b>
            {forecast?.enough ? (
              <>
                <div className="mt-1 text-lg font-bold text-leaf-700">{forecast.direction === "up" ? "↗ " : forecast.direction === "down" ? "↘ " : "→ "}{tk(forecast.low)}–{n(forecast.high)} <span className="text-sm font-normal text-slate-600">({forecast.change_pct > 0 ? "+" : ""}{n(forecast.change_pct)}%)</span></div>
                <div className="text-slate-600">{forecast.direction === "up" ? t("দাম বাড়ার প্রবণতা। চাইলে কয়েকদিন অপেক্ষা করতে পারেন।", "Prices are trending up. You could wait a few days.") : forecast.direction === "down" ? t("দাম কমার প্রবণতা। দ্রুত বিক্রি করা ভালো হতে পারে।", "Prices are trending down. Selling sooner may be better.") : t("দাম প্রায় স্থির।", "Prices look steady.")}</div>
                <div className="mt-1 text-[11px] text-slate-400">{t(`গত ${forecast.days_of_data} দিনের আসল লেনদেন থেকে অনুমান। এটি নিশ্চিত নয়।`, `Estimated from ${forecast.days_of_data} days of real platform prices. Not a guarantee.`)}{forecast.confidence === "low" ? t(" নির্ভরযোগ্যতা: কম।", " Confidence: low.") : ""}</div>
              </>
            ) : (
              <div className="mt-1 text-slate-600">{t(`পূর্বাভাসের জন্য অন্তত ${fc.needed_days} দিনের দামের তথ্য লাগে। এখন আছে ${fc.days_of_data} দিন।`, `A forecast needs at least ${fc.needed_days} days of prices. There are ${fc.days_of_data} so far.`)}</div>
            )}
          </div>
        )}
        <label className="block"><span className="text-sm font-semibold">{t("ফসল তোলার তারিখ", "Harvest date")}</span><input name="harvest_date" type="date" defaultValue={live ? "" : "2026-12-02"} className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>
        {live && <PhotoPicker value={photo} onChange={setPhoto} />}
        {!live && (
          <>
            <div className="grid place-items-center rounded-xl border-2 border-dashed border-slate-300 p-6 text-center text-slate-500">
              <Camera /><span className="mt-1 text-sm">{t("ফসলের ছবি দিন।", "Add a crop photo.")}</span>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" defaultChecked /> {t("কালেকশন পয়েন্টে শেয়ার্ড কোল্ড-ভ্যান ডেলিভারি চাই", "Use shared cold-van delivery from the collection hub")}</label>
          </>
        )}
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
        <button className="btn-primary w-full">{t("তালিকা প্রকাশ করুন", "Publish listing")}</button>
      </form>
      <div className="card p-6 lg:col-span-2">
        <h2 className="mb-3 font-bold">{t("আজকের দাম (৳)", "Today's prices (৳)")}</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th className="pb-2">{t("ফসল", "Crop")}</th><th>{t("ফড়িয়া", "Middleman")}</th><th>{t("এখানে", "Here")}</th><th>{t("শহরে খুচরা", "City retail")}</th></tr></thead>
          <tbody>
            {priceCompare.map((p) => (
              <tr key={p.crop[1]} className="border-t"><td className="py-2">{t(p.crop)}</td><td className="text-slate-500">{n(p.middleman)}</td><td className="font-bold text-leaf-700">{n(p.direct)}</td><td className="text-slate-500">{n(p.city)}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-slate-400">{t("নমুনা দাম। বিল্ড পর্বে DAM-এর লাইভ দাম।", "Sample values. Live DAM market prices in the build phase.")}</p>
      </div>
    </div>
  );
}

function Requests() {
  const { t, tk } = useLang();
  const [sent, setSent] = useState({});
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {buyerRequests.map((r, i) => (
        <div key={r.buyer[1]} className="card p-5">
          <span className="chip bg-blue-50 text-blue-700">{t(r.type)}</span>
          <div className="mt-3 text-lg font-bold">{t(r.need)}</div>
          <div className="text-sm text-slate-500">{t(r.buyer)}</div>
          <div className="mt-3 flex justify-between text-sm"><span>{t("প্রস্তাবিত দাম", "Offered price")}</span><b className="text-leaf-700">{tk(r.price)}/{t("কেজি", "kg")}</b></div>
          <div className="flex justify-between text-sm"><span>{t("ডেলিভারি", "Delivery")}</span><b>{t(r.by)}</b></div>
          <button disabled={sent[i]} onClick={() => setSent({ ...sent, [i]: true })} className={`mt-4 w-full ${sent[i] ? "btn bg-leaf-100 text-leaf-700" : "btn-primary"}`}>
            {sent[i] ? t("অফার পাঠানো হয়েছে ✓", "Offer sent ✓") : t("অফার দিন", "Make offer")}
          </button>
        </div>
      ))}
    </div>
  );
}

const ICONS = { Tomato: "🍅", Brinjal: "🍆", Potato: "🥔", "Green chilli": "🌶️", "Bottle gourd": "🥒", "Paddy (BRRI-28)": "🌾" };
const fromApi = (l) => ({
  id: l.id, crop: [l.crop_bn, l.crop_en], grade: l.grade, qty: l.available, unit: unitLabel(l.unit), price: l.price,
  farmer: [l.farmer_name, l.farmer_name], place: [l.district ?? "—", l.district ?? "—"],
  rating: l.farmer_rating_count ? [l.farmer_rating, l.farmer_rating_count] : null, harvest: l.harvest_date && [l.harvest_date, l.harvest_date], img: ICONS[l.crop_en] ?? "🌱", photo: l.has_image ? mediaUrl("listing", l.id) : null, verified: false,
});

export function ListingGrid({ onBuy, live = Boolean(liveUser("farmer")), version = 0 }) {
  const { t, n, tk } = useLang();
  const { data, error } = useApi(live ? `/listings?v=${version}` : null); // version forces a reload
  const items = live ? (data?.listings.map(fromApi) ?? []) : listings;
  if (error) return <p role="alert" className="card p-5 text-red-600">{error}</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((l) => (
        <div key={l.id} className="card overflow-hidden">
          {l.photo ? <img src={l.photo} alt={t(l.crop)} loading="lazy" className="h-36 w-full object-cover" /> : <div className="grid h-28 place-items-center bg-gradient-to-br from-leaf-100 via-leaf-50 to-paddy-100 text-6xl">{l.img}</div>}
          <div className="p-4">
            <div className="flex items-center justify-between"><b className="text-lg">{t(l.crop)}</b></div>
            <div className="mt-2 flex items-center gap-1 text-sm text-slate-600">{t(l.farmer)}{l.verified && <BadgeCheck size={16} className="text-leaf-600" />}{l.rating && <AvgRating value={l.rating[0]} count={l.rating[1]} />}</div>
            <div className="flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} /> {t(l.place)}{l.harvest && <> · {t(l.harvest)}</>}</div>
            <div className="mt-3 flex items-end justify-between">
              <div><span className="text-xl font-bold text-leaf-700">{tk(l.price)}</span><span className="text-sm text-slate-500">/{t(l.unit)}</span><div className="text-xs text-slate-400">{n(l.qty)} {t(l.unit)} {t("আছে", "available")}</div></div>
              {onBuy && <button onClick={() => onBuy(l)} className="btn-primary py-1.5 text-sm">{t("অর্ডার", "Order")}</button>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Orders() {
  const { t, tk } = useLang();
  return (
    <div className="space-y-3">
      {orders.map((o) => (
        <Link key={o.id} to={`/app/track/${o.id}`} className="card flex flex-wrap items-center justify-between gap-3 p-5 hover:shadow-md">
          <div><b>{o.id}</b> · {t(o.crop)}<div className="text-sm text-slate-500">{t(o.buyer)}</div></div>
          <div className="font-bold">{tk(o.amount)}</div>
          <span className="chip bg-blue-50 text-blue-700"><Truck size={14} /> {t(trackSteps[o.status].t)}</span>
        </Link>
      ))}
    </div>
  );
}
