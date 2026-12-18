// bKash-style checkout (simulated): number -> one-time code + PIN -> receipt.
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { api, getSession } from "../api";
import { useLang } from "../i18n";
import { Modal, inputCls } from "./ui";

export default function PayModal({ order, onClose, onPaid }) {
  const { t, tk } = useLang();
  const [step, setStep] = useState("number");
  const [phone, setPhone] = useState(getSession()?.user.phone ?? "");
  const [start, setStart] = useState(null);
  const [otp, setOtp] = useState("");
  const [pin, setPin] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [failed, setFailed] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn) => { setFailed(null); setBusy(true); try { await fn(); } catch (e) { setFailed(e.message); } setBusy(false); };
  const begin = (e) => { e.preventDefault(); run(async () => { setStart(await api("/payments", { method: "POST", body: { order_id: order.id, phone } })); setStep("confirm"); }); };
  const confirm = (e) => {
    e.preventDefault();
    run(async () => { const r = await api(`/payments/${start.payment.id}/confirm`, { method: "POST", body: { otp, pin } }); setReceipt(r.payment); setStep("done"); onPaid?.(); });
  };

  return (
    <Modal onClose={onClose}>
      <div className="-mx-6 -mt-6 mb-4 rounded-t-2xl bg-[#e2136e] px-6 py-4 text-white"><div className="text-lg font-bold">bKash</div><div className="text-xs opacity-90">{t("ডেমো চেকআউট: আসল টাকা কাটা হয় না", "Demo checkout: no real money moves")}</div></div>
      <div className="mb-3 flex justify-between text-sm"><span>KB-{order.id}</span><b>{tk(order.amount)}</b></div>

      {step === "number" && (
        <form onSubmit={begin} className="space-y-3">
          <label className="block text-sm font-semibold">{t("আপনার বিকাশ নম্বর", "Your bKash number")}<input required inputMode="numeric" className={`${inputCls} mt-1 font-normal`} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" /></label>
          {failed && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed}</p>}
          <button disabled={busy} className="btn-primary w-full">{t("এগিয়ে যান", "Continue")}</button>
        </form>
      )}

      {step === "confirm" && (
        <form onSubmit={confirm} className="space-y-3">
          <p className="rounded-xl bg-paddy-100 p-3 text-sm text-soil-700">{t(`ডেমো: এসএমএস এখনও নেই। আপনার কোড ${start.demo.otp}, পিন ${start.demo.pin}।`, `Demo: there is no SMS yet. Your code is ${start.demo.otp} and the PIN is ${start.demo.pin}.`)}</p>
          <label className="block text-sm font-semibold">{t("ভেরিফিকেশন কোড", "Verification code")}<input required inputMode="numeric" maxLength={6} className={`${inputCls} mt-1 font-normal`} value={otp} onChange={(e) => setOtp(e.target.value)} /></label>
          <label className="block text-sm font-semibold">{t("বিকাশ পিন", "bKash PIN")}<input required type="password" inputMode="numeric" maxLength={5} className={`${inputCls} mt-1 font-normal`} value={pin} onChange={(e) => setPin(e.target.value)} /></label>
          {failed && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{failed}</p>}
          <button disabled={busy} className="btn-primary w-full">{t("পেমেন্ট নিশ্চিত করুন", "Confirm payment")}</button>
        </form>
      )}

      {step === "done" && receipt && (
        <div className="space-y-3 text-center">
          <CheckCircle2 size={44} className="mx-auto text-leaf-600" />
          <div className="font-bold">{t("পেমেন্ট সম্পন্ন", "Payment successful")}</div>
          <div className="rounded-xl bg-slate-50 p-3 text-left text-sm">
            <div className="flex justify-between"><span>{t("ট্রানজেকশন আইডি", "Transaction ID")}</span><b>{receipt.trx_id}</b></div>
            <div className="flex justify-between"><span>{t("বিকাশ নম্বর", "bKash number")}</span><b>{receipt.msisdn}</b></div>
          </div>
          <p className="text-xs text-slate-500">{t("টাকা এসক্রোতে আছে। ডেলিভারি নিশ্চিত করলে কৃষক পাবেন।", "Your money is held in escrow. The farmer is paid when you confirm delivery.")}</p>
          <button onClick={onClose} className="btn-primary w-full">{t("ঠিক আছে", "Done")}</button>
        </div>
      )}
    </Modal>
  );
}
