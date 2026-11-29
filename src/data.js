// Static mock data for the Round 1 frontend mockup.
// No backend, database, API or AI model is used before the build window (rulebook 5.3).
// Text is stored as [Bangla, English] pairs; numbers are plain so they can be shown in either script.

export const farmer = {
  name: ["রহিম উদ্দিন", "Rahim Uddin"],
  village: ["মহেশপুর, ঝিনাইদহ", "Maheshpur, Jhenaidah"],
  land: 1.5,
};

export const dashboardStats = [
  { label: ["এই মৌসুমের আয়", "Income this season"], value: { tk: 68400 }, delta: ["ফড়িয়া দামের চেয়ে +৩১%", "+31% vs. middleman price"] },
  { label: ["সরাসরি বিক্রি", "Direct sales"], value: { num: 1940, unit: ["কেজি", "kg"] }, delta: ["১২টি অর্ডার", "12 orders"] },
  { label: ["ক্রেডিট স্কোর", "Credit score"], value: { num: 712 }, delta: ["গত ৩ মাসে +৩৮", "+38 in last 3 months"] },
  { label: ["সুস্থ ফসল", "Crop health"], value: { num: 92, unit: ["%", "%"] }, delta: ["১টি সতর্কতা", "1 alert"] },
];

export const weather = {
  today: { temp: 29, cond: ["আংশিক মেঘলা", "Partly cloudy"], rain: 20 },
  alert: [
    "আগামী বৃহস্পতিবার ভারী বৃষ্টির সম্ভাবনা (৭৫%)। টমেটো আগে তুলে নিন অথবা মাচা মজবুত করুন।",
    "Heavy rain likely next Thursday (75%). Harvest tomatoes early or strengthen the trellis.",
  ],
  days: [
    { d: ["শনি", "Sat"], t: 30, r: 10 }, { d: ["রবি", "Sun"], t: 31, r: 15 }, { d: ["সোম", "Mon"], t: 29, r: 35 },
    { d: ["মঙ্গল", "Tue"], t: 28, r: 55 }, { d: ["বুধ", "Wed"], t: 27, r: 75 }, { d: ["বৃহ", "Thu"], t: 26, r: 80 }, { d: ["শুক্র", "Fri"], t: 28, r: 30 },
  ],
};

// Price comparison: what middlemen pay vs. what buyers pay on the platform (৳/kg)
export const priceCompare = [
  { crop: ["টমেটো", "Tomato"], middleman: 18, direct: 26, city: 45 },
  { crop: ["বেগুন", "Brinjal"], middleman: 22, direct: 31, city: 55 },
  { crop: ["আলু", "Potato"], middleman: 14, direct: 19, city: 32 },
  { crop: ["ধান (মণ)", "Paddy (maund)"], middleman: 1050, direct: 1280, city: 1450 },
];

const kg = ["কেজি", "kg"], pcs = ["পিস", "pcs"], maund = ["মণ", "maund"];
export const listings = [
  { id: 1, crop: ["টমেটো", "Tomato"], grade: "A", qty: 450, unit: kg, price: 26, farmer: ["রহিম উদ্দিন", "Rahim Uddin"], place: ["ঝিনাইদহ", "Jhenaidah"], harvest: ["৩ দিন পর", "In 3 days"], img: "🍅", verified: true, ai: [24, 28] },
  { id: 2, crop: ["বেগুন", "Brinjal"], grade: "A", qty: 300, unit: kg, price: 31, farmer: ["সালমা বেগম", "Salma Begum"], place: ["যশোর", "Jashore"], harvest: ["আজ", "Today"], img: "🍆", verified: true, ai: [29, 33] },
  { id: 3, crop: ["আলু", "Potato"], grade: "B", qty: 1200, unit: kg, price: 19, farmer: ["করিম মিয়া", "Karim Mia"], place: ["মুন্সীগঞ্জ", "Munshiganj"], harvest: ["হিমাগারে", "In cold storage"], img: "🥔", verified: true, ai: [18, 20] },
  { id: 4, crop: ["কাঁচা মরিচ", "Green chilli"], grade: "A", qty: 80, unit: kg, price: 95, farmer: ["নাসির আহমেদ", "Nasir Ahmed"], place: ["বগুড়া", "Bogura"], harvest: ["কাল", "Tomorrow"], img: "🌶️", verified: false, ai: [90, 105] },
  { id: 5, crop: ["লাউ", "Bottle gourd"], grade: "A", qty: 220, unit: pcs, price: 35, farmer: ["ফাতেমা খাতুন", "Fatema Khatun"], place: ["নরসিংদী", "Narsingdi"], harvest: ["আজ", "Today"], img: "🥒", verified: true, ai: [32, 38] },
  { id: 6, crop: ["ধান (ব্রি-২৮)", "Paddy (BRRI-28)"], grade: "A", qty: 60, unit: maund, price: 1280, farmer: ["আবুল কাশেম", "Abul Kashem"], place: ["দিনাজপুর", "Dinajpur"], harvest: ["গুদামে", "In storage"], img: "🌾", verified: true, ai: [1250, 1320] },
];

