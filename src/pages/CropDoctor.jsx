import { useState, useRef } from "react";
import { Camera, Upload, AlertTriangle, CheckCircle2, Leaf, PhoneCall, Volume2, RotateCcw } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { diagnoses, experts } from "../data";
import { useLang } from "../i18n";
import { DoctorArt } from "../components/Art";

const samples = [
  { label: ["টমেটো পাতা", "Tomato leaf"], emoji: "🍅", i: 0 },
  { label: ["ধান পাতা", "Rice leaf"], emoji: "🌾", i: 1 },
  { label: ["বেগুন গাছ", "Brinjal plant"], emoji: "🍆", i: 2 },
];

export default function CropDoctor() {
  const { t, n } = useLang();
  const [img, setImg] = useState(null);
  const [state, setState] = useState("idle"); // idle | scanning | done
  const [result, setResult] = useState(null);
  const fileRef = useRef();

  // Mockup only: shows a pre-written sample result. The real image model is built from Dec 11.
  const run = (preview, idx) => {
    setImg(preview);
    setState("scanning");
    setTimeout(() => { setResult(diagnoses[idx]); setState("done"); }, 1600);
  };
  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (f) run({ src: URL.createObjectURL(f) }, 0);
  };
  const reset = () => { setImg(null); setState("idle"); setResult(null); };

  return (
    <>
      <PageTitle title={["ফসল ডাক্তার", "Crop doctor"]} sub={["ছবি → রোগ শনাক্ত → স্থানীয় চিকিৎসা", "Photo → disease → local treatment"]}><DoctorArt className="hidden h-24 w-auto sm:block" /></PageTitle>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="card p-6 lg:col-span-2">
          {state === "idle" ? (
            <>
              <button onClick={() => fileRef.current.click()} className="grid h-64 w-full place-items-center rounded-2xl border-2 border-dashed border-leaf-200 bg-leaf-50 text-leaf-700 hover:bg-leaf-100">
                <div className="text-center"><Camera size={44} className="mx-auto" /><div className="mt-2 font-bold">{t("ছবি তুলুন বা আপলোড করুন", "Take or upload a photo")}</div><div className="text-sm text-slate-500">{t("অসুস্থ পাতা বা গাছের ছবি", "Of the sick leaf or plant")}</div></div>
              </button>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
              <div className="mt-4 text-sm text-slate-500">{t("অথবা নমুনা ছবি দিয়ে চেষ্টা করুন:", "Or try a sample photo:")}</div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {samples.map((s) => (
                  <button key={s.emoji} onClick={() => run({ emoji: s.emoji }, s.i)} className="rounded-xl border border-slate-200 p-3 text-center hover:bg-slate-50"><div className="text-3xl">{s.emoji}</div><div className="text-xs">{t(s.label)}</div></button>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500"><Upload size={14} /> {t("ইন্টারনেট দুর্বল? ছবি অফলাইনে সেভ হবে, নেট পেলে স্ক্যান হবে।", "Weak internet? Photos are saved offline and scanned when you're back online.")}</div>
            </>
          ) : (
            <>
              <div className="relative grid h-64 place-items-center overflow-hidden rounded-2xl bg-leaf-900">
                {img?.src ? <img src={img.src} alt="Uploaded crop" className="h-full w-full object-cover" /> : <span className="text-8xl">{img?.emoji}</span>}
                {state === "scanning" && <div className="scanline absolute left-0 right-0 h-1 bg-paddy-400 shadow-[0_0_20px_#e7b63c]" />}
              </div>
              {state === "scanning" ? <div className="mt-4 text-center font-semibold text-leaf-700">{t("AI বিশ্লেষণ করছে…", "AI is analysing…")}</div> :
                <button onClick={reset} className="btn-ghost mt-4 w-full"><RotateCcw size={16} /> {t("নতুন ছবি", "New photo")}</button>}
            </>
          )}
        </div>

        <div className="lg:col-span-3">
          {state !== "done" ? (
            <div className="card grid h-full place-items-center p-8 text-center text-slate-500">
              <div><Leaf size={40} className="mx-auto text-leaf-200" /><p className="mt-3">{t("ছবি দিলে এখানে রোগের নাম, নিশ্চয়তা, লক্ষণ ও চিকিৎসা দেখাবে।", "Add a photo to see the disease, confidence, symptoms and treatment here.")}</p>
                <p className="mt-2 text-xs">{t("বিল্ড পর্ব: বাংলাদেশি ফসলের ছবিতে প্রশিক্ষিত ইমেজ মডেল, সাথে DAE/BARI নির্দেশিকা থেকে চিকিৎসা তথ্যভাণ্ডার।", "Build phase: an image model trained on Bangladeshi crop photos, plus a treatment knowledge base from DAE/BARI guidelines.")}</p></div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="card p-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><div className="text-sm text-slate-500">{t(result.crop)} · {t("সম্ভাব্য রোগ", "Likely disease")}</div><h2 className="text-2xl font-bold text-red-700">{t(result.disease)}</h2><div className="text-sm italic text-slate-500">{result.sci}</div></div>
                  <div className="text-right"><div className="text-3xl font-bold text-leaf-700">{n(result.confidence)}%</div><div className="text-xs text-slate-500">{t("নিশ্চয়তা", "Confidence")} · {t("তীব্রতা", "Severity")}: {t(result.severity)}</div></div>
                </div>
                <div className="mt-4 text-sm font-semibold">{t("লক্ষণ মিলেছে", "Matching symptoms")}</div>
                <ul className="mt-1 flex flex-wrap gap-2">{result.signs.map((s) => <li key={s[1]} className="chip bg-red-50 text-red-700">{t(s)}</li>)}</ul>
                <button className="btn-ghost mt-4 text-sm"><Volume2 size={16} /> {t("বাংলায় শুনুন", "Listen in Bangla")}</button>
              </div>
              <div className="card p-6">
                <div className="flex items-center gap-2 font-bold"><CheckCircle2 size={18} className="text-leaf-600" /> {t("কী করবেন", "Treatment")}</div>
                <ol className="mt-3 list-decimal space-y-2 pl-5">{result.steps.map((s) => <li key={s[1]}>{t(s)}</li>)}</ol>
                <div className="mt-4 flex items-start gap-2 rounded-xl bg-paddy-100 p-3 text-sm text-soil-700"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> {t(result.avoid)}</div>
                <div className="mt-3 text-sm font-semibold text-leaf-700">{t(result.saved)}</div>
              </div>
              <div className="card p-6">
                <div className="font-bold">{t("নিশ্চিত হতে বিশেষজ্ঞের সাথে কথা বলুন", "Talk to an expert to confirm")}</div>
                {experts.map((e) => (
                  <div key={e.name[1]} className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                    <div><div className="font-semibold">{t(e.name)}</div><div className="text-xs text-slate-500">{t(e.role)} · {t(e.area)} · {t(e.fee)}</div></div>
                    <button className="btn-primary py-1.5 text-sm"><PhoneCall size={14} /> {t("কল", "Call")}</button>
                  </div>
                ))}
              </div>
              <p className="text-center text-xs text-slate-400">{t("প্রোটোটাইপ: নমুনা ফলাফল দেখানো হচ্ছে, এখনো কোনো মডেল চলছে না।", "Prototype: sample diagnosis shown, no model is running yet.")}</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
