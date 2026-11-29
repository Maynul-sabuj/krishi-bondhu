import { useState } from "react";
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
      {tab === "requests" && <Requests />}
      {tab === "browse" && <ListingGrid />}
      {tab === "orders" && <Orders />}
    </>
  );
}

function SellForm() {
  const { t, n, tk } = useLang();
  const [id, setId] = useState(listings[0].id);
  const [done, setDone] = useState(false);
  const sel = listings.find((l) => l.id === Number(id));
  if (done)
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <CheckCircle2 className="mx-auto text-leaf-600" size={48} />
        <h2 className="mt-3 text-xl font-bold">{t("তালিকা প্রকাশিত হয়েছে!", "Listing published!")}</h2>
        <p className="mt-1 text-slate-500">{t("আপনার এলাকার ২৩ জন ক্রেতাকে SMS ও অ্যাপ নোটিফিকেশন পাঠানো হয়েছে। অফার এলে জানাব।", "23 buyers in your area were notified by SMS and app. We'll tell you when offers arrive.")}</p>
        <button className="btn-primary mt-5" onClick={() => setDone(false)}>{t("আরেকটি তালিকা দিন", "Add another listing")}</button>
      </div>
    );
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <form className="card space-y-4 p-6 lg:col-span-3" onSubmit={(e) => { e.preventDefault(); setDone(true); }}>
        <h2 className="font-bold">{t("নতুন ফসল তালিকা", "New listing")}</h2>
        <label className="block"><span className="text-sm font-semibold">{t("ফসল", "Crop")}</span>
          <select value={id} onChange={(e) => setId(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 p-2.5">
            {listings.map((c) => <option key={c.id} value={c.id}>{t(c.crop)}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="block"><span className="text-sm font-semibold">{t("পরিমাণ", "Quantity")} ({t(sel.unit)})</span><input defaultValue="200" className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>
          <label className="block"><span className="text-sm font-semibold">{t("আপনার দাম (৳)", "Your price (৳)")}</span><input defaultValue={sel.price} key={sel.id} className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>
        </div>
        <div className="flex items-start gap-3 rounded-xl bg-leaf-50 p-3 text-sm">
          <Sparkles className="shrink-0 text-leaf-600" size={18} />
          <div><b>{t("AI ন্যায্য দাম", "AI fair price")}: {tk(sel.ai[0])}–{n(sel.ai[1])}</b><div className="text-slate-600">{t("আজকের পাইকারি দাম, আশেপাশের চাহিদা ও ৭ দিনের আবহাওয়া দেখে হিসাব করা।", "Based on today's wholesale price, nearby demand and the 7-day weather.")}</div></div>
        </div>
        <label className="block"><span className="text-sm font-semibold">{t("ফসল তোলার তারিখ", "Harvest date")}</span><input type="date" defaultValue="2026-12-02" className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>
        <div className="grid place-items-center rounded-xl border-2 border-dashed border-slate-300 p-6 text-center text-slate-500">
          <Camera /><span className="mt-1 text-sm">{t("ফসলের ছবি দিন। AI গ্রেড (A/B/C) নির্ধারণ করবে।", "Add a crop photo. AI will assign a grade (A/B/C).")}</span>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" defaultChecked /> {t("কালেকশন পয়েন্টে শেয়ার্ড কোল্ড-ভ্যান ডেলিভারি চাই", "Use shared cold-van delivery from the collection hub")}</label>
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

export function ListingGrid({ onBuy }) {
  const { t, n, tk } = useLang();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {listings.map((l) => (
        <div key={l.id} className="card overflow-hidden">
          <div className="grid h-28 place-items-center bg-gradient-to-br from-leaf-100 via-leaf-50 to-paddy-100 text-6xl">{l.img}</div>
          <div className="p-4">
            <div className="flex items-center justify-between"><b className="text-lg">{t(l.crop)}</b><span className="chip bg-paddy-100 text-soil-700">{t("গ্রেড", "Grade")} {l.grade}</span></div>
            <div className="mt-2 flex items-center gap-1 text-sm text-slate-600">{t(l.farmer)}{l.verified && <BadgeCheck size={16} className="text-leaf-600" />}</div>
            <div className="flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} /> {t(l.place)} · {t(l.harvest)}</div>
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
