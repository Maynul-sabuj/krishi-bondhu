// Farmer credit screen backed by the API: real score, loan application and its status.
import { useState } from "react";
import { api, useApi } from "../api";
import { useLang } from "../i18n";
import { PageTitle } from "./Layout";
import { Field, inputCls } from "./ui";
import ScoreFactors from "./ScoreFactors";
import { LOAN_STATUS } from "../loanStatus";

export default function LiveCredit() {
  const { t, n, tk } = useLang();
  const score = useApi("/credit/score");
  const apps = useApi("/credit/applications");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const c = score.data;
  const pending = apps.data?.applications.some((a) => a.status === "pending");

  const apply = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    setError(null);
    setBusy(true);
    try {
      await api("/credit/applications", {
        method: "POST",
        body: { amount: Number(form.get("amount")), purpose: form.get("purpose"), consent: form.get("consent") === "on" },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      apps.reload();
    }
  };

  return (
    <>
      <PageTitle title={["কৃষি ক্রেডিট", "Krishi credit"]} sub={["আপনার বিক্রির ইতিহাস থেকে স্কোর ও ক্ষুদ্রঋণ", "A score from your sales history, and micro-loans"]}>
        <button onClick={() => { score.reload(); apps.reload(); }} className="btn-ghost">{t("রিফ্রেশ", "Refresh")}</button>
      </PageTitle>
      {(score.error || apps.error || error) && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">{score.error || apps.error || error}</p>}
      {c && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-6 text-center">
            <div className="text-sm text-slate-500">{t("আপনার কৃষি বন্ধু স্কোর", "Your Krishi Bondhu score")}</div>
            <div className="mt-3 text-5xl font-bold text-leaf-700">{n(c.score)}</div>
            <div>{t(c.band)}</div>
            <div className="mt-2 text-xs text-slate-400">{t(`${n(300)} থেকে ${n(900)}`, "Range 300 to 900")}</div>
            <div className="mt-4 rounded-xl bg-leaf-50 p-3 text-sm">{t("সর্বোচ্চ ঋণযোগ্যতা", "Maximum loan eligibility")} <b className="text-leaf-700">{tk(c.maxLoan)}</b></div>
          </div>
          <div className="card p-6 lg:col-span-2">
            <div className="font-bold">{t("স্কোর কেন এমন?", "Why this score?")}</div>
            <p className="text-sm text-slate-500">{t("নির্দিষ্ট ওজনের একটি হিসাব, প্ল্যাটফর্মের তথ্য থেকে।", "A fixed, weighted calculation using your activity on this platform.")}</p>
            <ScoreFactors factors={c.factors} />
          </div>
        </div>
      )}

      {c && apps.data && (
        <div className="card mt-6 max-w-xl p-6">
          <h2 className="mb-3 font-bold">{t("ঋণের আবেদন", "Apply for a loan")}</h2>
          {pending ? (
            <p className="text-sm text-slate-500">{t("আপনার একটি আবেদন অপেক্ষমাণ আছে।", "You have an application waiting for a decision.")}</p>
          ) : c.maxLoan === 0 ? (
            <p className="text-sm text-slate-500">{t("ঋণের জন্য অন্তত ৩টি সম্পন্ন বিক্রি ও ৫৫০ স্কোর লাগবে।", "A loan needs at least 3 completed sales and a score of 550.")}</p>
          ) : (
            <form onSubmit={apply} className="space-y-3">
              <Field label={t("পরিমাণ (৳)", "Amount (৳)")}><input name="amount" type="number" required min="1" step="1" max={c.maxLoan} className={inputCls} /></Field>
              <Field label={t("উদ্দেশ্য", "Purpose")}><input name="purpose" required maxLength={200} className={inputCls} /></Field>
              <label className="flex items-start gap-2 text-sm"><input name="consent" type="checkbox" required className="mt-1" /> {t("আমার স্কোর ও বিবরণ ঋণদাতার সাথে শেয়ার করতে সম্মতি দিচ্ছি।", "I consent to sharing my score and its details with lenders.")}</label>
              <button disabled={busy} className="btn-primary w-full">{t("আবেদন করুন", "Apply")}</button>
            </form>
          )}
        </div>
      )}

      {apps.data?.applications.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-xl font-bold text-leaf-900">{t("আমার আবেদন", "My applications")}</h2>
          <div className="space-y-3">
            {apps.data.applications.map((a) => (
              <div key={a.id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
                <div><b>LA-{a.id}</b> · {a.purpose}</div>
                <div className="font-bold">{tk(a.amount)}</div>
                <span className={`chip ${LOAN_STATUS[a.status][1]}`}>{t(LOAN_STATUS[a.status][0])}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
