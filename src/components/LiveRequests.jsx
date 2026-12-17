// Farmer side of requests: open buyer requests, and offering stock from one of your listings.
import { useState } from "react";
import { api, getSession, useApi } from "../api";
import { cropLabel } from "../crops";
import { useLang } from "../i18n";
import { Modal, inputCls } from "./ui";

export default function LiveRequests() {
  const { t, n, tk } = useLang();
  const { data, error, reload } = useApi("/requests");
  const listings = useApi("/listings");
  const me = getSession()?.user.id;
  const [open, setOpen] = useState(null);
  const [pick, setPick] = useState("");
  const [qty, setQty] = useState("");
  const [failed, setFailed] = useState(null);

  const mine = (q) => (listings.data?.listings ?? []).filter((l) => l.farmer_id === me && l.crop_en.toLowerCase() === q.crop_en.toLowerCase() && l.unit === q.unit && l.available > 0);
  const start = (q) => { const m = mine(q); setOpen(q); setFailed(null); setPick(m[0]?.id ?? ""); setQty(m[0] ? Math.min(q.qty, m[0].available) : ""); };
  const send = async () => {
    setFailed(null);
    try {
      await api(`/requests/${open.id}/offers`, { method: "POST", body: { listing_id: Number(pick), qty: Number(qty) } });
      setOpen(null);
    } catch (e) { setFailed(e.message); }
    reload();
  };
  const choices = open ? mine(open) : [];

  return (
    <>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{error}</p>}
      {data && data.requests.length === 0 && <p className="card p-5 text-slate-500">{t("এখন কোনো খোলা অনুরোধ নেই।", "No open buyer requests right now.")}</p>}
      <div className="grid gap-4 md:grid-cols-3">
        {data?.requests.map((q) => (
          <div key={q.id} className="card p-5">
            <div className="text-lg font-bold">{t(cropLabel(q.crop_en))} · {n(q.qty)} {t("কেজি", "kg")}</div>
            <div className="text-sm text-slate-500">{q.buyer_name}</div>
            <div className="mt-3 flex justify-between text-sm"><span>{t("প্রস্তাবিত দাম", "Offered price")}</span><b className="text-leaf-700">{tk(q.offer_price)}/{t("কেজি", "kg")}</b></div>
            {q.needed_by && <div className="flex justify-between text-sm"><span>{t("ডেলিভারি", "Needed by")}</span><b>{q.needed_by}</b></div>}
            {q.my_offer?.status === "pending"
              ? <div className="btn mt-4 w-full bg-leaf-100 text-leaf-700">{t("অফার পাঠানো হয়েছে ✓", "Offer sent ✓")}</div>
              : <button onClick={() => start(q)} className="btn-primary mt-4 w-full">{t("অফার দিন", "Make offer")}</button>}
          </div>
        ))}
      </div>
      {open && (
        <Modal onClose={() => setOpen(null)}>
          <h3 className="pr-8 text-lg font-bold">{t("অফার দিন", "Make an offer")}: {t(cropLabel(open.crop_en))}</h3>
          <p className="mt-1 text-sm text-slate-500">{t(`${open.buyer_name} ${tk(open.offer_price)}/কেজি দামে চান। দাম বদলানো যায় না।`, `${open.buyer_name} wants it at ${tk(open.offer_price)}/kg. The price is fixed.`)}</p>
          {choices.length === 0 ? (
            <p className="mt-4 rounded-xl bg-paddy-100 p-3 text-sm text-soil-700">{t("এই ফসলের কোনো সক্রিয় তালিকা আপনার নেই। আগে বাজার থেকে তালিকা দিন।", "You have no active listing with stock for this crop. Add one in Sell crops first.")}</p>
          ) : (
            <div className="mt-4 space-y-3">
              <label className="block text-sm font-semibold">{t("আপনার তালিকা", "Your listing")}
                <select className={`${inputCls} mt-1 font-normal`} value={pick} onChange={(e) => { setPick(e.target.value); const l = choices.find((c) => String(c.id) === e.target.value); setQty(Math.min(open.qty, l.available)); }}>
                  {choices.map((l) => <option key={l.id} value={l.id}>{l.crop_en} · {t("গ্রেড", "Grade")} {l.grade} · {n(l.available)} {t("কেজি বাকি", "kg left")}</option>)}
                </select></label>
              <label className="block text-sm font-semibold">{t("পরিমাণ (কেজি)", "Quantity (kg)")}<input type="number" min="1" max={open.qty} className={`${inputCls} mt-1 font-normal`} value={qty} onChange={(e) => setQty(e.target.value)} /></label>
              {failed && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed}</p>}
              <button onClick={send} className="btn-primary w-full">{t("অফার পাঠান", "Send offer")}</button>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
