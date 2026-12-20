import { useEffect, useState } from "react";
import { BadgeCheck, Clock, Trash2, Warehouse } from "lucide-react";
import { api, liveUser, openFile, useApi } from "../api";
import { useLang } from "../i18n";
import { RoleHeader } from "../components/Layout";
import { Link } from "react-router-dom";

// Admin screen: verify the experts who signed up themselves, and list real storage warehouses. Needs the backend and an admin login.
export default function Admin() {
  const user = liveUser("admin");
  return user ? <LiveAdmin user={user} /> : <NeedsLogin />;
}

function NeedsLogin() {
  const { t } = useLang();
  return (
    <div className="min-h-screen">
      <RoleHeader chip={["অ্যাডমিন", "Admin"]} />
      <div className="mx-auto max-w-xl p-8 text-center">
        <p className="card p-6 text-slate-600">{t("অ্যাডমিন স্ক্রিন দেখতে ব্যাকএন্ড চালু করে অ্যাডমিন হিসেবে লগইন করুন।", "To see this screen, run the backend and log in as admin.")}</p>
        <Link to="/login" className="btn-primary mt-4 inline-block">{t("লগইন", "Log in")}</Link>
      </div>
    </div>
  );
}

function LiveAdmin({ user }) {
  const { t, n } = useLang();
  const { data, error, reload } = useApi("/admin/experts");
  const [failed, setFailed] = useState(null);
  const [tab, setTab] = useState("pending");
  const [section, setSection] = useState("experts");
  const all = data?.experts ?? [];
  const shown = all.filter((e) => (tab === "pending" ? !e.verified : e.verified));

  const decide = async (id, verified) => {
    setFailed(null);
    try { await api(`/admin/experts/${id}/verify`, { method: "POST", body: { verified } }); } catch (e) { setFailed(e.message); }
    reload();
  };

  return (
    <div className="min-h-screen">
      <RoleHeader chip={[`অ্যাডমিন: ${user.name}`, `Admin: ${user.name}`]} chipCls="bg-slate-100 text-slate-700" />
      <div className="mx-auto max-w-3xl p-5 md:p-8">
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold sm:grid-cols-4">
          {[["experts", ["বিশেষজ্ঞ", "Experts"]], ["lenders", ["ঋণদাতা", "Lenders"]], ["courses", ["কোর্স", "Courses"]], ["warehouses", ["গুদাম", "Warehouses"]]].map(([k, l]) => (
            <button key={k} onClick={() => setSection(k)} className={`rounded-lg py-2 ${section === k ? "bg-white text-leaf-700 shadow-sm" : "text-slate-500"}`}>{t(l)}</button>
          ))}
        </div>
        {section === "warehouses" ? <Warehouses /> : section === "lenders" ? <Lenders /> : section === "courses" ? <CourseVideos /> : <>
        <h1 className="text-2xl font-bold text-leaf-900 md:text-3xl">{t("বিশেষজ্ঞ যাচাই", "Expert verification")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("যাচাই না হওয়া পর্যন্ত বিশেষজ্ঞ কৃষকদের তালিকায় দেখা যায় না।", "Experts stay hidden from farmers until you verify them.")}</p>
        <div className="mt-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
          {[["pending", ["অপেক্ষমাণ", "Pending"], all.filter((e) => !e.verified).length], ["verified", ["যাচাইকৃত", "Verified"], all.filter((e) => e.verified).length]].map(([k, l, c]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-lg py-2 ${tab === k ? "bg-white text-leaf-700 shadow-sm" : "text-slate-500"}`}>{t(l)} ({n(c)})</button>
          ))}
        </div>
        {(failed || error) && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || error}</p>}
        <div className="mt-4 space-y-3">
          {data && shown.length === 0 && <p className="card p-5 text-slate-500">{tab === "pending" ? t("কেউ অপেক্ষায় নেই।", "Nobody is waiting.") : t("এখনও কেউ যাচাই হয়নি।", "No verified experts yet.")}</p>}
          {shown.map((e) => (
            <div key={e.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
              <div>
                <div className="font-bold">{e.name}</div>
                <div className="text-sm text-slate-500">{e.phone} · {e.district}</div>
                <div className="mt-1 text-sm">{e.field}</div>
                <div className="mt-1 text-sm">
                  {e.has_certificate
                    ? <button onClick={() => openFile(`/certificate/${e.id}/file`).catch((err) => setFailed(err.message))} className="font-semibold text-leaf-700 underline">{t("সার্টিফিকেট দেখুন", "View certificate")}</button>
                    : <span className="text-red-600">{t("সার্টিফিকেট জমা দেননি", "No certificate uploaded")}</span>}
                </div>
              </div>
              {e.verified
                ? <button onClick={() => decide(e.id, false)} className="btn-ghost py-1 text-sm"><BadgeCheck size={15} className="mr-1 inline" />{t("প্রত্যাহার", "Remove")}</button>
                : <button onClick={() => decide(e.id, true)} className="btn-primary py-1 text-sm"><Clock size={15} className="mr-1 inline" />{t("যাচাই করুন", "Verify")}</button>}
            </div>
          ))}
        </div>
        </>}
      </div>
    </div>
  );
}

const BLANK = { name: "", place: "", owner: "", type: "dry", cap: "", per_ton_month: "", feats: "" };

function Warehouses() {
  const { t, n } = useLang();
  const { data, error, reload } = useApi("/admin/warehouses");
  const [f, setF] = useState(BLANK);
  const [failed, setFailed] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const add = async (e) => {
    e.preventDefault();
    setFailed(null);
    try {
      await api("/admin/warehouses", { method: "POST", body: { ...f, cap: Number(f.cap), per_ton_month: Number(f.per_ton_month), feats: f.feats.split(",").map((x) => x.trim()).filter(Boolean) } });
      setF(BLANK);
    } catch (err) { setFailed(err.message); }
    reload();
  };
  const remove = async (w) => {
    if (!window.confirm(t("এই গুদাম মুছবেন?", `Remove ${w.name_en}?`))) return;
    setFailed(null);
    try { await api(`/admin/warehouses/${w.id}`, { method: "DELETE" }); } catch (err) { setFailed(err.message); }
    reload();
  };
  const input = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm";

  return (
    <div>
      <h1 className="text-2xl font-bold text-leaf-900 md:text-3xl">{t("গুদাম তালিকা", "Warehouse list")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("শুধু আসল গুদাম যোগ করুন। কৃষকরা এখানে থেকেই জায়গা বুক করেন।", "Add real storage facilities only. Farmers book space from this list.")}</p>
      <form onSubmit={add} className="card mt-5 grid gap-3 p-5 sm:grid-cols-2">
        <input required className={input} placeholder={t("গুদামের নাম", "Warehouse name")} value={f.name} onChange={set("name")} maxLength={80} />
        <input required className={input} placeholder={t("এলাকা / জেলা", "Place / district")} value={f.place} onChange={set("place")} maxLength={80} />
        <input required className={input} placeholder={t("মালিক", "Owner")} value={f.owner} onChange={set("owner")} maxLength={80} />
        <select className={input} value={f.type} onChange={set("type")}><option value="dry">{t("শুকনো গুদাম", "Dry store")}</option><option value="cold">{t("হিমাগার", "Cold storage")}</option></select>
        <input required type="number" min="1" step="any" className={input} placeholder={t("ধারণক্ষমতা (টন)", "Capacity (tons)")} value={f.cap} onChange={set("cap")} />
        <input required type="number" min="1" step="1" className={input} placeholder={t("ভাড়া (৳ প্রতি টন, মাসে)", "Rent (৳ per ton per month)")} value={f.per_ton_month} onChange={set("per_ton_month")} />
        <input className={`${input} sm:col-span-2`} placeholder={t("সুবিধা, কমা দিয়ে (যেমন: নিরাপত্তা, বিদ্যুৎ)", "Features, comma separated (e.g. Security, Power backup)")} value={f.feats} onChange={set("feats")} />
        <button className="btn-primary sm:col-span-2">{t("গুদাম যোগ করুন", "Add warehouse")}</button>
      </form>
      {(failed || error) && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || error}</p>}
      <div className="mt-4 space-y-3">
        {data && data.warehouses.length === 0 && <p className="card p-5 text-slate-500">{t("এখনও কোনো গুদাম নেই।", "No warehouses yet. Farmers will see an empty list until you add one.")}</p>}
        {data?.warehouses.map((w) => (
          <div key={w.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <div className="font-bold"><Warehouse size={15} className="mr-1 inline" />{w.name_en}</div>
              <div className="text-sm text-slate-500">{w.place_en} · {w.owner_en} · {w.type === "cold" ? t("হিমাগার", "Cold") : t("শুকনো", "Dry")}</div>
              <div className="mt-1 text-sm">{n(w.cap)} {t("টন", "t")} · ৳{n(w.per_ton_month)}/{t("টন/মাস", "t/month")}{w.active_bookings > 0 && <span className="ml-2 text-leaf-700">{n(w.active_bookings)} {t("সক্রিয় বুকিং", "active bookings")}</span>}</div>
            </div>
            <button onClick={() => remove(w)} className="btn-ghost py-1 text-sm text-red-600"><Trash2 size={15} className="mr-1 inline" />{t("মুছুন", "Remove")}</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// Microfinance institutions apply on the login page; nobody sees farmers' credit data until an admin approves here.
function Lenders() {
  const { t, n } = useLang();
  const { data, error, reload } = useApi("/admin/lenders");
  const [failed, setFailed] = useState(null);
  const [note, setNote] = useState({});
  const decide = async (id, approve) => {
    setFailed(null);
    try { await api(`/admin/lenders/${id}/decide`, { method: "POST", body: { approve, note: note[id] } }); } catch (e) { setFailed(e.message); }
    reload();
  };
  const apps = data?.applications ?? [];
  return (
    <>
      <h1 className="text-2xl font-bold text-leaf-900 md:text-3xl">{t("ঋণদাতার আবেদন", "Lender applications")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("অনুমোদন দিলে তারা কৃষকদের ক্রেডিট তথ্য দেখতে পাবে। লাইসেন্স নম্বর যাচাই করে নিন।", "Approved lenders can see farmers' credit data. Check the licence number before you approve.")}</p>
      {(failed || error) && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed || error}</p>}
      <div className="mt-4 space-y-3">
        {data && apps.length === 0 && <p className="card p-5 text-slate-500">{t("কোনো আবেদন নেই।", "No applications yet.")}</p>}
        {apps.map((a) => (
          <div key={a.id} className="card space-y-2 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-bold">{a.org_name}</div>
                <div className="text-sm text-slate-500">{a.contact_name} · {a.phone} · {a.place}</div>
                <div className="mt-1 text-sm">{t("লাইসেন্স", "Licence")}: <b>{a.license_no}</b></div>
              </div>
              <span className={`chip px-2 py-1 text-xs ${a.status === "pending" ? "bg-amber-100 text-amber-800" : a.status === "approved" ? "bg-leaf-100 text-leaf-700" : "bg-red-100 text-red-700"}`}>{a.status === "pending" ? t("অপেক্ষমাণ", "Pending") : a.status === "approved" ? t("অনুমোদিত", "Approved") : t("বাতিল", "Rejected")}</span>
            </div>
            {a.status === "pending" ? (
              <div className="flex flex-wrap items-center gap-2">
                <input value={note[a.id] ?? ""} onChange={(e) => setNote({ ...note, [a.id]: e.target.value })} placeholder={t("নোট (ঐচ্ছিক)", "Note (optional)")} maxLength={300} className="min-w-0 flex-1 rounded-xl border border-slate-300 p-2 text-sm" />
                <button onClick={() => decide(a.id, true)} className="btn-primary py-1 text-sm">{t("অনুমোদন", "Approve")}</button>
                <button onClick={() => decide(a.id, false)} className="btn-ghost py-1 text-sm">{t("বাতিল", "Reject")}</button>
              </div>
            ) : a.note && <div className="text-sm text-slate-500">{t("নোট", "Note")}: {a.note}</div>}
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-400">{t("অপেক্ষমাণ", "Pending")}: {n(data?.pending ?? 0)}</p>
    </>
  );
}

// Attach a video to each lesson of a course. One lesson per line: "Title | https://youtu.be/..." (YouTube or a direct .mp4 link).
function CourseVideos() {
  const { t } = useLang();
  const { data, error, reload } = useApi("/admin/courses");
  const [id, setId] = useState(null);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState(null);
  const courses = data?.courses ?? [];
  useEffect(() => { if (courses.length && id === null) { setId(courses[0].id); setText(courses[0].videos.map((v) => `${v.title} | ${v.kind === "youtube" ? v.src.replace("youtube-nocookie.com/embed/", "youtu.be/") : v.src}`).join("\n")); } }, [courses.length]); // eslint-disable-line
  const cur = courses.find((c) => c.id === id) ?? courses[0];
  const pick = (c) => { setId(c.id); setText(c.videos.map((v) => `${v.title} | ${v.kind === "youtube" ? v.src.replace("youtube-nocookie.com/embed/", "youtu.be/") : v.src}`).join("\n")); setMsg(null); };
  const save = async (e) => {
    e.preventDefault();
    setMsg(null);
    const videos = text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const k = l.lastIndexOf("|"); return { title: k < 0 ? l : l.slice(0, k).trim(), url: k < 0 ? "" : l.slice(k + 1).trim() }; });
    try {
      const r = await api(`/admin/courses/${cur.id}/videos`, { method: "PUT", body: { videos } });
      setMsg({ ok: true, text: t(`সংরক্ষিত। এখন ${r.lessons}টি পাঠ।`, `Saved. The course now has ${r.lessons} lessons.`) });
      reload();
    } catch (err) { setMsg({ ok: false, text: err.message }); }
  };
  return (
    <>
      <h1 className="text-2xl font-bold text-leaf-900 md:text-3xl">{t("কোর্সের ভিডিও", "Course videos")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("প্রতি লাইনে একটি পাঠ: শিরোনাম | YouTube বা .mp4 লিংক। পাঠের সংখ্যা লাইনের সংখ্যার সমান হবে।", "One lesson per line: Title | YouTube or .mp4 link. The number of lessons follows the number of lines.")}</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
      <form onSubmit={save} className="card mt-4 space-y-3 p-5">
        <select value={cur?.id ?? ""} onChange={(e) => pick(courses.find((c) => c.id === Number(e.target.value)))} className="w-full rounded-xl border border-slate-300 p-2.5" aria-label={t("কোর্স", "Course")}>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title_en} ({c.videos.length}/{c.lessons})</option>)}
        </select>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} placeholder={"Seed bed preparation | https://youtu.be/XXXXXXXXXXX\nTransplanting | https://www.youtube.com/watch?v=XXXXXXXXXXX"} className="w-full rounded-xl border border-slate-300 p-2.5 font-mono text-sm" />
        {msg && <p role={msg.ok ? "status" : "alert"} className={`rounded-xl p-3 text-sm ${msg.ok ? "bg-leaf-50 text-leaf-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}
        <button className="btn-primary w-full">{t("সংরক্ষণ করুন", "Save videos")}</button>
      </form>
    </>
  );
}
