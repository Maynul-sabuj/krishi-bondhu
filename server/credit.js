import { shift } from "./sql.js";
// Explainable credit score (300 to 900) built only from data the platform holds.
// This is a rule-based scorecard, not a trained model: there is no repayment data to learn from yet.
const WINDOW_DAYS = 180;
const SALES_TARGET = 60000; // ৳ of released sales in the window that earns full marks
const ORDERS_TARGET = 10;
export const MIN_SALES_FOR_LOAN = 3;

const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));

export async function creditScore(db, farmer) {
  const since = `-${WINDOW_DAYS} days`;
  const sales = await db.get(
    `SELECT COUNT(*) AS n, COALESCE(SUM(o.amount), 0) AS total
     FROM orders o JOIN listings l ON l.id = o.listing_id
     WHERE l.farmer_id = ? AND o.status = 'released' AND o.created_at >= ${shift()}`,
    farmer.id, since
  );
  const cancelled = (await db.get(
    `SELECT COUNT(*) AS n FROM orders o JOIN listings l ON l.id = o.listing_id
     WHERE l.farmer_id = ? AND o.status = 'cancelled' AND o.cancelled_by = l.farmer_id AND o.created_at >= ${shift()}`,
    farmer.id, since
  )).n;
  const activeMonths = (await db.get(
    `SELECT COUNT(DISTINCT substr(o.created_at, 1, 7)) AS n
     FROM orders o JOIN listings l ON l.id = o.listing_id
     WHERE l.farmer_id = ? AND o.status = 'released'
       AND o.created_at >= to_char(date_trunc('month', now() at time zone 'utc') - interval '5 months', 'YYYY-MM-DD HH24:MI:SS')`,
    farmer.id
  )).n;
  // Timestamps are UTC text "YYYY-MM-DD HH:MM:SS".
  const months = (Date.now() - Date.parse(`${farmer.created_at.replace(" ", "T")}Z`)) / 86400000 / 30.4;

  const closed = sales.n + cancelled;
  const factors = [
    {
      key: "sales_value",
      label: ["বিক্রির পরিমাণ", "Sales value"],
      weight: 35,
      value: clamp((sales.total / SALES_TARGET) * 100),
      note: [`গত ৬ মাসে ৳${Math.round(sales.total)} বিক্রি`, `৳${Math.round(sales.total)} sold in the last 6 months`],
    },
    {
      key: "reliability",
      label: ["অর্ডার সম্পন্নের হার", "Order completion"],
      weight: 30,
      value: closed ? clamp((sales.n / closed) * 100) : 50, // neutral when there is no history
      note: closed
        ? [`${closed}টির মধ্যে ${sales.n}টি অর্ডার সম্পন্ন`, `${sales.n} of ${closed} orders completed`]
        : ["এখনও কোনো অর্ডার ইতিহাস নেই", "No order history yet"],
    },
    {
      key: "order_count",
      label: ["অর্ডার সংখ্যা", "Number of sales"],
      weight: 15,
      value: clamp((sales.n / ORDERS_TARGET) * 100),
      note: [`${sales.n}টি সম্পন্ন বিক্রি`, `${sales.n} completed sales`],
    },
    {
      key: "consistency",
      label: ["নিয়মিত বিক্রি", "Regular selling"],
      weight: 10,
      value: clamp((activeMonths / 6) * 100),
      note: [`৬ মাসের ${activeMonths}টিতে বিক্রি`, `Sales in ${activeMonths} of 6 months`],
    },
    {
      key: "tenure",
      label: ["প্ল্যাটফর্মে সময়", "Time on platform"],
      weight: 10,
      value: clamp((months / 12) * 100),
      note: [`${Math.floor(months)} মাস ধরে যুক্ত`, `Member for ${Math.floor(months)} months`],
    },
  ];

  const weighted = factors.reduce((sum, f) => sum + (f.value * f.weight) / 100, 0);
  const score = Math.round(300 + weighted * 6);
  const band =
    score >= 750 ? ["চমৎকার", "Excellent"]
    : score >= 650 ? ["ভালো", "Good"]
    : score >= 550 ? ["মোটামুটি", "Fair"]
    : ["গড়ে উঠছে", "Building"];
  const eligible = sales.n >= MIN_SALES_FOR_LOAN;
  const maxLoan = !eligible ? 0 : score >= 750 ? 60000 : score >= 650 ? 40000 : score >= 550 ? 20000 : 0;

  return { score, band, maxLoan, factors, method: "scorecard-v1" };
}
