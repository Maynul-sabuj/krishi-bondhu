// Bell with unread count and a dropdown of recent notifications. Shown only when signed in to the backend.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { api, apiConfigured, getSession } from "../api";
import { useLang } from "../i18n";

const ORDER = {
  paid_escrow: ["পেমেন্ট এসক্রোতে জমা হয়েছে", "payment is in escrow"],
  in_transit: ["পাঠানো হয়েছে", "has been shipped"],
  delivered: ["পৌঁছে গেছে", "has been delivered"],
  released: ["সম্পন্ন হয়েছে", "is complete"],
  cancelled: ["বাতিল হয়েছে", "was cancelled"],
};
const HIRE = { accepted: ["গ্রহণ করেছেন", "accepted"], declined: ["প্রত্যাখ্যান করেছেন", "declined"], cancelled: ["বাতিল করেছেন", "cancelled"], completed: ["কাজ সম্পন্ন করেছেন", "marked it done"] };

// kind -> [text(t, n, tk, params), where to go for each role]
function describe(k, p, { t, n, tk }) {
  switch (k) {
    case "order_new": return t(`নতুন অর্ডার: ${p.crop_bn}`, `New order for ${p.crop}`);
    case "order_update": return t(`অর্ডার KB-${n(p.id)}: ${ORDER[p.status]?.[0] ?? p.status}`, `Order KB-${p.id}: ${ORDER[p.status]?.[1] ?? p.status}`);
    case "auction_bid": return t(`আপনার ${p.crop_bn} নিলামে নতুন বিড ${tk(p.amount)}`, `New bid of ${tk(p.amount)} on your ${p.crop} auction`);
    case "auction_outbid": return t(`${p.crop_bn} নিলামে কেউ বেশি বিড করেছে: ${tk(p.amount)}`, `You were outbid on ${p.crop}: ${tk(p.amount)}`);
    case "auction_sold": return t(`আপনার ${p.crop_bn} নিলামে বিক্রি হয়েছে`, `Your ${p.crop} auction sold`);
    case "auction_won": return t(`আপনি ${p.crop_bn} নিলাম জিতেছেন। অর্ডার থেকে পেমেন্ট করুন`, `You won the ${p.crop} auction. Pay from My orders`);
    case "auction_unsold": return t(`আপনার ${p.crop_bn} নিলামে সর্বনিম্ন দাম পূরণ হয়নি`, `Your ${p.crop} auction ended below the reserve`);
    case "loan_new": return t(`${p.name} ${tk(p.amount)} ঋণের আবেদন করেছেন`, `${p.name} applied for a ${tk(p.amount)} loan`);
    case "loan_decided": return t(`আপনার ${tk(p.amount)} ঋণের আবেদন ${p.status === "approved" ? "অনুমোদিত হয়েছে" : "বাতিল হয়েছে"}`, `Your ${tk(p.amount)} loan application was ${p.status}`);
    case "hire_new": return t(`${p.name} আপনাকে ${n(p.days)} দিনের কাজের অনুরোধ পাঠিয়েছেন`, `${p.name} sent you a ${p.days}-day job request`);
    case "hire_update": return t(`${p.name} কাজের অনুরোধ ${HIRE[p.status]?.[0] ?? p.status}`, `${p.name} ${HIRE[p.status]?.[1] ?? p.status} the job request`);
    case "ask_new": return t(`${p.name} ${p.crop} নিয়ে প্রশ্ন করেছেন`, `${p.name} asked about ${p.crop}`);
    case "ask_reply": return t(`${p.name} আপনার ${p.crop} প্রশ্নের উত্তর দিয়েছেন`, `${p.name} answered your question about ${p.crop}`);
    case "expert_verified": return t("আপনার বিশেষজ্ঞ প্রোফাইল যাচাই হয়েছে। কৃষকেরা এখন আপনাকে প্রশ্ন করতে পারবেন", "Your expert profile is verified. Farmers can now ask you questions");
    case "expert_revoked": return t("আপনার বিশেষজ্ঞ যাচাই প্রত্যাহার করা হয়েছে", "Your expert verification was removed");
    case "post_reply": return t(`${p.name} আপনার পোস্টে উত্তর দিয়েছেন`, `${p.name} replied to your post`);
    default: return k;
  }
}

const FARMER_LINK = { order_new: "/app/market", order_update: "/app/market", auction_bid: "/app/auctions", auction_sold: "/app/auctions", auction_unsold: "/app/auctions", loan_decided: "/app/credit", hire_update: "/app/labour", ask_reply: "/app/experts", post_reply: "/app/community" };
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
