import { useState } from "react";
import { photos, photoSources } from "../photos";
import { useLang } from "../i18n";
import { FarmScene } from "./Art";

// Tries the local copy, then the Pexels CDN, then shows `fallback` (an SVG illustration).
export default function Photo({ name, className = "", fallback = null, w }) {
  const { t } = useLang();
  const srcs = photoSources(name, w);
  const [i, setI] = useState(0);
  if (i >= srcs.length) return fallback;
  return <img src={srcs[i]} alt={t(photos[name].alt)} onError={() => setI(i + 1)} className={className} loading="lazy" decoding="async" />;
}

// Full-bleed photo background with a readable dark overlay; falls back to the SVG farm scene.
export function PhotoBg({ name, sceneClass = "h-[260px] md:h-[340px]", overlay = "bg-gradient-to-r from-leaf-900/90 via-leaf-900/55 to-leaf-900/10" }) {
  const [failed, setFailed] = useState(false);
  const Fallback = () => { if (!failed) queueMicrotask(() => setFailed(true)); return <FarmScene className={`pointer-events-none absolute inset-x-0 bottom-0 w-full ${sceneClass}`} />; };
  return (
    <>
      <Photo name={name} className="absolute inset-0 h-full w-full object-cover" fallback={<Fallback />} />
      {!failed && <div className={`pointer-events-none absolute inset-0 ${overlay}`} />}
      {!failed && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/40 to-transparent" />}
    </>
  );
}