export const buyerRequests = [
  { buyer: ["স্বপ্ন সুপারশপ (খুলনা)", "Shwapno Supershop (Khulna)"], type: ["সুপারশপ", "Supershop"], need: ["টমেটো ৩০০ কেজি", "Tomato 300 kg"], price: 27, by: ["৩ ডিসেম্বর", "3 Dec"] },
  { buyer: ["মায়ের দোয়া স্টোর (ঝিনাইদহ)", "Mayer Doa Store (Jhenaidah)"], type: ["মুদি দোকান", "Grocery shop"], need: ["বেগুন ৫০ কেজি", "Brinjal 50 kg"], price: 30, by: ["কাল", "Tomorrow"] },
  { buyer: ["গ্রিন কিচেন রেস্টুরেন্ট (ঢাকা)", "Green Kitchen Restaurant (Dhaka)"], type: ["রেস্টুরেন্ট", "Restaurant"], need: ["কাঁচা মরিচ ২০ কেজি", "Green chilli 20 kg"], price: 100, by: ["৫ ডিসেম্বর", "5 Dec"] },
];

export const orders = [
  { id: "KD-2481", crop: ["টমেটো ২০০ কেজি", "Tomato 200 kg"], buyer: ["স্বপ্ন সুপারশপ, খুলনা", "Shwapno Supershop, Khulna"], amount: 5200, status: 2 },
  { id: "KD-2475", crop: ["বেগুন ৮০ কেজি", "Brinjal 80 kg"], buyer: ["মায়ের দোয়া স্টোর", "Mayer Doa Store"], amount: 2480, status: 4 },
];

export const trackSteps = [
  { t: ["অর্ডার নিশ্চিত", "Order confirmed"], time: ["২৮ নভে, সকাল ৯:১০", "28 Nov, 9:10 AM"] },
  { t: ["ফসল তোলা ও গ্রেডিং", "Harvested and graded"], time: ["২৮ নভে, দুপুর ১:৪০", "28 Nov, 1:40 PM"] },
  { t: ["কালেকশন পয়েন্টে পিকআপ", "Picked up at hub"], time: ["২৯ নভে, সকাল ৭:০৫", "29 Nov, 7:05 AM"] },
  { t: ["পথে · কোল্ড ভ্যান", "In transit · cold van"], time: ["আনুমানিক বিকাল ৩টা", "Around 3 PM"] },
  { t: ["ডেলিভারি ও bKash পেমেন্ট", "Delivered and paid via bKash"], time: ["—", "—"] },
];

// Credit score: illustrative factor breakdown. Real model is built in the Dec 11–20 window.
export const credit = {
  score: 712,
  band: ["ভালো", "Good"],
  maxLoan: 40000,
  factors: [
    { k: ["প্ল্যাটফর্মে বিক্রির ইতিহাস", "Sales history on platform"], v: 82, note: ["১২টি সফল অর্ডার, ৳৬৮ হাজার আয়", "12 completed orders, ৳68k earned"] },
    { k: ["মোবাইল মানি লেনদেন", "Mobile money (bKash/Nagad)"], v: 74, note: ["নিয়মিত জমা, ৮ মাসের ইতিহাস", "Regular deposits, 8 months of history"] },
    { k: ["ফসলের পূর্বাভাস", "Crop yield forecast"], v: 69, note: ["টমেটো ফলন গড়ের চেয়ে ১২% বেশি", "Tomato yield 12% above average"] },
    { k: ["আবহাওয়া ঝুঁকি", "Weather risk"], v: 58, note: ["মাঝারি বন্যা ঝুঁকি এলাকা", "Medium flood-risk area"] },
    { k: ["আগের ঋণ পরিশোধ", "Past repayment"], v: 90, note: ["১টি ক্ষুদ্র ঋণ সময়মত পরিশোধ", "1 micro-loan repaid on time"] },
  ],
  offers: [
    { lender: ["ব্র্যাক ক্ষুদ্রঋণ", "BRAC Microfinance"], amount: 30000, rate: ["৯%", "9%"], term: ["৬ মাস", "6 months"], purpose: ["বীজ ও সার", "Seed and fertiliser"], best: true },
    { lender: ["গ্রামীণ কৃষি ঋণদাতা", "Rural agri-lender"], amount: 40000, rate: ["১১%", "11%"], term: ["৯ মাস", "9 months"], purpose: ["সেচ পাম্প", "Irrigation pump"] },
    { lender: ["ইনপুট বাকি (সার ডিলার)", "Input credit (dealer)"], amount: 12000, rate: ["০% (৪৫ দিন)", "0% (45 days)"], term: ["ফসল বিক্রির পর", "After harvest sale"], purpose: ["সার ও কীটনাশক", "Fertiliser and pesticide"] },
  ],
  schedule: [["জানু", "Jan"], ["ফেব্রু", "Feb"], ["মার্চ", "Mar"], ["এপ্রিল", "Apr"], ["মে", "May"], ["জুন", "Jun"]].map((m) => ({ m, amt: 5225 })),
};

