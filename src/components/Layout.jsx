import { NavLink, Outlet, Link } from "react-router-dom";
import { useState } from "react";
import { LayoutDashboard, Store, Landmark, Target, Menu, X, Sprout, Bell, Gavel, Users, Warehouse, GraduationCap, UserRound, Bot, MessagesSquare, CircleUser, LogOut } from "lucide-react";
import { farmer } from "../data";
import { liveUser } from "../api";
import NotificationBell from "./NotificationBell";
import { useLang, LangToggle } from "../i18n";

const nav = [
  { group: ["প্রধান", "Main"], items: [
    { to: "/app", label: ["ড্যাশবোর্ড", "Dashboard"], icon: LayoutDashboard, end: true },
    { to: "/app/doctor", label: ["ফসল ডাক্তার ও AI", "Crop doctor & AI"], icon: Bot },
  ] },
  { group: ["বিক্রি", "Sell"], items: [
    { to: "/app/market", label: ["সরাসরি বাজার", "Direct market"], icon: Store },
    { to: "/app/auctions", label: ["নিলাম", "Auctions"], icon: Gavel },
    { to: "/app/warehouse", label: ["গুদাম", "Storage"], icon: Warehouse },
  ] },
  { group: ["অর্থ ও সেবা", "Money and services"], items: [
    { to: "/app/credit", label: ["কৃষি ক্রেডিট", "Credit & loans"], icon: Landmark },
    { to: "/app/labour", label: ["শ্রমিক ভাড়া", "Hire labour"], icon: Users },
  ] },
  { group: ["শিখুন ও সাহায্য", "Learn and help"], items: [
    { to: "/app/experts", label: ["বিশেষজ্ঞ", "Experts"], icon: UserRound },
    { to: "/app/learn", label: ["কোর্স", "Courses"], icon: GraduationCap },
    { to: "/app/community", label: ["কমিউনিটি", "Community"], icon: MessagesSquare },
  ] },
  { group: ["আমার", "Me"], items: [
    { to: "/app/profile", label: ["প্রোফাইল", "Profile"], icon: CircleUser },
    { to: "/app/impact", label: ["SDG প্রভাব", "SDG 2.3 impact"], icon: Target },
  ] },
];

export function Logo({ light }) {
  const { t } = useLang();
  return (
    <Link to="/" className="flex items-center gap-2">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-leaf-600 text-paddy-100"><Sprout size={20} /></span>
      <span className={`text-lg font-bold leading-none ${light ? "text-white" : "text-leaf-900"}`}>{t("কৃষি বন্ধু", "Krishi Bondhu")}</span>
    </Link>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { t } = useLang();
  const user = liveUser("farmer");
  const who = user ? [user.name, user.name] : farmer.name;
  const where = user ? [user.district ?? "", user.district ?? ""] : farmer.village;
  return (
    <div className="min-h-screen">
      <div className="flex">
        <aside className={`fixed inset-y-0 left-0 z-30 w-64 shrink-0 transform bg-gradient-to-b from-leaf-900 via-leaf-900 to-leaf-700 flex flex-col p-5 text-white transition md:sticky md:top-0 md:h-screen md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex items-center justify-between"><Logo light /><button className="md:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button></div>
          <nav className="-mx-2 mt-6 flex-1 space-y-4 overflow-y-auto px-2">
            {nav.map(({ group, items }) => (
              <div key={group[1]}>
                <div className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-leaf-100/60">{t(group)}</div>
                {items.map(({ to, label, icon: Icon, end }) => (
                  <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
                    className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2 ${isActive ? "bg-leaf-600 text-white" : "text-leaf-100 hover:bg-white/10"}`}>
                    <Icon size={18} /><span>{t(label)}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
          <Link to="/app/profile" onClick={() => setOpen(false)} className="mt-4 block rounded-xl bg-white/10 p-3 text-sm hover:bg-white/15">
            <div className="font-semibold">{t(who)}</div>
            <div className="text-xs text-leaf-100">{t(where)}</div>
          </Link>
          <Link to="/login" onClick={() => setOpen(false)} className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-leaf-100 hover:bg-white/10"><LogOut size={16} /> {t("লগআউট", "Log out")}</Link>
        </aside>
        {open && <div className="fixed inset-0 z-20 bg-black/30 md:hidden" onClick={() => setOpen(false)} />}
        <main className="min-w-0 flex-1">
          <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-leaf-100 bg-white/80 px-4 py-3 backdrop-blur md:px-8">
            <button className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
            <div className="hidden text-sm text-slate-500 md:block">{t("আসসালামু আলাইকুম", "Welcome")}, <b className="text-slate-800">{t(who)}</b></div>
            <div className="flex items-center gap-2 sm:gap-3">
              <LangToggle />
              <span className="chip hidden bg-leaf-100 text-leaf-700 sm:inline-flex">{t("কৃষক", "Farmer")}</span>
              {user ? <NotificationBell /> : <button className="relative rounded-full p-2 hover:bg-slate-100" aria-label="Notifications"><Bell size={18} /><span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" /></button>}
              <Link to="/login" className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50" aria-label="Log out"><LogOut size={15} /><span className="hidden sm:inline">{t("লগআউট", "Log out")}</span></Link>
            </div>
          </header>
          <div className="mx-auto max-w-6xl p-4 md:p-8"><Outlet /></div>
        </main>
      </div>
    </div>
  );
}

export function PageTitle({ title, sub, children }) {
  const { t } = useLang();
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-leaf-900 md:text-3xl">{t(title)}</h1>{sub && <p className="text-slate-500">{t(sub)}</p>}</div>
      {children}
    </div>
  );
}

export function RoleHeader({ chip, chipCls = "bg-blue-50 text-blue-700" }) {
  const { t } = useLang();
  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-5 py-3">
      <Logo />
      <div className="flex flex-wrap items-center gap-3"><LangToggle /><NotificationBell /><span className={`chip ${chipCls}`}>{t(chip)}</span><Link to="/login" className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"><LogOut size={15} /> {t("লগআউট", "Log out")}</Link></div>
    </header>
  );
}
