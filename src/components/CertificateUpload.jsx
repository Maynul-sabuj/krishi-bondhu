import { useRef, useState } from "react";
import { FileCheck2, Upload } from "lucide-react";
import { api, openFile, useApi } from "../api";
import { useLang } from "../i18n";
import { readCertificate } from "../imageUtil";

// An expert uploads (or replaces) a certificate. Admins look at it before verifying the expert.
export default function CertificateUpload({ userId }) {
  const { t } = useLang();
  const { data, reload } = useApi("/certificate/me");
  const ref = useRef();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true); setMsg(null);
    try {
      await api("/certificate/me", { method: "PUT", body: { file: await readCertificate(f) } });
      setMsg({ ok: true, text: t("সার্টিফিকেট জমা হয়েছে। অ্যাডমিন যাচাই করবেন।", "Certificate uploaded. An admin will review it.") });
      reload();
    } catch (err) {
      setMsg({ ok: false, text: err.message === "big" ? t("ফাইল বড় (সর্বোচ্চ ৩ MB)।", "That file is too large (3 MB at most).") : err.message });
    } finally { setBusy(false); }
  };
  const view = () => openFile(`/certificate/${userId}/file`).catch((err) => setMsg({ ok: false, text: err.message }));
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
      <div className="flex items-start gap-3">
        <FileCheck2 className={data?.uploaded ? "text-leaf-600" : "text-slate-400"} />
        <div>
          <b>{t("যোগ্যতার সার্টিফিকেট", "Qualification certificate")}</b>
          <div className="text-sm text-slate-500">{data?.uploaded ? t("জমা দেওয়া হয়েছে", "Uploaded") : t("এখনও জমা দেওয়া হয়নি। যাচাইয়ের জন্য ছবি বা PDF দিন।", "Not uploaded yet. Add a photo or PDF so an admin can verify you.")}</div>
        </div>
      </div>
      <div className="flex gap-2">
        {data?.uploaded && <button type="button" onClick={view} className="btn-ghost py-1.5 text-sm">{t("দেখুন", "View")}</button>}
        <input ref={ref} type="file" accept="image/*,application/pdf" hidden onChange={pick} data-testid="cert-input" />
        <button type="button" disabled={busy} onClick={() => ref.current.click()} className="btn-primary py-1.5 text-sm"><Upload size={15} className="mr-1 inline" />{data?.uploaded ? t("বদলান", "Replace") : t("আপলোড", "Upload")}</button>
      </div>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`w-full rounded-xl p-2 text-sm ${msg.ok ? "bg-leaf-50 text-leaf-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}
    </div>
  );
}
