import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Gavel, Clock, MapPin, TrendingUp, CheckCircle2, Plus, Users } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { Field, inputCls } from "../components/ui";
import { auctions, bidHistory } from "../data2";
import { useLang } from "../i18n";
import { liveUser } from "../api";
import LiveAuctions from "../components/LiveAuctions";

function useCountdown(sec) {
  const [left, setLeft] = useState(sec);
  useEffect(() => { const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000); return () => clearInterval(id); }, []);
  return left;
}
function Countdown({ sec }) {
  const { n } = useLang();
  const left = useCountdown(sec);
  const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
  const p = (x) => n(x).padStart(2, n(0));
  return <span className="font-mono tabular-nums">{p(h)}:{p(m)}:{p(s)}</span>;
}

export default function Auctions() {
  return liveUser("farmer") ? (
    <>
      <PageTitle title={["কৃষি নিলাম", "Crop auctions"]} sub={["আপনার বড় লট নিলামে তুলুন", "Auction your bulk lots"]} />
      <LiveAuctions role="farmer" />
    </>
  ) : <SampleAuctions />;
}

function SampleAuctions() {
  const { t, n, tk } = useLang();
  const [tab, setTab] = useState("live");
  return (
    <>
      <PageTitle title={["কৃষি নিলাম", "Crop auctions"]} sub={["বড় লটের জন্য প্রকাশ্য নিলাম: একাধিক ক্রেতা, সর্বোচ্চ দাম", "Open auctions for bulk lots: many buyers, best price"]}>
        <div className="flex gap-2">
          <button onClick={() => setTab("live")} className={tab === "live" ? "btn-primary" : "btn-ghost"}><Gavel size={18} /> {t("চলমান নিলাম", "Live auctions")}</button>
          <button onClick={() => setTab("new")} className={tab === "new" ? "btn-primary" : "btn-ghost"}><Plus size={18} /> {t("নতুন নিলাম", "New auction")}</button>
        </div>
      </PageTitle>
      {tab === "live" ? (
        <div className="grid gap-5 md:grid-cols-2">
          {auctions.map((a) => (
            <Link key={a.id} to={`/app/auctions/${a.id}`} className="card flex gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="grid h-24 w-24 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-leaf-100 to-paddy-100 text-5xl">{a.img}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2"><b className="text-lg">{t(a.crop)}</b><span className="chip bg-red-50 text-red-600"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" /> {t("লাইভ", "Live")}</span></div>
                <div className="flex items-center gap-1 text-sm text-slate-500"><MapPin size={13} /> {t(a.place)} · {n(a.qty)} {t(a.unit)} · {t("গ্রেড", "Grade")} {a.grade}</div>
                <div className="mt-3 flex items-end justify-between">
                  <div><div className="text-xs text-slate-500">{t("সর্বোচ্চ বিড", "Top bid")}</div><div className="text-xl font-bold text-leaf-700">{tk(a.current)}<span className="text-sm font-normal text-slate-500">/{t(a.unit)}</span></div></div>
                  <div className="text-right text-sm"><div className="flex items-center justify-end gap-1 text-slate-500"><Clock size={13} /> <Countdown sec={a.endsIn} /></div><div className="flex items-center justify-end gap-1 text-slate-500"><Users size={13} /> {n(a.bids)} {t("বিড", "bids")}</div></div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : <CreateAuction onDone={() => setTab("live")} />}
    </>
  );
}

function CreateAuction({ onDone }) {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  if (done) return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      <CheckCircle2 className="mx-auto text-leaf-600" size={48} />
      <h2 className="mt-3 text-xl font-bold">{t("নিলাম চালু হয়েছে!", "Auction is live!")}</h2>
      <p className="text-slate-500">{t("যাচাইকৃত ক্রেতা, রাইস মিল ও আড়তকে জানানো হয়েছে।", "Verified buyers, rice mills and wholesalers have been notified.")}</p>
      <button className="btn-primary mt-5" onClick={onDone}>{t("চলমান নিলাম দেখুন", "See live auctions")}</button>
    </div>
  );
  return (
    <form className="card mx-auto max-w-2xl space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); setDone(true); }}>
      <h2 className="font-bold">{t("নতুন নিলাম তৈরি করুন", "Create an auction")}</h2>
      <Field label={t("পণ্য", "Product")}><select className={inputCls}>{auctions.map((a) => <option key={a.id}>{t(a.crop)}</option>)}</select></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("পরিমাণ", "Quantity")}><input className={inputCls} defaultValue="1000" /></Field>
        <Field label={t("শুরুর দাম (৳)", "Starting price (৳)")}><input className={inputCls} defaultValue="1100" /></Field>
        <Field label={t("সর্বনিম্ন দাম (৳)", "Reserve price (৳)")}><input className={inputCls} defaultValue="1200" /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("প্রতি বিডে বৃদ্ধি (৳)", "Minimum increment (৳)")}><input className={inputCls} defaultValue="10" /></Field>
        <Field label={t("মেয়াদ", "Duration")}><select className={inputCls}><option>{t("৬ ঘণ্টা", "6 hours")}</option><option>{t("২৪ ঘণ্টা", "24 hours")}</option><option>{t("৩ দিন", "3 days")}</option></select></Field>
      </div>
      <div className="flex items-start gap-3 rounded-xl bg-leaf-50 p-3 text-sm"><TrendingUp className="shrink-0 text-leaf-600" size={18} /><span>{t("AI পরামর্শ: আজকের বাজারে আমন ধানের সর্বনিম্ন দাম ৳১,২০০/মণ রাখুন।", "AI tip: set a reserve of ৳1,200/maund for Aman paddy in today's market.")}</span></div>
      <button className="btn-primary w-full">{t("নিলাম চালু করুন", "Start auction")}</button>
    </form>
  );
}

export function AuctionDetail() {
  return liveUser("farmer") ? <Navigate to="/app/auctions" replace /> : <SampleAuctionDetail />;
}

function SampleAuctionDetail() {
  const { id } = useParams();
  const { t, n, tk } = useLang();
  const a = auctions.find((x) => String(x.id) === id) ?? auctions[0];
  const [top, setTop] = useState(a.current);
  const [history, setHistory] = useState(bidHistory);
  const [bid, setBid] = useState(a.current + a.step);
  const [msg, setMsg] = useState("");
  const place = () => {
    if (bid < top + a.step) { setMsg(t(`বিড কমপক্ষে ${tk(top + a.step)} হতে হবে`, `Bid must be at least ${tk(top + a.step)}`)); return; }
    setTop(bid); setHistory([{ who: ["আপনি", "You"], amt: bid, ago: ["এইমাত্র", "Just now"] }, ...history]); setBid(bid + a.step); setMsg(t("বিড সফল হয়েছে! আপনি এখন সর্বোচ্চ।", "Bid placed! You are the top bidder."));
  };
  return (
    <>
      <PageTitle title={a.crop} sub={[`নিলাম #${a.id} · ${a.seller[0]}, ${a.place[0]}`, `Auction #${a.id} · ${a.seller[1]}, ${a.place[1]}`]}><Link to="/app/auctions" className="btn-ghost">← {t("সব নিলাম", "All auctions")}</Link></PageTitle>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="card p-6 lg:col-span-3">
          <div className="grid h-56 place-items-center rounded-2xl bg-gradient-to-br from-leaf-100 to-paddy-100 text-8xl">{a.img}</div>
          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-500">{t("পরিমাণ", "Quantity")}</div><b>{n(a.qty)} {t(a.unit)}</b></div>
            <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-500">{t("শুরুর দাম", "Start price")}</div><b>{tk(a.start)}</b></div>
            <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-500">{t("গ্রেড", "Grade")}</div><b>{a.grade}</b></div>
          </div>
          <h3 className="mt-6 font-bold">{t("বিডের ইতিহাস", "Bid history")}</h3>
          <ul className="mt-2 divide-y">{history.map((h, i) => <li key={i} className="flex justify-between py-2.5 text-sm"><span>{t(h.who)} <span className="text-slate-400">· {t(h.ago)}</span></span><b className={i === 0 ? "text-leaf-700" : ""}>{tk(h.amt)}</b></li>)}</ul>
        </div>
        <div className="space-y-4 lg:col-span-2">
          <div className="card p-6">
            <div className="text-sm text-slate-500">{t("বর্তমান সর্বোচ্চ দাম", "Current top price")}</div>
            <div className="text-4xl font-bold text-leaf-700">{tk(top)}<span className="text-base font-normal text-slate-500">/{t(a.unit)}</span></div>
            <div className="mt-2 flex items-center gap-1 text-sm text-red-600"><Clock size={14} /> {t("শেষ হবে", "Ends in")} <Countdown sec={a.endsIn} /></div>
            <Field label={t("আপনার বিড (৳)", "Your bid (৳)")}><input type="number" step={a.step} value={bid} onChange={(e) => setBid(Number(e.target.value))} className={inputCls} /></Field>
            <button onClick={place} className="btn-primary mt-4 w-full"><Gavel size={18} /> {t("এখনই বিড করুন", "Place bid")}</button>
            {msg && <p className="mt-3 text-center text-sm font-semibold text-leaf-700">{msg}</p>}
            <p className="mt-3 text-xs text-slate-500">{t("জয়ী ক্রেতা bKash এসক্রোতে টাকা জমা দেবেন; ডেলিভারির পর কৃষক পাবেন।", "The winner pays into bKash escrow; the farmer is paid after delivery.")}</p>
          </div>
        </div>
      </div>
    </>
  );
}
