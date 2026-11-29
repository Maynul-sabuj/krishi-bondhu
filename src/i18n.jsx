import { createContext, useContext, useEffect, useState } from "react";

// Simple Bangla/English switch. Text is written as t("বাংলা", "English") or t(["বাংলা", "English"]).
const LangCtx = createContext({ lang: "bn", setLang: () => {} });

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem("kd-lang") || "bn"; } catch { return "bn"; }
  });
  useEffect(() => {
    try { localStorage.setItem("kd-lang", lang); } catch { /* storage unavailable */ }
    document.documentElement.lang = lang;
  }, [lang]);
  return <LangCtx.Provider value={{ lang, setLang }}>{children}</LangCtx.Provider>;
}

export function useLang() {
  const { lang, setLang } = useContext(LangCtx);
  const bn = lang === "bn";
  const t = (a, b) => (Array.isArray(a) ? (bn ? a[0] : a[1]) : b === undefined ? a : bn ? a : b);
  const n = (x) => Number(x).toLocaleString(bn ? "bn-BD" : "en-IN");
  const tk = (x) => `৳${n(x)}`;
  return { lang, setLang, t, n, tk };
}

export function LangToggle({ dark }) {
  const { lang, setLang } = useLang();
  return (
    <div role="group" aria-label="Language" className={`inline-flex rounded-full p-0.5 text-sm font-semibold ${dark ? "bg-white/15" : "bg-slate-100"}`}>
      {[["bn", "বাংলা"], ["en", "English"]].map(([k, l]) => (
        <button key={k} type="button" onClick={() => setLang(k)} aria-pressed={lang === k}
          className={`rounded-full px-3 py-1 transition ${lang === k ? "bg-leaf-600 text-white shadow" : dark ? "text-white" : "text-slate-600"}`}>{l}</button>
      ))}
    </div>
  );
}
