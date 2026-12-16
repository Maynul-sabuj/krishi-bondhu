import { useState } from "react";
import { MapPin, MessageCircle, Phone, Video, CheckCircle2, Clock } from "lucide-react";
import { PageTitle } from "../components/Layout";
import { Modal, Rating, Field, inputCls } from "../components/ui";
import { expertList } from "../data2";
import { useLang } from "../i18n";
import { liveUser } from "../api";
import LiveExperts from "../components/LiveExperts";

export default function Experts() {
  return liveUser("farmer") ? <LiveExperts /> : <SampleExperts />;
}

function SampleExperts() {
  const { t, n, tk } = useLang();
  const [pick, setPick] = useState(null);
  const [mode, setMode] = useState("call");
  const [done, setDone] = useState(false);
  const close = () => { setPick(null); setDone(false); setMode("call"); };
  return (
    <>
      <PageTitle title={["বিশেষজ্ঞ পরামর্শ", "Expert advice"]} sub={["কৃষিবিদ, রোগতত্ত্ববিদ ও DAE কর্মকর্তার সাথে কল বা চ্যাট", "Call or chat with agronomists, plant doctors and DAE officers"]} />
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {expertList.map((e) => (
          <div key={e.id} className="card p-5">
            <div className="flex items-start gap-3">
              <div className="relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-leaf-50 text-4xl">{e.emoji}<span className={`absolute -right-1 -top-1 h-4 w-4 rounded-full border-2 border-white ${e.online ? "bg-leaf-500" : "bg-slate-300"}`} /></div>
              <div className="min-w-0"><b className="block">{t(e.name)}</b><div className="text-sm text-slate-500">{t(e.role)}</div><div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500"><MapPin size={12} /> {t(e.place)} · {n(e.exp)} {t("বছর", "yrs")}</div></div>
            </div>
            <div className="mt-3 flex items-center justify-between"><span className="chip bg-paddy-100 text-soil-700">{t(e.field)}</span><Rating value={e.rating} n={n} /></div>
            <div className="mt-3 flex items-center justify-between text-sm"><span className="flex items-center gap-1 text-slate-500"><Clock size={13} /> {t("উত্তর", "Replies in")} {t(e.reply)}</span><b className="text-leaf-700">{e.fee ? tk(e.fee) : t("বিনামূল্যে", "Free")}</b></div>
            <button onClick={() => setPick(e)} className="btn-primary mt-4 w-full">{t("পরামর্শ নিন", "Get advice")}</button>
          </div>
        ))}
      </div>
      {pick && (
        <Modal onClose={close}>
          {done ? (
            <div className="text-center"><CheckCircle2 className="mx-auto text-leaf-600" size={48} /><h3 className="mt-2 text-xl font-bold">{t("অনুরোধ নিশ্চিত", "Request confirmed")}</h3><p className="text-sm text-slate-500">{t(`${pick.name[0]} ${pick.reply[0]}-এর মধ্যে যোগাযোগ করবেন।`, `${pick.name[1]} will reach you within ${pick.reply[1]}.`)}</p><button className="btn-primary mt-4 w-full" onClick={close}>{t("ঠিক আছে", "OK")}</button></div>
          ) : (
            <div className="space-y-4">
              <h3 className="text-xl font-bold">{pick.emoji} {t(pick.name)}</h3>
              <div className="grid grid-cols-3 gap-2">
                {[["call", Phone, ["ফোন কল", "Phone call"]], ["video", Video, ["ভিডিও কল", "Video call"]], ["chat", MessageCircle, ["চ্যাট", "Chat"]]].map(([k, I, l]) => (
                  <button key={k} onClick={() => setMode(k)} className={`rounded-xl border p-3 text-center text-sm ${mode === k ? "border-leaf-600 bg-leaf-50 text-leaf-700" : "border-slate-200"}`}><I className="mx-auto" size={20} />{t(l)}</button>
                ))}
              </div>
              <Field label={t("সমস্যা লিখুন", "Describe the problem")}><textarea rows={3} className={inputCls} defaultValue={t("টমেটো পাতায় বাদামি দাগ, ৩ দিন ধরে বাড়ছে।", "Brown spots on tomato leaves, spreading for 3 days.")} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" defaultChecked /> {t("ফসল ডাক্তারের শেষ স্ক্যান সংযুক্ত করুন", "Attach my last crop doctor scan")}</label>
              <button className="btn-primary w-full" onClick={() => setDone(true)}>{pick.fee ? t(`${tk(pick.fee)} bKash-এ দিয়ে নিশ্চিত করুন`, `Pay ${tk(pick.fee)} by bKash and confirm`) : t("নিশ্চিত করুন", "Confirm")}</button>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
