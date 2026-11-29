import { X, Star } from "lucide-react";

export function Modal({ onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className={`card relative max-h-[90vh] w-full overflow-y-auto p-6 ${wide ? "max-w-2xl" : "max-w-md"}`} onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute right-4 top-4 rounded-full p-1 hover:bg-slate-100" aria-label="Close"><X size={20} /></button>
        {children}
      </div>
    </div>
  );
}

export function Rating({ value, n }) {
  return <span className="inline-flex items-center gap-1 text-sm font-semibold text-paddy-600"><Star size={14} className="fill-paddy-400 text-paddy-400" />{n ? n(value) : value}</span>;
}

export function Field({ label, children }) {
  return <label className="block"><span className="text-sm font-semibold">{label}</span><div className="mt-1">{children}</div></label>;
}

export const inputCls = "w-full rounded-xl border border-slate-300 p-2.5";
