import { useState } from "react";
import { PlayCircle, Clock, Users, CheckCircle2, Lock, Award } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { Modal } from "../components/ui";
import { courses, courseCats, lessonList } from "../data2";
import { useLang } from "../i18n";
import { liveUser } from "../api";
import LiveLearn from "../components/LiveLearn";

export default function Learn() {
  return liveUser("farmer") ? <LiveLearn /> : <SampleLearn />;
}

function SampleLearn() {
  const { t, n } = useLang();
  const [cat, setCat] = useState(0);
  const [open, setOpen] = useState(null);
  const [lesson, setLesson] = useState(0);
  const list = courses.filter((c) => cat === 0 || c.cat === cat);
  const done = courses.filter((c) => c.progress === 100).length;
  return (
    <>
      <PageTitle title={["কৃষি শিক্ষা", "E-learning"]} sub={["বাংলায় ছোট ভিডিও কোর্স, অফলাইনেও দেখা যায়", "Short Bangla video courses, also available offline"]}>
        <div className="card flex items-center gap-3 px-4 py-3"><Award className="text-paddy-600" /><div className="text-sm"><b>{n(done)}</b> {t("টি সার্টিফিকেট অর্জিত", "certificates earned")}</div></div>
      </PageTitle>
      <div className="mb-5 flex flex-wrap gap-2">
        {courseCats.map((c, i) => <button key={c[1]} onClick={() => setCat(i)} className={`chip px-3 py-1.5 text-sm ${cat === i ? "bg-leaf-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{t(c)}</button>)}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c) => (
          <button key={c.id} onClick={() => { setOpen(c); setLesson(0); }} className="card group overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="relative grid h-36 place-items-center bg-gradient-to-br from-leaf-700 to-leaf-500 text-6xl">
              {c.emoji}<PlayCircle className="absolute bottom-3 right-3 text-white/90 transition group-hover:scale-110" size={34} />
              <span className="chip absolute left-3 top-3 bg-white/90 text-leaf-700">{t(c.level)}</span>
            </div>
            <div className="p-4">
              <b className="line-clamp-2">{t(c.title)}</b>
              <div className="mt-1 text-sm text-slate-500">{t(c.by)}</div>
              <div className="mt-2 flex gap-3 text-xs text-slate-500"><span className="flex items-center gap-1"><PlayCircle size={13} /> {n(c.lessons)} {t("পাঠ", "lessons")}</span><span className="flex items-center gap-1"><Clock size={13} /> {n(c.mins)} {t("মিনিট", "min")}</span><span className="flex items-center gap-1"><Users size={13} /> {n(c.enrolled)}</span></div>
              <div className="mt-3 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-paddy-400" style={{ width: `${c.progress}%` }} /></div>
              <div className="mt-1 text-xs text-slate-500">{c.progress === 100 ? t("সম্পন্ন ✓", "Completed ✓") : c.progress ? `${n(c.progress)}% ${t("সম্পন্ন", "done")}` : t("শুরু করুন", "Start course")}</div>
            </div>
          </button>
        ))}
      </div>
      {open && (
        <Modal wide onClose={() => setOpen(null)}>
          <h3 className="pr-8 text-xl font-bold">{open.emoji} {t(open.title)}</h3>
          <div className="mt-4 grid aspect-video place-items-center rounded-2xl bg-gradient-to-br from-leaf-900 to-leaf-600 text-white">
            <div className="text-center"><PlayCircle size={56} className="mx-auto" /><div className="mt-2 font-semibold">{t(lessonList[lesson])}</div><div className="text-xs text-leaf-100">{t("ভিডিও প্লেয়ার (প্রোটোটাইপ)", "Video player (prototype)")}</div></div>
          </div>
          <ol className="mt-4 divide-y">
            {lessonList.slice(0, open.lessons).map((l, i) => {
              const unlocked = i <= Math.ceil((open.progress / 100) * open.lessons);
              return (
                <li key={l[1]}><button disabled={!unlocked} onClick={() => setLesson(i)} className={`flex w-full items-center gap-3 py-2.5 text-left ${lesson === i ? "font-semibold text-leaf-700" : unlocked ? "" : "text-slate-400"}`}>
                  {i < (open.progress / 100) * open.lessons ? <CheckCircle2 size={18} className="text-leaf-600" /> : unlocked ? <PlayCircle size={18} /> : <Lock size={18} />}
                  {n(i + 1)}. {t(l)}
                </button></li>
              );
            })}
          </ol>
        </Modal>
      )}
    </>
  );
}
