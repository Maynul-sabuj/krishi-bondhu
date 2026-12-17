// Turns a stored notification (kind + params) into Bangla or English text.
const ORDER = {
  paid_escrow: ["পেমেন্ট এসক্রোতে জমা হয়েছে", "payment is in escrow"],
  in_transit: ["পাঠানো হয়েছে", "has been shipped"],
  delivered: ["পৌঁছে গেছে", "has been delivered"],
  released: ["সম্পন্ন হয়েছে", "is complete"],
  cancelled: ["বাতিল হয়েছে", "was cancelled"],
};
const HIRE = { accepted: ["গ্রহণ করেছেন", "accepted"], declined: ["প্রত্যাখ্যান করেছেন", "declined"], cancelled: ["বাতিল করেছেন", "cancelled"], completed: ["কাজ সম্পন্ন করেছেন", "marked it done"] };

// kind -> [text(t, n, tk, params), where to go for each role]
export function describe(k, p, { t, n, tk }) {
  switch (k) {
    case "order_new": return t(`নতুন অর্ডার: ${p.crop_bn}`, `New order for ${p.crop}`);
    case "order_update": return t(`অর্ডার KB-${n(p.id)}: ${ORDER[p.status]?.[0] ?? p.status}`, `Order KB-${p.id}: ${ORDER[p.status]?.[1] ?? p.status}`);
    case "auction_bid": return t(`আপনার ${p.crop_bn} নিলামে নতুন বিড ${tk(p.amount)}`, `New bid of ${tk(p.amount)} on your ${p.crop} auction`);
    case "auction_outbid": return t(`${p.crop_bn} নিলামে কেউ বেশি বিড করেছে: ${tk(p.amount)}`, `You were outbid on ${p.crop}: ${tk(p.amount)}`);
    case "auction_sold": return t(`আপনার ${p.crop_bn} নিলামে বিক্রি হয়েছে`, `Your ${p.crop} auction sold`);
    case "auction_won": return t(`আপনি ${p.crop_bn} নিলাম জিতেছেন। অর্ডার থেকে পেমেন্ট করুন`, `You won the ${p.crop} auction. Pay from My orders`);
    case "auction_unsold": return t(`আপনার ${p.crop_bn} নিলামে সর্বনিম্ন দাম পূরণ হয়নি`, `Your ${p.crop} auction ended below the reserve`);
    case "loan_new": return t(`${p.name} ${tk(p.amount)} ঋণের আবেদন করেছেন`, `${p.name} applied for a ${tk(p.amount)} loan`);
    case "loan_decided": return t(`আপনার ${tk(p.amount)} ঋণের আবেদন ${p.status === "approved" ? "অনুমোদিত হয়েছে" : "বাতিল হয়েছে"}`, `Your ${tk(p.amount)} loan application was ${p.status}`);
    case "hire_new": return t(`${p.name} আপনাকে ${n(p.days)} দিনের কাজের অনুরোধ পাঠিয়েছেন`, `${p.name} sent you a ${p.days}-day job request`);
    case "hire_update": return t(`${p.name} কাজের অনুরোধ ${HIRE[p.status]?.[0] ?? p.status}`, `${p.name} ${HIRE[p.status]?.[1] ?? p.status} the job request`);
    case "ask_new": return t(`${p.name} ${p.crop} নিয়ে প্রশ্ন করেছেন`, `${p.name} asked about ${p.crop}`);
    case "ask_reply": return t(`${p.name} আপনার ${p.crop} প্রশ্নের উত্তর দিয়েছেন`, `${p.name} answered your question about ${p.crop}`);
    case "expert_verified": return t("আপনার বিশেষজ্ঞ প্রোফাইল যাচাই হয়েছে। কৃষকেরা এখন আপনাকে প্রশ্ন করতে পারবেন", "Your expert profile is verified. Farmers can now ask you questions");
    case "expert_revoked": return t("আপনার বিশেষজ্ঞ যাচাই প্রত্যাহার করা হয়েছে", "Your expert verification was removed");
    case "offer_new": return t(`${p.name} আপনার ${p.crop} অনুরোধে অফার দিয়েছেন`, `${p.name} made an offer on your ${p.crop} request`);
    case "offer_accepted": return t(`${p.name} আপনার ${p.crop} অফার গ্রহণ করেছেন। অর্ডার KB-${p.id}`, `${p.name} accepted your ${p.crop} offer. Order KB-${p.id}`);
    case "offer_declined": return t(`${p.name} আপনার ${p.crop} অফার গ্রহণ করেননি`, `${p.name} did not take your ${p.crop} offer`);
    case "post_reply": return t(`${p.name} আপনার পোস্টে উত্তর দিয়েছেন`, `${p.name} replied to your post`);
    default: return k;
  }
}
