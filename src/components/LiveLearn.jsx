// Courses backed by the API: progress is saved per farmer and the certificate count is real.
import { useState } from "react";
import { PlayCircle, Clock, Users, CheckCircle2, Lock, Award } from "lucide-react";
import { PageTitle } from "./Layout";
import { Modal } from "./ui";
import { api, useApi } from "../api";
import { courseCats, lessonList } from "../data2";
import { useLang } from "../i18n";

function Player({ video, fallback }) {
  const { t } = useLang();
  if (video?.kind === "youtube") {
    return <div className="mt-4 aspect-video overflow-hidden rounded-2xl bg-black"><iframe key={video.src} src={video.src} title={video.title} className="h-full w-full" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>;
  }
  if (video?.kind === "file") {
    return <div className="mt-4 aspect-video overflow-hidden rounded-2xl bg-black"><video key={video.src} src={video.src} controls preload="metadata" className="h-full w-full" /></div>;
  }
  return (
    <div className="mt-4 grid aspect-video place-items-center rounded-2xl bg-gradient-to-br from-leaf-900 to-leaf-600 text-white">
      <div className="text-center"><PlayCircle size={56} className="mx-auto" /><div className="mt-2 font-semibold">{fallback}</div><div className="text-xs text-leaf-100">{t("এই পাঠের ভিডিও এখনও যোগ করা হয়নি", "No video has been added to this lesson yet")}</div></div>
    </div>
  );
}

export default function LiveLearn() {
  const { t, n } = useLang();
  const { data, error, reload } = useApi("/courses");
  const [cat, setCat] = useState(0);
  const [openId, setOpenId] = useState(null);
  const [lesson, setLesson] = useState(0);
  const [failed, setFailed] = useState(null);
  const all = data?.courses ?? [];
  const list = all.filter((c) => cat === 0 || c.cat === cat);
  const open = all.find((c) => c.id === openId);

  const finish = async (c, i) => {
    setFailed(null);
    try { await api(`/courses/${c.id}/lessons/${i + 1}/complete`, { method: "POST" }); if (i + 1 < c.lessons) setLesson(i + 1); } catch (e) { setFailed(e.message); }
    reload();
  };

  return (
    <>
      <PageTitle title={["কৃষি শিক্ষা", "E-learning"]} sub={["বাংলায় ছোট কোর্স। আপনার অগ্রগতি সংরক্ষিত থাকে", "Short Bangla courses. Your progress is saved"]}>
        <div className="card flex items-center gap-3 px-4 py-3"><Award className="text-paddy-600" /><div className="text-sm"><b>{n(data?.certificates ?? 0)}</b> {t("টি সার্টিফিকেট অর্জিত", "certificates earned")}</div></div>
      </PageTitle>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
      <div className="mb-5 flex flex-wrap gap-2">
        {courseCats.map((c, i) => <button key={c[1]} onClick={() => setCat(i)} className={`chip px-3 py-1.5 text-sm ${cat === i ? "bg-leaf-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{t(c)}</button>)}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c) => (
          <button key={c.id} onClick={() => { setOpenId(c.id); setLesson(Math.min(c.lessons_done, c.lessons - 1)); setFailed(null); }} className="card group overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="relative grid h-36 place-items-center bg-gradient-to-br from-leaf-700 to-leaf-500 text-6xl">
              {c.emoji}<PlayCircle className="absolute bottom-3 right-3 text-white/90 transition group-hover:scale-110" size={34} />
              <span className="chip absolute left-3 top-3 bg-white/90 text-leaf-700">{t(c.level_bn, c.level_en)}</span>
            </div>
            <div className="p-4">
              <b className="line-clamp-2">{t(c.title_bn, c.title_en)}</b>
              <div className="mt-1 text-sm text-slate-500">{t(c.by_bn, c.by_en)}</div>
              <div className="mt-2 flex gap-3 text-xs text-slate-500"><span className="flex items-center gap-1"><PlayCircle size={13} /> {n(c.lessons)} {t("পাঠ", "lessons")}</span><span className="flex items-center gap-1"><Clock size={13} /> {n(c.mins)} {t("মিনিট", "min")}</span><span className="flex items-center gap-1"><Users size={13} /> {n(c.enrolled)}</span></div>
              <div className="mt-3 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-paddy-400" style={{ width: `${c.progress}%` }} /></div>
              <div className="mt-1 text-xs text-slate-500">{c.completed ? t("সম্পন্ন ✓", "Completed ✓") : c.progress ? `${n(c.progress)}% ${t("সম্পন্ন", "done")}` : t("শুরু করুন", "Start course")}</div>
            </div>
          </button>
        ))}
      </div>
      {open && (
        <Modal wide onClose={() => setOpenId(null)}>
          <h3 className="pr-8 text-xl font-bold">{open.emoji} {t(open.title_bn, open.title_en)}</h3>
          <Player video={open.videos?.[lesson]} fallback={t(lessonList[lesson])} />
          {failed && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed}</p>}
          {open.completed
            ? <p className="mt-3 rounded-xl bg-leaf-50 p-3 text-sm font-semibold text-leaf-700"><Award size={16} className="mr-1 inline" />{t("কোর্স সম্পন্ন, সার্টিফিকেট অর্জিত!", "Course complete, certificate earned!")}</p>
            : lesson === open.lessons_done && <button onClick={() => finish(open, lesson)} className="btn-primary mt-3">{t("পাঠ সম্পন্ন করুন", "Mark lesson done")}</button>}
          <ol className="mt-4 divide-y">
            {Array.from({ length: open.lessons }, (_, i) => lessonList[i] ?? [`পাঠ ${i + 1}`, `Lesson ${i + 1}`]).map((l, i) => {
              const unlocked = i <= open.lessons_done;
              return (
                <li key={l[1]}><button disabled={!unlocked} onClick={() => setLesson(i)} className={`flex w-full items-center gap-3 py-2.5 text-left ${lesson === i ? "font-semibold text-leaf-700" : unlocked ? "" : "text-slate-400"}`}>
                  {i < open.lessons_done ? <CheckCircle2 size={18} className="text-leaf-600" /> : unlocked ? <PlayCircle size={18} /> : <Lock size={18} />}
                  {n(i + 1)}. {open.videos?.[i]?.title ?? t(l)}
                </button></li>
              );
            })}
          </ol>
        </Modal>
      )}
    </>
  );
}
