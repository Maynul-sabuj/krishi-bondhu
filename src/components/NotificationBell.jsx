// Bell with unread count and a dropdown of recent notifications. Shown only when signed in to the backend.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { api, apiConfigured, getSession } from "../api";
import { useLang } from "../i18n";
import { describe } from "../notifyText";

const FARMER_LINK = { order_new: "/app/market", order_update: "/app/market", auction_bid: "/app/auctions", auction_sold: "/app/auctions", auction_unsold: "/app/auctions", loan_decided: "/app/credit", hire_update: "/app/labour", ask_reply: "/app/experts", post_reply: "/app/community", offer_accepted: "/app/market", offer_declined: "/app/market" };
const HOME = { farmer: "/app", buyer: "/buyer", worker: "/labour", expert: "/expert", lender: "/lender", admin: "/admin" };
const linkFor = (kind, role) => (role === "farmer" ? FARMER_LINK[kind] : null) ?? HOME[role];

export default function NotificationBell() {
  const lang = useLang();
  const { t, n } = lang;
  const nav = useNavigate();
  const session = apiConfigured ? getSession() : null;
  const [data, setData] = useState({ unread: 0, notifications: [] });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!session) return undefined;
    const load = () => api("/notifications").then(setData, () => {});
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [session?.token]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!session) return null;

  const go = async (item) => {
    setOpen(false);
    if (!item.read) await api(`/notifications/${item.id}/read`, { method: "POST" }).catch(() => {});
    api("/notifications").then(setData, () => {});
    nav(linkFor(item.kind, session.user.role));
  };
  const readAll = async () => {
    await api("/notifications/read-all", { method: "POST" }).catch(() => {});
    api("/notifications").then(setData, () => {});
  };

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="relative rounded-full p-2 hover:bg-slate-100" aria-label={t("বিজ্ঞপ্তি", "Notifications")} aria-expanded={open}>
        <Bell size={18} />
        {data.unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-4 text-white">{n(Math.min(data.unread, 99))}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-80 max-w-[85vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b px-4 py-2.5">
              <b>{t("বিজ্ঞপ্তি", "Notifications")}</b>
              {data.unread > 0 && <button onClick={readAll} className="text-xs font-semibold text-leaf-700">{t("সব পড়া হয়েছে", "Mark all read")}</button>}
            </div>
            <ul className="max-h-96 divide-y overflow-y-auto">
              {data.notifications.length === 0 && <li className="p-4 text-sm text-slate-500">{t("কোনো বিজ্ঞপ্তি নেই।", "Nothing yet.")}</li>}
              {data.notifications.map((item) => (
                <li key={item.id}>
                  <button onClick={() => go(item)} className={`block w-full px-4 py-3 text-left text-sm hover:bg-slate-50 ${item.read ? "text-slate-500" : "font-semibold text-slate-800"}`}>
                    {describe(item.kind, item.params, lang)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
