import { useState } from "react";
import { BadgeCheck, Clock } from "lucide-react";
import { api, liveUser, useApi } from "../api";
import { useLang } from "../i18n";
import { RoleHeader } from "../components/Layout";
import { Link } from "react-router-dom";

// Admin screen: verify the experts who signed up themselves. Needs the backend and an admin login.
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
              </div>
              {e.verified
                ? <button onClick={() => decide(e.id, false)} className="btn-ghost py-1 text-sm"><BadgeCheck size={15} className="mr-1 inline" />{t("প্রত্যাহার", "Remove")}</button>
                : <button onClick={() => decide(e.id, true)} className="btn-primary py-1 text-sm"><Clock size={15} className="mr-1 inline" />{t("যাচাই করুন", "Verify")}</button>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
