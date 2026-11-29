import { useEffect, useRef, useState } from "react";
import { Send, Mic, Bot, ImagePlus } from "lucide-react";
import { Link } from "react-router-dom";
import { PageTitle } from "../components/Layout";
import { assistantQA } from "../data2";
import { useLang } from "../i18n";

// Prototype only: answers are pre-written and picked by keyword. The real assistant
// (our own retrieval over DAE/BARI guides + farm data) is built in the Dec 11–20 window.
function Rich({ text }) {
  return text.split("\n").map((line, i) => (
    <p key={i} className={line ? "" : "h-2"}>{line.split(/(\*\*[^*]+\*\*)/).map((s, j) => s.startsWith("**") ? <b key={j}>{s.slice(2, -2)}</b> : s)}</p>
  ));
}

export default function Assistant() {
  const { t, lang } = useLang();
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const end = useRef();
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs, typing]);

  const ask = (text) => {
    if (!text.trim()) return;
    const low = text.toLowerCase();
    const hit = assistantQA.find((qa) => qa.keys.some((k) => low.includes(k)));
    setMsgs((m) => [...m, { me: true, text }]);
    setInput(""); setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMsgs((m) => [...m, { me: false, text: hit ? hit.a[lang === "bn" ? 0 : 1] : t("দুঃখিত, এই প্রোটোটাইপে নমুনা প্রশ্নগুলোর উত্তর দেওয়া যায়। নিচের প্রশ্নগুলো চেষ্টা করুন, অথবা বিশেষজ্ঞের সাথে কথা বলুন।", "Sorry, this prototype answers the sample questions only. Try one below, or talk to an expert.") }]);
    }, 900);
  };

  return (
    <>
      <PageTitle title={["কৃষি বন্ধু সহকারী", "Krishi Bondhu assistant"]} sub={["বাংলায় প্রশ্ন করুন: রোগ, সার, দাম, ঋণ, আবহাওয়া", "Ask in Bangla: disease, fertiliser, prices, loans, weather"]} />
      <div className="card flex h-[70vh] flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b bg-gradient-to-r from-leaf-700 to-leaf-600 p-4 text-white">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-white/20"><Bot /></span>
          <div><b>{t("কৃষি বন্ধু", "Krishi Bondhu")}</b><div className="text-xs text-leaf-100">{t("আপনার খামারের তথ্য জানে · নমুনা উত্তর", "Knows your farm · sample answers")}</div></div>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto bg-leaf-50/40 p-4">
          {msgs.length === 0 && (
            <div className="py-6 text-center text-slate-500">
              <Bot className="mx-auto text-leaf-500" size={40} />
              <p className="mt-2">{t("আসসালামু আলাইকুম! আমি আপনার কৃষি সহকারী। কী জানতে চান?", "Hello! I'm your farming assistant. What would you like to know?")}</p>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`flex ${m.me ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] space-y-1 rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.me ? "rounded-br-sm bg-leaf-600 text-white" : "rounded-bl-sm bg-white shadow-sm"}`}><Rich text={m.text} /></div>
            </div>
          ))}
          {typing && <div className="flex"><div className="rounded-2xl bg-white px-4 py-3 shadow-sm"><span className="inline-flex gap-1">{[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-leaf-500" style={{ animationDelay: `${d * 150}ms` }} />)}</span></div></div>}
          <div ref={end} />
        </div>
        <div className="flex gap-2 overflow-x-auto border-t bg-white px-3 pt-3">
          {assistantQA.map((qa) => <button key={qa.q[1]} onClick={() => ask(t(qa.q))} className="chip shrink-0 bg-leaf-50 px-3 py-1.5 text-sm text-leaf-700 ring-1 ring-leaf-100 hover:bg-leaf-100">{t(qa.q)}</button>)}
        </div>
        <form className="flex items-center gap-2 bg-white p-3" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
          <Link to="/app/doctor" className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Photo"><ImagePlus size={20} /></Link>
          <button type="button" className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Voice"><Mic size={20} /></button>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t("এখানে প্রশ্ন লিখুন…", "Type your question…")} className="flex-1 rounded-full border border-slate-300 px-4 py-2.5" />
          <button className="grid h-11 w-11 place-items-center rounded-full bg-leaf-600 text-white hover:bg-leaf-700" aria-label="Send"><Send size={18} /></button>
        </form>
      </div>
    </>
  );
}
