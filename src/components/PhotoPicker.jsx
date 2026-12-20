import { useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { useLang } from "../i18n";
import { shrinkPhoto } from "../imageUtil";

// A photo field. `onChange` gets a data URL (or null when removed). Optional: the form works without a photo.
export default function PhotoPicker({ value, onChange, label }) {
  const { t } = useLang();
  const ref = useRef();
  const [error, setError] = useState(null);
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setError(null);
    try { onChange(await shrinkPhoto(f)); } catch { setError(t("ছবিটি পড়া যায়নি। অন্য ছবি দিন।", "Could not read that photo. Try another.")); }
  };
  return (
    <div>
      <span className="text-sm font-semibold">{label ?? t("পণ্যের ছবি", "Product photo")} <span className="font-normal text-slate-400">({t("ঐচ্ছিক", "optional")})</span></span>
      <input ref={ref} type="file" accept="image/*" hidden onChange={pick} data-testid="photo-input" />
      {value ? (
        <div className="relative mt-1 inline-block">
          <img src={value} alt={t("নির্বাচিত ছবি", "Selected photo")} className="h-32 w-44 rounded-xl object-cover ring-1 ring-slate-200" />
          <button type="button" onClick={() => onChange(null)} aria-label={t("ছবি সরান", "Remove photo")} className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-white text-slate-600 shadow ring-1 ring-slate-200"><X size={15} /></button>
        </div>
      ) : (
        <button type="button" onClick={() => ref.current.click()} className="mt-1 grid w-full place-items-center rounded-xl border-2 border-dashed border-slate-300 p-5 text-center text-slate-500 hover:bg-slate-50">
          <Camera /><span className="mt-1 text-sm">{t("ছবি তুলুন বা বেছে নিন", "Take or choose a photo")}</span>
        </button>
      )}
      {error && <p role="alert" className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