// Crop doctor: sample diagnoses shown in the mockup (no model runs in Round 1)
export const diagnoses = [
  {
    crop: ["টমেটো", "Tomato"], disease: ["লেট ব্লাইট", "Late blight"], sci: "Phytophthora infestans", confidence: 91, severity: ["মাঝারি", "Moderate"],
    signs: [["পাতায় পানিভেজা বাদামি দাগ", "Water-soaked brown leaf spots"], ["পাতার নিচে সাদা ছত্রাক", "White mould under leaves"], ["কান্ডে কালো দাগ", "Black lesions on stem"]],
    steps: [
      ["আক্রান্ত পাতা তুলে মাটিতে পুঁতে ফেলুন, পোড়াবেন না", "Remove infected leaves and bury them; do not burn"],
      ["ম্যানকোজেব ৮০ WP: প্রতি লিটার পানিতে ২ গ্রাম, ৭ দিন পর পর ২ বার", "Mancozeb 80 WP: 2 g per litre of water, twice, 7 days apart"],
      ["সন্ধ্যায় সেচ দেবেন না; গাছের গোড়ায় পানি জমতে দেবেন না", "Don't irrigate in the evening; don't let water pool at the base"],
    ],
    avoid: ["একসাথে একাধিক ছত্রাকনাশক মেশাবেন না। বেশি কীটনাশক খরচ ও মাটির ক্ষতি বাড়ায়।", "Don't mix several fungicides. Overuse raises cost and harms the soil."],
    saved: ["আনুমানিক ৳১,৮০০ কীটনাশক খরচ বাঁচবে", "Saves about ৳1,800 in pesticide"],
  },
  {
    crop: ["ধান", "Rice"], disease: ["ব্লাস্ট রোগ", "Rice blast"], sci: "Magnaporthe oryzae", confidence: 87, severity: ["প্রাথমিক", "Early"],
    signs: [["পাতায় চোখের মত ধূসর দাগ", "Eye-shaped grey leaf spots"], ["দাগের কিনারা বাদামি", "Brown spot margins"], ["শিষের গোড়া কালো হতে পারে", "Neck of panicle may blacken"]],
    steps: [
      ["ইউরিয়া সার আপাতত বন্ধ রাখুন", "Pause urea fertiliser for now"],
      ["ট্রাইসাইক্লাজোল ৭৫ WP: প্রতি লিটারে ০.৮ গ্রাম, বিকালে স্প্রে করুন", "Tricyclazole 75 WP: 0.8 g per litre, spray in the afternoon"],
      ["জমিতে ২–৩ সেমি পানি ধরে রাখুন", "Keep 2–3 cm of standing water in the field"],
    ],
    avoid: ["রোগ না দেখে আগাম স্প্রে করবেন না।", "Don't spray in advance before symptoms appear."],
    saved: ["আনুমানিক ৳১,২০০ খরচ ও ১৫% ফলন ক্ষতি রোধ", "Saves about ৳1,200 and prevents 15% yield loss"],
  },
  {
    crop: ["বেগুন", "Brinjal"], disease: ["ডগা ও ফল ছিদ্রকারী পোকা", "Shoot and fruit borer"], sci: "Leucinodes orbonalis", confidence: 84, severity: ["মাঝারি", "Moderate"],
    signs: [["ডগা নেতিয়ে পড়ছে", "Shoot tips wilting"], ["ফলে ছোট ছিদ্র ও বিষ্ঠা", "Small holes and frass in fruit"], ["আক্রান্ত ফল পচে যাচ্ছে", "Infested fruit rotting"]],
    steps: [
      ["আক্রান্ত ডগা ও ফল কেটে নষ্ট করুন, সপ্তাহে ২ বার", "Cut and destroy infested shoots and fruit twice a week"],
      ["প্রতি বিঘায় ১৫টি সেক্স ফেরোমন ফাঁদ বসান", "Set 15 sex-pheromone traps per bigha"],
      ["প্রয়োজনে স্পিনোস্যাড ৪৫ SC: প্রতি লিটারে ০.৪ মিলি", "If needed, Spinosad 45 SC: 0.4 ml per litre"],
    ],
    avoid: ["প্রতিদিন কীটনাশক স্প্রে করবেন না। ফেরোমন ফাঁদ দিয়ে অনেকটা নিয়ন্ত্রণ সম্ভব।", "Don't spray every day. Pheromone traps control much of it."],
    saved: ["আনুমানিক ৪০% কম কীটনাশক", "About 40% less pesticide"],
  },
];

