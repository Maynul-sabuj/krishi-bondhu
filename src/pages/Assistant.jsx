import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Send, Mic, Bot, Camera, AlertTriangle, CheckCircle2, Volume2, PhoneCall, Upload } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { DoctorArt } from "../components/Art";
import { assistantQA } from "../data2";
import { diagnoses } from "../data";
import { useLang } from "../i18n";
import { api, liveUser } from "../api";

// Signed-in farmers get a real AI diagnosis of their photo when the server has an API key (see
// server/doctor.js). Otherwise, and on the static demo site, photo "diagnoses" are pre-written samples.
// Text answers: farm-data questions go to the backend; the rest are pre-written sample answers.
const SEVERITY = { none: ["সুস্থ", "Healthy"], early: ["প্রাথমিক", "Early"], moderate: ["মাঝারি", "Moderate"], severe: ["মারাত্মক", "Severe"] };
const pr = (p) => [p.bn, p.en];

// Turn the server's AI reply into the shape the Diagnosis card shows.
function fromAi(a) {
  return {
    ai: true, healthy: a.healthy, crop: pr(a.crop), disease: a.healthy ? ["সুস্থ দেখাচ্ছে", "Looks healthy"] : pr(a.disease), sci: a.scientific_name,
    confidence: a.confidence, severity: SEVERITY[a.severity], signs: a.signs.map(pr), steps: a.steps.map(pr), avoid: a.avoid.bn && a.avoid.en ? pr(a.avoid) : null,
    others: a.other_possibilities.map(pr),
  };
}

// Shrink a phone photo before upload: 1280 px wide JPEG is plenty for a leaf and keeps it far below the size limit.
function shrink(file, max = 1280) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("unreadable")); };
    img.src = url;
  });
}
const samples = [
  { label: ["টমেটো পাতা", "Tomato leaf"], emoji: "🍅", i: 0 },
  { label: ["ধান পাতা", "Rice leaf"], emoji: "🌾", i: 1 },
  { label: ["বেগুন গাছ", "Brinjal plant"], emoji: "🍆", i: 2 },
];

function Rich({ text }) {
  return text.split("\n").map((line, i) => (
    <p key={i} className={line ? "" : "h-2"}>{line.split(/(\*\*[^*]+\*\*)/).map((s, j) => s.startsWith("**") ? <b key={j}>{s.slice(2, -2)}</b> : s)}</p>
  ));
}

function Diagnosis({ d }) {
  const { t, n } = useLang();
  return (
    <div className="w-full space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><div className="text-xs text-slate-500">{t(d.crop)} · {d.healthy ? t("অবস্থা", "Condition") : t("সম্ভাব্য রোগ", "Likely disease")}</div><div className={`text-lg font-bold ${d.healthy ? "text-leaf-700" : "text-red-700"}`}>{t(d.disease)}</div>{d.sci && <div className="text-xs italic text-slate-500">{d.sci}</div>}</div>
        <div className="text-right"><div className="text-2xl font-bold text-leaf-700">{n(d.confidence)}%</div><div className="text-xs text-slate-500">{t("নিশ্চয়তা", "Confidence")} · {t(d.severity)}</div></div>
      </div>
      {d.ai && d.confidence < 70 && <div className="flex items-start gap-2 rounded-xl bg-red-50 p-2.5 text-red-700"><AlertTriangle size={15} className="mt-0.5 shrink-0" /> {t("আমি নিশ্চিত নই। ওষুধ দেওয়ার আগে বিশেষজ্ঞকে ছবি দেখান।", "I am not sure. Show the photo to an expert before spraying anything.")}</div>}
      <ul className="flex flex-wrap gap-1.5">{d.signs.map((s) => <li key={s[1]} className="chip bg-red-50 text-red-700">{t(s)}</li>)}</ul>
      <div>
        <div className="flex items-center gap-1.5 font-semibold"><CheckCircle2 size={16} className="text-leaf-600" /> {t("কী করবেন", "Treatment")}</div>
        <ol className="mt-1 list-decimal space-y-1 pl-5">{d.steps.map((s) => <li key={s[1]}>{t(s)}</li>)}</ol>
      </div>
      {d.avoid && <div className="flex items-start gap-2 rounded-xl bg-paddy-100 p-2.5 text-soil-700"><AlertTriangle size={15} className="mt-0.5 shrink-0" /> {t(d.avoid)}</div>}
      {d.others?.length > 0 && <div className="text-xs text-slate-500">{t("অন্য সম্ভাবনা", "Could also be")}: {d.others.map((o) => t(o)).join(" · ")}</div>}
      {d.saved && <div className="font-semibold text-leaf-700">{t(d.saved)}</div>}
      <div className="flex flex-wrap gap-2">
        <button className="btn-ghost py-1.5 text-xs"><Volume2 size={14} /> {t("বাংলায় শুনুন", "Listen in Bangla")}</button>
        <Link to="/app/experts" className="btn-primary py-1.5 text-xs"><PhoneCall size={14} /> {t("বিশেষজ্ঞকে দেখান", "Confirm with an expert")}</Link>
      </div>
      <p className="text-[11px] text-slate-400">{d.ai ? t("AI-র অনুমান, একটি ছবি থেকে। নিশ্চিত হতে বিশেষজ্ঞের পরামর্শ নিন। ওষুধের মাত্রা লেবেল মিলিয়ে নিন।", "An AI estimate from one photo. Confirm with an expert, and check doses against the product label.") : t("প্রোটোটাইপ: নমুনা ফলাফল, এখনো কোনো মডেল চলছে না।", "Prototype: sample diagnosis, no model is running yet.")}</p>
    </div>
  );
}

