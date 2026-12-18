import { useState } from "react";
import { api, liveUser } from "../api";
import LiveOrders from "../components/LiveOrders";
import LivePayments from "../components/LivePayments";
import LiveBuyerRequests from "../components/LiveBuyerRequests";
import LiveAuctions from "../components/LiveAuctions";
import NotificationBell from "../components/NotificationBell";
import { Link } from "react-router-dom";
import { ShoppingCart, CheckCircle2, X , LogOut } from "lucide-react";
import { Logo } from "../components/Layout";
import { ListingGrid } from "./Market";
import { useLang, LangToggle } from "../i18n";
import { PhotoBg } from "../components/Photo";

export default function Buyer() {
  const { t, tk } = useLang();
  const [item, setItem] = useState(null);
  const [placed, setPlaced] = useState(false);
  const [qty, setQty] = useState(50);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0); // bumps after each order to reload listings and orders
  const user = liveUser("buyer");
  const close = () => { setItem(null); setPlaced(false); setQty(50); setError(null); };
  const order = async () => {
    if (!user) return setPlaced(true);
    setError(null);
    try {
      await api("/orders", { method: "POST", body: { listing_id: item.id, qty } });
      setPlaced(true);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.data?.available != null ? `${err.message}: ${err.data.available}` : err.message);
    }
  };
  const sub = item ? qty * item.price : 0;
  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-5 py-3">
        <Logo />
        <div className="flex flex-wrap items-center gap-3">
          <LangToggle />
          {user && <NotificationBell />}
          <span className="chip bg-blue-50 text-blue-700">{user ? t(`ক্রেতা: ${user.name}`, `Buyer: ${user.name}`) : t("ক্রেতা: স্বপ্ন সুপারশপ", "Buyer: Shwapno Supershop")}</span>
          <Link to="/login" className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"><LogOut size={15} /> {t("লগআউট", "Log out")}</Link>
        </div>
      </header>
      <div className="hero-sky relative overflow-hidden text-white">
        <PhotoBg name="harvest" sceneClass="h-40 md:h-48" />
        <div className="relative mx-auto max-w-6xl px-5 pb-40 pt-8 md:px-8 md:pb-44">
          <h1 className="text-3xl font-bold drop-shadow md:text-4xl">{t("খামার থেকে সরাসরি কিনুন", "Buy straight from the farm")}</h1>
          <p className="mt-1 max-w-2xl text-leaf-100">{t("যাচাইকৃত কৃষকের কাছ থেকে তাজা, গ্রেড করা পণ্য। ডেলিভারি পর্যন্ত টাকা এসক্রোতে থাকে।", "Fresh, graded produce from verified farmers. Payment is held in escrow until delivery.")}</p>
        </div>
      </div>
      <div className="mx-auto max-w-6xl p-5 md:p-8">
        <ListingGrid onBuy={setItem} live={Boolean(user)} version={version} />
        {user && (
          <>
            <h2 className="mb-3 mt-8 text-xl font-bold text-leaf-900">{t("নিলাম", "Auctions")}</h2>
            <LiveAuctions role="buyer" />
            <h2 className="mb-3 mt-8 text-xl font-bold text-leaf-900">{t("আমার অনুরোধ", "My requests")}</h2>
            <LiveBuyerRequests onOrder={() => setVersion((v) => v + 1)} />
            <h2 id="my-orders" className="mb-3 mt-8 text-xl font-bold text-leaf-900">{t("আমার অর্ডার", "My orders")}</h2>
            <LiveOrders key={version} role="buyer" onChange={() => setVersion((v) => v + 1)} />
            <h2 className="mb-3 mt-8 text-xl font-bold text-leaf-900">{t("পেমেন্ট ইতিহাস", "Payment history")}</h2>
            <LivePayments key={version} />
          </>
        )}
      </div>
      {item && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4" onClick={close}>
          <div className="card w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            {placed ? (
              <div className="text-center">
                <CheckCircle2 className="mx-auto text-leaf-600" size={48} />
                <h3 className="mt-2 text-xl font-bold">{t("অর্ডার দেওয়া হয়েছে!", "Order placed!")}</h3>
                <p className="text-sm text-slate-500">{t(`${item.farmer[0]} আপনার অর্ডার পেয়েছেন। কালেকশন হাব থেকে কোল্ড ভ্যানে ডেলিভারি হবে।`, `${item.farmer[1]} has your order. It will be delivered by cold van from the collection hub.`)}</p>
                {user ? <button onClick={close} className="btn-primary mt-4 w-full">{t("আমার অর্ডার দেখুন", "See my orders")}</button> : <Link to="/buyer/track/KB-2481" className="btn-primary mt-4 w-full">{t("ডেলিভারি ট্র্যাক করুন", "Track delivery")}</Link>}
              </div>
            ) : (
              <>
                <div className="flex justify-between"><h3 className="text-xl font-bold">{item.img} {t(item.crop)}</h3><button onClick={close} aria-label="Close"><X /></button></div>
                <div className="text-sm text-slate-500">{t(item.farmer)} · {t(item.place)}</div>
                <label className="mt-4 block text-sm font-semibold">{t("পরিমাণ", "Quantity")} ({t(item.unit)})<input type="number" value={qty} min={1} max={item.qty} onChange={(e) => setQty(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-300 p-2.5" /></label>
                <dl className="mt-4 space-y-1 text-sm">
                  <div className="flex justify-between"><dt>{t("পণ্যের দাম", "Produce")}</dt><dd>{tk(sub)}</dd></div>
                  {!user && (
                    <>
                      <div className="flex justify-between"><dt>{t("প্ল্যাটফর্ম ফি (৩%)", "Platform fee (3%)")}</dt><dd>{tk(Math.round(sub * 0.03))}</dd></div>
                      <div className="flex justify-between"><dt>{t("ডেলিভারি (শেয়ার্ড)", "Delivery (shared)")}</dt><dd>{tk(150)}</dd></div>
                    </>
                  )}
                  <div className="flex justify-between border-t pt-2 font-bold"><dt>{t("মোট", "Total")}</dt><dd>{tk(user ? sub : Math.round(sub * 1.03 + 150))}</dd></div>
                </dl>
                {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
                <button onClick={order} className="btn-primary mt-5 w-full"><ShoppingCart size={18} /> {user ? t("অর্ডার করুন", "Place order") : t("bKash দিয়ে অর্ডার করুন", "Order with bKash")}</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
