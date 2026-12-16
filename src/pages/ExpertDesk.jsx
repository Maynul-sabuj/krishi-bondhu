import { useState } from "react";
import { Inbox, CheckCircle2, Star, Wallet, Phone, Video, MessageCircle, Sparkles, Send, Clock, MapPin } from "lucide-react";
import { RoleHeader } from "../components/Layout";
import { Modal } from "../components/ui";
import { expertMe, expertRequests, expertSchedule, replyTemplates } from "../data2";
import { useLang } from "../i18n";
import { liveUser } from "../api";
import LiveExpertDesk from "../components/LiveExpertDesk";

const modeIcon = { call: Phone, video: Video, chat: MessageCircle };
const modeTxt = { call: ["ফোন কল", "Phone call"], video: ["ভিডিও কল", "Video call"], chat: ["চ্যাট", "Chat"] };

// Expert (agronomist / plant doctor) dashboard. Prototype only: sample data.
export default function ExpertDesk() {
  const user = liveUser("expert");
  return user ? <LiveExpertDesk user={user} /> : <SampleExpertDesk />;
}

function SampleExpertDesk() {
  const { t, n, tk } = useLang();
  const [reqs, setReqs] = useState(expertRequests);
  const [online, setOnline] = useState(true);
  const [open, setOpen] = useState(null);
  const [answer, setAnswer] = useState("");
  const [tab, setTab] = useState("open");
  const pending = reqs.filter((r) => !r.done);
  const shown = tab === "open" ? pending : reqs.filter((r) => r.done);
  const send = () => { setReqs(reqs.map((r) => (r.id === open.id ? { ...r, done: true, reply: answer } : r))); setOpen(null); setAnswer(""); };
  const kpis = [
    { i: Inbox, v: n(pending.length), l: ["অপেক্ষমাণ অনুরোধ", "Waiting requests"] },
    { i: CheckCircle2, v: n(38), l: ["এই সপ্তাহে উত্তর", "Answered this week"] },
    { i: Star, v: n(expertMe.rating), l: ["কৃষকদের রেটিং", "Farmer rating"] },
    { i: Wallet, v: tk(6200), l: ["এই মাসের আয়", "Earned this month"] },
  ];
  return (
    <div className="min-h-screen">
      <RoleHeader chip={["বিশেষজ্ঞ", "Expert"]} chipCls="bg-sky-50 text-sky-700" />
      <div className="mx-auto max-w-6xl p-5 md:p-8">
        <div className="card flex flex-wrap items-center gap-4 p-5">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-sky-50 text-4xl">👩🏽‍🔬</div>
          <div className="flex-1"><h1 className="text-2xl font-bold text-leaf-900">{t(expertMe.name)}</h1><div className="flex items-center gap-1 text-sm text-slate-500">{t(expertMe.role)} · <MapPin size={14} /> {t(expertMe.place)}</div></div>
          <button onClick={() => setOnline(!online)} className={`flex items-center gap-3 rounded-full px-4 py-2 font-semibold ${online ? "bg-leaf-100 text-leaf-700" : "bg-slate-100 text-slate-500"}`}>
            <span className={`relative h-6 w-11 rounded-full transition ${online ? "bg-leaf-600" : "bg-slate-300"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${online ? "left-5" : "left-0.5"}`} /></span>
            {online ? t("অনলাইন, কল নিচ্ছি", "Online, taking calls") : t("অফলাইন", "Offline")}
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map(({ i: I, v, l }) => <div key={l[1]} className="card p-5"><I className="text-leaf-600" size={20} /><div className="mt-2 text-2xl font-bold">{v}</div><div className="text-sm text-slate-500">{t(l)}</div></div>)}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">{t("কৃষকদের পরামর্শ অনুরোধ", "Farmer consultation requests")}</h2>
              <div className="flex gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
                {[["open", ["অপেক্ষমাণ", "Waiting"]], ["done", ["উত্তর দেওয়া", "Answered"]]].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1 ${tab === k ? "bg-white text-leaf-700 shadow-sm" : "text-slate-500"}`}>{t(l)}</button>)}
              </div>
            </div>
            <div className="mt-3 space-y-3">
              {shown.length === 0 && <p className="py-8 text-center text-slate-500">{t("সব অনুরোধের উত্তর দেওয়া হয়েছে ✓", "All requests answered ✓")}</p>}
              {shown.map((r) => { const I = modeIcon[r.mode]; return (
                <div key={r.id} className="flex gap-3 rounded-2xl border border-slate-200 p-4">
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-leaf-50 text-3xl">{r.emoji}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><b>{t(r.farmer)}</b><span className="text-xs text-slate-500">{t(r.place)} · {t(r.crop)}</span>{r.urgent && !r.done && <span className="chip bg-red-50 text-red-600">{t("জরুরি", "Urgent")}</span>}</div>
                    <p className="mt-1 text-sm">{t(r.text)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500"><span className="chip bg-paddy-100 text-soil-700"><Sparkles size={12} /> AI: {t(r.ai)}</span><span className="flex items-center gap-1"><I size={13} /> {t(modeTxt[r.mode])}</span><span className="flex items-center gap-1"><Clock size={13} /> {t(r.when)}</span></div>
                    {r.done && r.reply && <p className="mt-2 rounded-xl bg-leaf-50 p-2 text-sm text-leaf-800">{r.reply}</p>}
                  </div>
                  {!r.done && <button onClick={() => setOpen(r)} className="btn-primary self-center py-1.5 text-sm">{t("উত্তর দিন", "Respond")}</button>}
                </div>
              ); })}
            </div>
          </div>
          <div className="space-y-4">
            <div className="card p-5">
              <h3 className="font-bold">{t("আজকের সময়সূচি", "Today's schedule")}</h3>
              <ul className="mt-3 space-y-3">{expertSchedule.map((s) => <li key={s.time[1]} className="flex gap-3 text-sm"><span className="w-20 shrink-0 font-semibold text-leaf-700">{t(s.time)}</span><span>{t(s.what)}</span></li>)}</ul>
            </div>
            <div className="card p-5">
              <h3 className="font-bold">{t("এলাকায় রোগের প্রবণতা", "Disease trend in your area")}</h3>
              <p className="mt-1 text-xs text-slate-500">{t("গত ৭ দিনের AI স্ক্যান", "AI scans, last 7 days")}</p>
              {[[["লেট ব্লাইট", "Late blight"], 46], [["ধানের ব্লাস্ট", "Rice blast"], 28], [["ফল ছিদ্রকারী পোকা", "Fruit borer"], 17]].map(([k, v]) => (
                <div key={k[1]} className="mt-2"><div className="flex justify-between text-sm"><span>{t(k)}</span><span>{n(v)}</span></div><div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-leaf-500" style={{ width: `${v * 2}%` }} /></div></div>
              ))}
              <p className="mt-3 text-xs text-soil-700">{t("লেট ব্লাইট বাড়ছে: এলাকার কৃষকদের SMS সতর্কতা পাঠানোর পরামর্শ।", "Late blight is rising: consider an SMS alert to local farmers.")}</p>
            </div>
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">{t("প্রোটোটাইপ: নমুনা তথ্য।", "Prototype: sample data.")}</p>
      </div>
      {open && (
        <Modal wide onClose={() => setOpen(null)}>
          <div className="flex items-center gap-3"><span className="text-4xl">{open.emoji}</span><div><h3 className="text-xl font-bold">{t(open.farmer)} · {t(open.crop)}</h3><div className="text-sm text-slate-500">{t(open.place)} · {t(modeTxt[open.mode])}</div></div></div>
          <p className="mt-4 rounded-xl bg-slate-50 p-3">{t(open.text)}</p>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-paddy-100 p-3 text-sm text-soil-700"><Sparkles size={16} /> {t("কৃষকের ফসল ডাক্তার স্ক্যান", "Farmer's crop doctor scan")}: <b>{t(open.ai)}</b></div>
          <div className="mt-4 text-sm font-semibold">{t("দ্রুত উত্তর", "Quick replies")}</div>
          <div className="mt-2 flex flex-wrap gap-2">{replyTemplates.map((r) => <button key={r[1]} onClick={() => setAnswer(t(r))} className="chip bg-leaf-50 px-3 py-1.5 text-left text-leaf-700 ring-1 ring-leaf-100">{t(r).slice(0, 42)}…</button>)}</div>
          <textarea rows={4} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={t("আপনার পরামর্শ লিখুন…", "Write your advice…")} className="mt-3 w-full rounded-xl border border-slate-300 p-3" />
          <div className="mt-3 grid grid-cols-2 gap-3">
            <button className="btn-ghost">{open.mode === "chat" ? <><Phone size={16} /> {t("কল করুন", "Call instead")}</> : <>{(() => { const I = modeIcon[open.mode]; return <I size={16} />; })()} {t("এখন শুরু করুন", "Start now")}</>}</button>
            <button disabled={!answer.trim()} onClick={send} className="btn-primary disabled:opacity-50"><Send size={16} /> {t("পরামর্শ পাঠান", "Send advice")}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
