import { useState } from "react";
import { Heart, MessageCircle, Share2, ImagePlus, BadgeCheck, Send } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { useLang } from "../i18n";
import { liveUser } from "../api";
import LiveCommunity from "../components/LiveCommunity";

const seed = [
  { id: 1, who: ["করিম মিয়া", "Karim Mia"], place: ["মুন্সীগঞ্জ", "Munshiganj"], ago: ["২ ঘণ্টা আগে", "2 h ago"], img: "🥔", tag: ["প্রশ্ন", "Question"],
    text: ["আলুর পাতা কালো হয়ে কুঁকড়ে যাচ্ছে। কেউ কি একই সমস্যায় পড়েছেন? কোন ওষুধ কাজ করেছে?", "Potato leaves are turning black and curling. Anyone had this? What worked?"], likes: 24,
    replies: [{ who: ["কৃষিবিদ তানজিলা রহমান", "Tanzila Rahman"], expert: true, text: ["সম্ভবত লেট ব্লাইট। ম্যানকোজেব ২ গ্রাম/লিটার দিন, আর ফসল ডাক্তারে ছবি দিন।", "Likely late blight. Use Mancozeb 2 g/litre, and scan a photo in the Crop doctor."] }] },
  { id: 2, who: ["সালমা বেগম", "Salma Begum"], place: ["যশোর", "Jashore"], ago: ["৫ ঘণ্টা আগে", "5 h ago"], img: "🍆", tag: ["সাফল্য", "Success"],
    text: ["ফেরোমন ফাঁদ বসানোর পর বেগুনে পোকা অনেক কমেছে, কীটনাশক খরচ অর্ধেক! সবাইকে চেষ্টা করতে বলব।", "After setting pheromone traps, brinjal borer dropped a lot and my pesticide cost halved! Recommend it."], likes: 61, replies: [] },
  { id: 3, who: ["আবুল কাশেম", "Abul Kashem"], place: ["দিনাজপুর", "Dinajpur"], ago: ["গতকাল", "Yesterday"], img: "🌾", tag: ["বাজার", "Market"],
    text: ["আমন ধান নিলামে ৳১,২৬৫/মণ পর্যন্ত উঠেছে, আড়তে দিচ্ছিল ৳১,০৫০। নিলাম সত্যিই কাজ করে।", "My Aman paddy auction reached ৳1,265/maund; the aarot offered ৳1,050. Auctions really work."], likes: 88, replies: [] },
];

export default function Community() {
  return liveUser("farmer") ? <LiveCommunity /> : <SampleCommunity />;
}

function SampleCommunity() {
  const { t, n } = useLang();
  const [posts, setPosts] = useState(seed);
  const [liked, setLiked] = useState({});
  const [draft, setDraft] = useState("");
  const post = () => {
    if (!draft.trim()) return;
    setPosts([{ id: Date.now(), who: ["রহিম উদ্দিন", "Rahim Uddin"], place: ["ঝিনাইদহ", "Jhenaidah"], ago: ["এইমাত্র", "Just now"], img: "", tag: ["প্রশ্ন", "Question"], text: [draft, draft], likes: 0, replies: [] }, ...posts]);
    setDraft("");
  };
  return (
    <>
      <PageTitle title={["কৃষক কমিউনিটি", "Farmer community"]} sub={["প্রশ্ন করুন, অভিজ্ঞতা শেয়ার করুন, বিশেষজ্ঞরা উত্তর দেন", "Ask, share what worked, and get answers from experts"]} />
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="card p-4">
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} placeholder={t("আপনার প্রশ্ন বা অভিজ্ঞতা লিখুন…", "Write a question or share an experience…")} className="w-full resize-none rounded-xl border border-slate-200 p-3" />
          <div className="mt-2 flex items-center justify-between"><button className="btn-ghost py-1.5 text-sm"><ImagePlus size={16} /> {t("ছবি", "Photo")}</button><button onClick={post} className="btn-primary py-1.5"><Send size={16} /> {t("পোস্ট করুন", "Post")}</button></div>
        </div>
        {posts.map((p) => (
          <article key={p.id} className="card p-5">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-leaf-100 font-bold text-leaf-700">{t(p.who).charAt(0)}</div>
              <div><b>{t(p.who)}</b><div className="text-xs text-slate-500">{t(p.place)} · {t(p.ago)}</div></div>
              <span className="chip ml-auto bg-paddy-100 text-soil-700">{t(p.tag)}</span>
            </div>
            <p className="mt-3">{t(p.text)}</p>
            {p.img && <div className="mt-3 grid h-40 place-items-center rounded-xl bg-gradient-to-br from-leaf-50 to-paddy-100 text-7xl">{p.img}</div>}
            {p.replies.map((r, i) => (
              <div key={i} className="mt-3 rounded-xl bg-leaf-50 p-3 text-sm"><b className="inline-flex items-center gap-1">{t(r.who)} {r.expert && <BadgeCheck size={14} className="text-leaf-600" />}</b><p>{t(r.text)}</p></div>
            ))}
            <div className="mt-3 flex gap-5 border-t pt-3 text-sm text-slate-500">
              <button onClick={() => setLiked({ ...liked, [p.id]: !liked[p.id] })} className={`flex items-center gap-1 ${liked[p.id] ? "text-red-500" : ""}`}><Heart size={16} className={liked[p.id] ? "fill-red-500" : ""} /> {n(p.likes + (liked[p.id] ? 1 : 0))}</button>
              <button className="flex items-center gap-1"><MessageCircle size={16} /> {n(p.replies.length)}</button>
              <button className="flex items-center gap-1"><Share2 size={16} /> {t("শেয়ার", "Share")}</button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
