// Auctions backed by the API. Farmers create and end them; buyers bid. Refreshes every few seconds.
import { useEffect, useState } from "react";
import { api, mediaUrl, useApi, unitLabel } from "../api";
import PhotoPicker from "./PhotoPicker";
import { listings } from "../data";
import { useLang } from "../i18n";
import { Field, inputCls } from "./ui";

export default function LiveAuctions({ role }) {
  const { t } = useLang();
  const { data, error, reload } = useApi("/auctions");
  const [now, setNow] = useState(() => Date.now());
  const [failed, setFailed] = useState(null);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(reload, 5000);
    return () => { clearInterval(tick); clearInterval(poll); };
  }, [reload]);

  // Runs an API call, shows its error if any, and reloads. Resolves to true on success.
  const run = async (path, body) => {
    setFailed(null);
    try {
      await api(path, { method: "POST", body });
      return true;
    } catch (e) {
      setFailed(e.message);
      return false;
    } finally {
      reload();
    }
  };

  return (
    <div className="space-y-4">
      {(failed || error) && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || error}</p>}
      {role === "farmer" && <NewAuction run={run} />}
      {data?.auctions.length === 0 && <p className="card p-5 text-slate-500">{t("এখনও কোনো নিলাম নেই।", "No auctions yet.")}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {data?.auctions.map((a) => <AuctionCard key={a.id} a={a} role={role} now={now} run={run} />)}
      </div>
    </div>
  );
}

function AuctionCard({ a, role, now, run }) {
  const { t, n, tk } = useLang();
  const left = Math.max(0, Math.floor((a.ends_at - now) / 1000));
  const time = `${n(Math.floor(left / 3600))}:${n(Math.floor(left / 60) % 60).padStart(2, n(0))}:${n(left % 60).padStart(2, n(0))}`;
  const live = a.status === "live" && left > 0;
  const bid = (e) => {
    e.preventDefault();
    run(`/auctions/${a.id}/bids`, { amount: Number(new FormData(e.target).get("amount")) });
  };
  return (
    <div className="card overflow-hidden">
      {a.has_image && <img src={mediaUrl("auction", a.id)} alt={t(a.crop_bn, a.crop_en)} loading="lazy" className="h-40 w-full object-cover" />}
      <div className="p-5">
      <div className="flex items-start justify-between gap-2">
        <b className="text-lg">{t(a.crop_bn, a.crop_en)} · {n(a.qty)} {t(unitLabel(a.unit))}</b>
        <span className={`chip ${live ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-600"}`}>
          {live ? `${t("লাইভ", "Live")} · ${time}` : a.status === "sold" ? t("বিক্রি হয়েছে", "Sold") : a.status === "unsold" ? t("বিক্রি হয়নি", "Not sold") : t("শেষ", "Ended")}
        </span>
      </div>
      <div className="text-sm text-slate-500">{a.farmer_name}</div>
      <div className="mt-3 text-xs text-slate-500">{a.top_bid === null ? t("শুরুর দাম", "Starting price") : t("সর্বোচ্চ বিড", "Top bid")}</div>
      <div className="text-2xl font-bold text-leaf-700">{tk(a.top_bid ?? a.start_price)}<span className="text-sm font-normal text-slate-500">/{t(unitLabel(a.unit))}</span></div>
      <div className="text-xs text-slate-500">
        {t("বিড", "Bids")}: {n(a.bid_count)} · {a.reserve_met ? t("সর্বনিম্ন দাম পূরণ হয়েছে", "Reserve met") : t("সর্বনিম্ন দাম পূরণ হয়নি", "Reserve not met")}
        {a.reserve_price != null && <> ({tk(a.reserve_price)})</>}
      </div>
      {a.leading && <p className="mt-1 text-sm font-semibold text-leaf-700">{a.status === "sold" ? t("আপনি জিতেছেন! আমার অর্ডার থেকে পেমেন্ট করুন।", "You won. Pay from My orders.") : t("আপনি সর্বোচ্চ বিডার", "You are the top bidder")}</p>}
      {a.bids.length > 0 && (
        <ul className="mt-3 divide-y text-sm">
          {a.bids.map((b) => <li key={b.amount} className="flex justify-between py-1"><span>{b.buyer_name}</span><b>{tk(b.amount)}</b></li>)}
        </ul>
      )}
      {live && role === "buyer" && (
        <form onSubmit={bid} className="mt-3 flex gap-2">
          <input key={a.next_bid} name="amount" type="number" step="any" min={a.next_bid} defaultValue={a.next_bid} required aria-label={t("আপনার বিড (৳)", "Your bid (৳)")} className={inputCls} />
          <button className="btn-primary shrink-0">{t("বিড করুন", "Place bid")}</button>
        </form>
      )}
      {live && role === "farmer" && <button onClick={() => run(`/auctions/${a.id}/close`)} className="btn-ghost mt-3 w-full">{t("এখনই শেষ করুন", "End now")}</button>}
      </div>
    </div>
  );
}

function NewAuction({ run }) {
  const { t } = useLang();
  const [photo, setPhoto] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    const form = e.target;
    const f = new FormData(form);
    const crop = listings.find((l) => String(l.id) === f.get("crop"));
    const num = (k) => Number(f.get(k));
    const ok = await run("/auctions", {
      crop_bn: crop.crop[0], crop_en: crop.crop[1], unit: crop.unit[1],
      qty: num("qty"), start_price: num("start_price"), reserve_price: num("reserve_price"), step: num("step"), hours: num("hours"),
      ...(photo && { image: photo }),
    });
    if (ok) { form.reset(); setPhoto(null); }
  };
  const number = (name, label, value) => (
    <Field label={label}><input name={name} type="number" step="any" min="0.01" required defaultValue={value} className={inputCls} /></Field>
  );
  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <h2 className="font-bold">{t("নতুন নিলাম তৈরি করুন", "Create an auction")}</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("পণ্য", "Product")}><select name="crop" className={inputCls}>{listings.map((l) => <option key={l.id} value={l.id}>{t(l.crop)}</option>)}</select></Field>
        {number("qty", t("পরিমাণ", "Quantity"), 500)}
        {number("start_price", t("শুরুর দাম (৳)", "Starting price (৳)"), 20)}
        {number("reserve_price", t("সর্বনিম্ন দাম (৳)", "Reserve price (৳)"), 24)}
        {number("step", t("প্রতি বিডে বৃদ্ধি (৳)", "Minimum increment (৳)"), 1)}
        <Field label={t("মেয়াদ", "Duration")}><select name="hours" className={inputCls}><option value="6">{t("৬ ঘণ্টা", "6 hours")}</option><option value="24">{t("২৪ ঘণ্টা", "24 hours")}</option><option value="72">{t("৩ দিন", "3 days")}</option></select></Field>
      </div>
      <PhotoPicker value={photo} onChange={setPhoto} />
      <button className="btn-primary w-full">{t("নিলাম চালু করুন", "Start auction")}</button>
    </form>
  );
}