export default function Assistant() {
  const { t, lang } = useLang();
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [showSamples, setShowSamples] = useState(false);
  const end = useRef();
  const fileRef = useRef();
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs, typing]);

  // Voice input: the browser's own speech recognition (Bangla or English), nothing is uploaded except by the browser vendor.
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const rec = useRef(null);
  const toggleVoice = () => {
    if (listening) { rec.current?.stop(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return setVoiceNote(t("এই ব্রাউজারে ভয়েস চলে না। Chrome বা Edge ব্যবহার করুন।", "Voice does not work in this browser. Use Chrome or Edge."));
    setVoiceNote("");
    const r = new SR();
    r.lang = lang === "bn" ? "bn-BD" : "en-US";
    r.interimResults = true;
    r.continuous = false;
    let finalText = "";
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      setInput((finalText + interim).trim());
    };
    r.onerror = (e) => {
      const msg = e.error === "not-allowed" || e.error === "service-not-allowed" ? t("মাইক্রোফোনের অনুমতি দিন (ঠিকানার পাশের তালা চিহ্নে ক্লিক করুন)।", "Allow the microphone (click the lock icon next to the address).")
        : e.error === "no-speech" ? t("কিছু শোনা যায়নি। আবার চেষ্টা করুন।", "I did not hear anything. Try again.")
        : e.error === "network" ? t("ভয়েসের জন্য ইন্টারনেট লাগে।", "Voice needs an internet connection.")
        : e.error === "aborted" ? "" : t("ভয়েস কাজ করেনি। লিখে প্রশ্ন করুন।", "Voice did not work. Type your question instead.");
      setVoiceNote(msg);
    };
    r.onend = () => {
      setListening(false);
      rec.current = null;
      const said = finalText.trim();
      if (said) ask(said); // a finished sentence goes straight to the assistant
    };
    rec.current = r;
    try { r.start(); setListening(true); } catch { setListening(false); }
  };
  useEffect(() => () => rec.current?.abort(), []);

  const reply = (msg, delay = 900) => { setTyping(true); setTimeout(() => { setTyping(false); setMsgs((m) => [...m, msg]); }, delay); };

  const live = Boolean(liveUser("farmer"));
  const [ai, setAi] = useState(false); // does the server have an AI key?
  useEffect(() => { if (live) api("/doctor/status").then((s) => setAi(s.configured)).catch(() => {}); }, [live]);
  const chips = live ? [...assistantQA.map((qa) => qa.q), ["📦 আমার অর্ডারের অবস্থা কী?", "📦 What is the status of my orders?"], ["🧺 আমার তালিকা কী কী?", "🧺 What are my listings?"]] : assistantQA.map((qa) => qa.q);

  const ask = async (text) => {
    if (!text.trim()) return;
    const low = text.toLowerCase();
    setMsgs((m) => [...m, { me: true, text }]);
    setInput("");
    if (live) {
      // Questions about the farmer's own data are answered by the backend; the rest fall back to sample answers.
      try {
        setTyping(true);
        const res = await api("/assistant", { method: "POST", body: { message: text.slice(0, 300) } });
        if (res.intent) { setTyping(false); setMsgs((m) => [...m, { text: res.reply[lang === "bn" ? "bn" : "en"] }]); return; }
      } catch { /* fall through to the next answer source */ }
      if (ai) {
        // No data answer: ask the AI, with the last few turns for context.
        try {
          const history = msgs.filter((m) => m.text).slice(-6).map((m) => ({ me: Boolean(m.me), text: m.text }));
          const res = await api("/doctor/ask", { method: "POST", body: { message: text.slice(0, 500), history } });
          setTyping(false); setMsgs((m) => [...m, { text: res.reply }]); return;
        } catch (err) {
          if (err.status === 429) { setTyping(false); setMsgs((m) => [...m, { text: t("আজকের প্রশ্নের সীমা শেষ। কাল আবার চেষ্টা করুন বা বিশেষজ্ঞকে জিজ্ঞাসা করুন।", "You've used today's questions. Try again tomorrow or ask an expert.") }]); return; }
          /* otherwise fall through to the sample answers */
        }
      }
      setTyping(false);
    }
    const hit = assistantQA.find((qa) => qa.keys.some((k) => low.includes(k)));
    reply({ text: hit ? hit.a[lang === "bn" ? 0 : 1] : t("দুঃখিত, এই প্রোটোটাইপে নমুনা প্রশ্নগুলোর উত্তর দেওয়া যায়। নিচের প্রশ্নগুলো চেষ্টা করুন, পাতার ছবি পাঠান, অথবা বিশেষজ্ঞের সাথে কথা বলুন।", "Sorry, this prototype answers the sample questions only. Try one below, send a leaf photo, or talk to an expert.") });
  };

  const scan = (img, idx) => {
    setShowSamples(false);
    setMsgs((m) => [...m, { me: true, img }]);
    reply({ diag: diagnoses[idx] }, 1600);
  };
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const img = { src: URL.createObjectURL(f) };
    if (!(live && ai)) return scan(img, 0);
    setShowSamples(false);
    setMsgs((m) => [...m, { me: true, img }]);
    setTyping(true);
    const say = (text) => { setTyping(false); setMsgs((m) => [...m, { text }]); };
    try {
      const image = await shrink(f);
      const { diagnosis: a } = await api("/doctor", { method: "POST", body: { image, lang } });
      if (!a.is_plant) return say(t("এটা ফসলের ছবি মনে হচ্ছে না। পাতা বা ফলের কাছ থেকে একটি পরিষ্কার ছবি তুলুন।", "That does not look like a crop. Take a clear close-up of the leaf or fruit."));
      if (!a.clear_enough) return say(t("ছবি দেখে বোঝা যাচ্ছে না। দিনের আলোয়, কাছ থেকে, আক্রান্ত পাতার ছবি তুলুন। অথবা বিশেষজ্ঞকে জিজ্ঞাসা করুন।", "I can't tell from this photo. Try a close-up of an affected leaf in daylight, or ask an expert."));
      setTyping(false);
      setMsgs((m) => [...m, { diag: fromAi(a) }]);
    } catch (err) {
      if (err.data?.code === "not_configured") { setAi(false); setTyping(false); return reply({ diag: diagnoses[0] }, 300); }
      say(err.status === 429 ? t("আজকের স্ক্যানের সীমা শেষ। কাল আবার চেষ্টা করুন বা বিশেষজ্ঞকে দেখান।", "You've used today's scans. Try again tomorrow or ask an expert.")
        : t("এখন ছবি দেখা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।", "Couldn't check the photo just now. Please try again in a moment."));
    }
  };

  return (
    <>
      <PageTitle title={["ফসল ডাক্তার ও AI সহকারী", "Crop doctor & AI assistant"]} sub={["পাতার ছবি পাঠান বা বাংলায় প্রশ্ন করুন: রোগ, সার, দাম, ঋণ, আবহাওয়া", "Send a leaf photo or ask in Bangla: disease, fertiliser, prices, loans, weather"]}><DoctorArt className="hidden h-20 w-auto sm:block" /></PageTitle>
      <div className="card flex h-[72vh] flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b bg-gradient-to-r from-leaf-700 to-leaf-600 p-4 text-white">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-white/20"><Bot /></span>
          <div><b>{t("কৃষি বন্ধু AI", "Krishi Bondhu AI")}</b><div className="text-xs text-leaf-100">{live ? (ai ? t("দাম, ঋণ, অর্ডার, তালিকা ও আবহাওয়া: আপনার আসল তথ্য থেকে · ছবি ও অন্য প্রশ্ন: AI", "Prices, credit, orders, listings, weather: from your real data · photo diagnosis and other questions: AI") : t("দাম, ঋণ, অর্ডার, তালিকা ও আবহাওয়া: আপনার আসল তথ্য থেকে · ছবি থেকে রোগ: নমুনা উত্তর", "Prices, credit, orders, listings, weather: from your real data · photo diagnosis: sample")) : t("ছবি দেখে রোগ চেনে · আপনার খামারের তথ্য জানে · নমুনা উত্তর", "Diagnoses from photos · knows your farm · sample answers")}</div></div>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto bg-leaf-50/40 p-4">
          {msgs.length === 0 && (
            <div className="mx-auto max-w-md py-4 text-center text-slate-500">
              <Bot className="mx-auto text-leaf-500" size={40} />
              <p className="mt-2">{t("আসসালামু আলাইকুম! অসুস্থ পাতার ছবি পাঠান, আমি রোগ চিনে বাংলায় চিকিৎসা বলে দেব। অথবা যেকোনো প্রশ্ন করুন।", "Hello! Send a photo of a sick leaf and I'll identify the disease and give treatment in Bangla. Or ask me anything.")}</p>
              <button onClick={() => fileRef.current.click()} className="mt-4 grid w-full place-items-center rounded-2xl border-2 border-dashed border-leaf-200 bg-white p-5 text-leaf-700 hover:bg-leaf-50">
                <Camera size={32} /><span className="mt-1 font-bold">{t("ছবি তুলুন বা আপলোড করুন", "Take or upload a photo")}</span>
              </button>
              <div className="mt-3 text-sm">{t("অথবা নমুনা ছবি দিয়ে চেষ্টা করুন:", "Or try a sample photo:")}</div>
              <div className="mt-2 grid grid-cols-3 gap-2">{samples.map((s) => <button key={s.emoji} onClick={() => scan({ emoji: s.emoji }, s.i)} className="rounded-xl border border-slate-200 bg-white p-2 hover:bg-slate-50"><div className="text-3xl">{s.emoji}</div><div className="text-xs">{t(s.label)}</div></button>)}</div>
              <div className="mt-3 flex items-center justify-center gap-1.5 text-xs"><Upload size={13} /> {t("ইন্টারনেট দুর্বল? ছবি অফলাইনে সেভ হবে, নেট পেলে স্ক্যান হবে।", "Weak internet? Photos are saved and scanned when you're back online.")}</div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`flex ${m.me ? "justify-end" : "justify-start"}`}>
              {m.img ? (
                <div className="grid h-36 w-36 place-items-center overflow-hidden rounded-2xl rounded-br-sm bg-leaf-900">{m.img.src ? <img src={m.img.src} alt="Crop" className="h-full w-full object-cover" /> : <span className="text-6xl">{m.img.emoji}</span>}</div>
              ) : (
                <div className={`max-w-[85%] space-y-1 rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.me ? "rounded-br-sm bg-leaf-600 text-white" : "rounded-bl-sm bg-white shadow-sm"} ${m.diag ? "w-[560px]" : ""}`}>
                  {m.diag ? <Diagnosis d={m.diag} /> : <Rich text={m.text} />}
                </div>
              )}
            </div>
          ))}
          {typing && <div className="flex"><div className="rounded-2xl bg-white px-4 py-3 shadow-sm"><span className="inline-flex gap-1">{[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-leaf-500" style={{ animationDelay: `${d * 150}ms` }} />)}</span></div></div>}
          <div ref={end} />
        </div>
        {showSamples && (
          <div className="flex items-center gap-2 border-t bg-leaf-50 px-3 py-2 text-sm">
            <span className="text-slate-500">{t("নমুনা ছবি:", "Sample photo:")}</span>
            {samples.map((s) => <button key={s.emoji} onClick={() => scan({ emoji: s.emoji }, s.i)} className="chip bg-white px-3 py-1 ring-1 ring-leaf-100">{s.emoji} {t(s.label)}</button>)}
            <button onClick={() => fileRef.current.click()} className="chip bg-leaf-600 px-3 py-1 text-white"><Upload size={13} /> {t("আপলোড", "Upload")}</button>
          </div>
        )}
        <div className="flex gap-2 overflow-x-auto border-t bg-white px-3 pt-3">
          {chips.map((q) => <button key={q[1]} onClick={() => ask(t(q))} className="chip shrink-0 bg-leaf-50 px-3 py-1.5 text-sm text-leaf-700 ring-1 ring-leaf-100 hover:bg-leaf-100">{t(q)}</button>)}
        </div>
        {voiceNote && <div role="status" className="bg-amber-50 px-4 py-2 text-xs text-amber-800">{voiceNote}</div>}
        <form className="flex items-center gap-2 bg-white p-3" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
          <button type="button" onClick={() => setShowSamples(!showSamples)} className={`rounded-full p-2 hover:bg-slate-100 ${showSamples ? "bg-leaf-100 text-leaf-700" : "text-slate-500"}`} aria-label={t("ছবি পাঠান", "Send a photo")}><Camera size={20} /></button>
          <button type="button" onClick={toggleVoice} className={`relative rounded-full p-2 ${listening ? "bg-red-500 text-white" : "text-slate-500 hover:bg-slate-100"}`} aria-label={listening ? t("থামুন", "Stop") : t("বলে প্রশ্ন করুন", "Speak your question")} aria-pressed={listening}>{listening && <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-60" />}<Mic size={20} className="relative" /></button>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={listening ? t("শুনছি… বলুন", "Listening… speak now") : t("এখানে প্রশ্ন লিখুন…", "Type your question…")} className="min-w-0 flex-1 rounded-full border border-slate-300 px-4 py-2.5" />
          <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-leaf-600 text-white hover:bg-leaf-700" aria-label="Send"><Send size={18} /></button>
        </form>
      </div>
    </>
  );
}