export const experts = [
  { name: ["কৃষিবিদ তানজিলা রহমান", "Agriculturist Tanzila Rahman"], role: ["উদ্ভিদ রোগতত্ত্ব", "Plant pathology"], area: ["ঝিনাইদহ", "Jhenaidah"], fee: ["প্রথম কল ফ্রি", "First call free"] },
  { name: ["উপসহকারী কৃষি কর্মকর্তা মো. হাসান", "Sub-Assistant Agri Officer Md. Hasan"], role: ["DAE ব্লক অফিস", "DAE block office"], area: ["মহেশপুর", "Maheshpur"], fee: ["সরকারি সেবা", "Government service"] },
];

export const impact = [
  { k: ["কৃষকের আয় বৃদ্ধি", "Farmer income vs. middleman price"], target: ["+৩০%", "+30%"], indicator: ["SDG 2.3.2 · ক্ষুদ্র উৎপাদকের গড় আয়", "SDG 2.3.2 · avg. income of small producers"] },
  { k: ["প্রথমবার ঋণ পাওয়া কৃষক", "Farmers getting a first formal loan"], target: ["২,০০০ / ১ম বছর", "2,000 in year 1"], indicator: ["আর্থিক সেবায় প্রবেশাধিকার", "Access to financial services"] },
  { k: ["ঋণ পরিশোধের হার", "On-time repayment rate"], target: ["≥ ৯৫%", "≥ 95%"], indicator: ["টেকসই ক্ষুদ্রঋণ", "Sustainable micro-lending"] },
  { k: ["কীটনাশক খরচ হ্রাস", "Pesticide spend reduction"], target: ["−২৫%", "−25%"], indicator: ["জ্ঞান ও উপকরণে প্রবেশাধিকার", "Access to knowledge and inputs"] },
  { k: ["উৎপাদনশীলতা", "Yield per acre"], target: ["+১৫%", "+15%"], indicator: ["SDG 2.3.1 · প্রতি শ্রম-একক উৎপাদন", "SDG 2.3.1 · output per labour unit"] },
];

export const revenue = [
  { k: ["মার্কেট কমিশন", "Market commission"], d: ["প্রতিটি সরাসরি বিক্রিতে ৩% কমিশন (ক্রেতা দেয়)", "3% commission on each direct sale, paid by the buyer"] },
  { k: ["ঋণ রেফারেল ফি", "Loan referral fee"], d: ["পার্টনার MFI ও ব্যাংক থেকে ১.৫% অরিজিনেশন ফি", "1.5% origination fee from partner MFIs and banks"] },
  { k: ["ক্রেতা সাবস্ক্রিপশন", "Buyer subscription"], d: ["সুপারশপ ও রেস্টুরেন্টের জন্য ৳৯৯৯/মাস প্রো প্ল্যান", "৳999/month Pro plan for supershops and restaurants"] },
  { k: ["ইনপুট ও লজিস্টিক্স", "Inputs and logistics"], d: ["যাচাইকৃত বীজ/সার বিক্রি ও শেয়ার্ড কোল্ড-ভ্যান ডেলিভারিতে মার্জিন", "Margin on verified seed/fertiliser and shared cold-van delivery"] },
];
