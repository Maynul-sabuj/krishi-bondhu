// Sample data for the extra Round 1 screens (static mockup, no backend). [Bangla, English] pairs.

export const auctions = [
  { id: 101, crop: ["আমন ধান (ব্রি-৪৯)", "Aman paddy (BRRI-49)"], img: "🌾", qty: 80, unit: ["মণ", "maund"], start: 1100, current: 1265, step: 10, bids: 14, endsIn: 3 * 3600 + 25 * 60, seller: ["আবুল কাশেম", "Abul Kashem"], place: ["দিনাজপুর", "Dinajpur"], grade: "A" },
  { id: 102, crop: ["আলু (ডায়মন্ড)", "Potato (Diamond)"], img: "🥔", qty: 5000, unit: ["কেজি", "kg"], start: 15, current: 19.5, step: 0.5, bids: 22, endsIn: 52 * 60, seller: ["করিম মিয়া", "Karim Mia"], place: ["মুন্সীগঞ্জ", "Munshiganj"], grade: "A" },
  { id: 103, crop: ["পেঁয়াজ", "Onion"], img: "🧅", qty: 1500, unit: ["কেজি", "kg"], start: 40, current: 46, step: 1, bids: 9, endsIn: 26 * 3600, seller: ["রাশিদা বেগম", "Rashida Begum"], place: ["পাবনা", "Pabna"], grade: "B" },
  { id: 104, crop: ["আম (হিমসাগর)", "Mango (Himsagar)"], img: "🥭", qty: 900, unit: ["কেজি", "kg"], start: 80, current: 96, step: 2, bids: 31, endsIn: 6 * 3600, seller: ["মো. সেলিম", "Md. Selim"], place: ["চাঁপাইনবাবগঞ্জ", "Chapainawabganj"], grade: "A" },
];

export const bidHistory = [
  { who: ["স্বপ্ন সুপারশপ", "Shwapno Supershop"], amt: 1265, ago: ["২ মিনিট আগে", "2 min ago"] },
  { who: ["আল-আমিন রাইস মিল", "Al-Amin Rice Mill"], amt: 1255, ago: ["৯ মিনিট আগে", "9 min ago"] },
  { who: ["মায়ের দোয়া আড়ত", "Mayer Doa Aarot"], amt: 1240, ago: ["২১ মিনিট আগে", "21 min ago"] },
  { who: ["স্বপ্ন সুপারশপ", "Shwapno Supershop"], amt: 1220, ago: ["৪০ মিনিট আগে", "40 min ago"] },
];

export const skills = [["ধান রোপণ", "Rice transplanting"], ["ফসল কাটা", "Harvesting"], ["সেচ", "Irrigation"], ["কীটনাশক স্প্রে", "Spraying"], ["জমি চাষ", "Ploughing"], ["সবজি চাষ", "Vegetable care"]];

export const workers = [
  { id: 1, name: ["আব্দুল করিম", "Abdul Karim"], place: ["যশোর", "Jashore"], exp: 8, skills: [0, 2, 3], wage: 600, rating: 4.8, jobs: 126, available: true, emoji: "👨🏽‍🌾" },
  { id: 2, name: ["রহিম শেখ", "Rahim Sheikh"], place: ["রাজশাহী", "Rajshahi"], exp: 12, skills: [1, 4], wage: 750, rating: 4.9, jobs: 210, available: true, emoji: "👨🏾‍🌾" },
  { id: 3, name: ["জাহিদ হাসান", "Zahid Hasan"], place: ["বগুড়া", "Bogura"], exp: 5, skills: [5, 3], wage: 550, rating: 4.6, jobs: 64, available: false, emoji: "🧑🏽‍🌾" },
  { id: 4, name: ["ফাতেমা খাতুন", "Fatema Khatun"], place: ["ঝিনাইদহ", "Jhenaidah"], exp: 6, skills: [0, 5], wage: 550, rating: 4.7, jobs: 88, available: true, emoji: "👩🏽‍🌾" },
  { id: 5, name: ["মো. হাবিব", "Md. Habib"], place: ["কুষ্টিয়া", "Kushtia"], exp: 10, skills: [4, 2, 1], wage: 700, rating: 4.5, jobs: 152, available: true, emoji: "👨🏽‍🌾" },
  { id: 6, name: ["কৃষি যন্ত্র সেবা (দল)", "Krishi machine crew"], place: ["ঝিনাইদহ", "Jhenaidah"], exp: 4, skills: [1, 4], wage: 3500, rating: 4.8, jobs: 47, available: true, emoji: "🚜", team: true },
];

export const warehouses = [
  { id: 1, name: ["রহমান কৃষি গুদাম", "Rahman Agri Warehouse"], place: ["যশোর", "Jashore"], cap: 100, free: 35, type: "dry", perTonMonth: 450, feats: [["২৪/৭ নিরাপত্তা", "24/7 security"], ["সিসিটিভি", "CCTV"], ["কীটপতঙ্গ নিয়ন্ত্রণ", "Pest control"]], owner: ["আব্দুর রহমান", "Abdur Rahman"], dist: 6 },
  { id: 2, name: ["নর্থ বেঙ্গল কোল্ড স্টোরেজ", "North Bengal Cold Storage"], place: ["বগুড়া", "Bogura"], cap: 500, free: 120, type: "cold", perTonMonth: 1200, feats: [["২–৪°C তাপমাত্রা", "2–4°C"], ["জেনারেটর ব্যাকআপ", "Generator backup"], ["বীমা", "Insured"]], owner: ["মো. কামাল", "Md. Kamal"], dist: 18 },
  { id: 3, name: ["মডার্ন স্টোরেজ সেন্টার", "Modern Storage Centre"], place: ["রাজশাহী", "Rajshahi"], cap: 200, free: 0, type: "dry", perTonMonth: 500, feats: [["আর্দ্রতা নিয়ন্ত্রণ", "Humidity control"], ["ফর্কলিফট", "Forklift"]], owner: ["সালমা খাতুন", "Salma Khatun"], dist: 25 },
  { id: 4, name: ["সবজি কোল্ড চেইন হাব", "Vegetable Cold Chain Hub"], place: ["ঝিনাইদহ", "Jhenaidah"], cap: 60, free: 22, type: "cold", perTonMonth: 1400, feats: [["৪–৮°C সবজি কক্ষ", "4–8°C veg room"], ["শেয়ার্ড ভ্যান", "Shared van pickup"]], owner: ["কৃষক সমবায়", "Farmers' co-op"], dist: 3 },
];

export const courseCats = [["সব", "All"], ["ধান চাষ", "Rice"], ["সবজি চাষ", "Vegetables"], ["সেচ", "Irrigation"], ["সার ও মাটি", "Soil & fertiliser"], ["পোকা দমন", "Pest control"], ["বাজার ও হিসাব", "Market & money"]];

export const courses = [
  { id: 1, cat: 1, title: ["ব্রি ধানের আধুনিক চাষ পদ্ধতি", "Modern BRRI rice cultivation"], level: ["শুরু", "Beginner"], lessons: 8, mins: 64, by: ["BRRI প্রশিক্ষক দল", "BRRI trainers"], emoji: "🌾", progress: 60, enrolled: 3120 },
  { id: 2, cat: 2, title: ["মাচায় টমেটো ও লাউ চাষ", "Trellis tomato and gourd farming"], level: ["মধ্যম", "Intermediate"], lessons: 6, mins: 45, by: ["কৃষিবিদ তানজিলা রহমান", "Tanzila Rahman"], emoji: "🍅", progress: 0, enrolled: 1840 },
  { id: 3, cat: 3, title: ["AWD: কম পানিতে ধান সেচ", "AWD: rice irrigation with less water"], level: ["শুরু", "Beginner"], lessons: 4, mins: 28, by: ["DAE সম্প্রসারণ", "DAE extension"], emoji: "💧", progress: 100, enrolled: 2210 },
  { id: 4, cat: 4, title: ["মাটি পরীক্ষা ও সুষম সার", "Soil testing and balanced fertiliser"], level: ["মধ্যম", "Intermediate"], lessons: 5, mins: 40, by: ["SRDI বিশেষজ্ঞ", "SRDI specialist"], emoji: "🧪", progress: 20, enrolled: 1395 },
  { id: 5, cat: 5, title: ["সমন্বিত বালাই ব্যবস্থাপনা (IPM)", "Integrated pest management (IPM)"], level: ["উন্নত", "Advanced"], lessons: 7, mins: 58, by: ["ড. মাহমুদুল হাসান", "Dr. Mahmudul Hasan"], emoji: "🐛", progress: 0, enrolled: 980 },
  { id: 6, cat: 6, title: ["ফসলের হিসাব ও ন্যায্য দাম", "Farm bookkeeping and fair pricing"], level: ["শুরু", "Beginner"], lessons: 5, mins: 35, by: ["কৃষি বন্ধু টিম", "Krishi Bondhu team"], emoji: "📒", progress: 0, enrolled: 760 },
];

export const lessonList = [
  ["বীজতলা তৈরি", "Preparing the seedbed"], ["চারা রোপণের সময় ও দূরত্ব", "Transplant timing and spacing"], ["সার প্রয়োগের সময়সূচি", "Fertiliser schedule"],
  ["আগাছা দমন", "Weed control"], ["সেচ ব্যবস্থাপনা", "Irrigation management"], ["রোগ ও পোকা চেনা", "Spotting pests and disease"], ["ফসল কাটা ও সংরক্ষণ", "Harvest and storage"], ["কুইজ ও সার্টিফিকেট", "Quiz and certificate"],
];

export const expertList = [
  { id: 1, name: ["ড. আব্দুল করিম", "Dr. Abdul Karim"], field: ["ধান ও গম", "Rice and wheat"], role: ["কৃষি বিশেষজ্ঞ, পিএইচডি", "Agronomist, PhD"], exp: 15, place: ["ঢাকা", "Dhaka"], fee: 0, rating: 4.9, reply: ["৩০ মিনিট", "30 min"], online: true, emoji: "👨🏽‍🔬" },
  { id: 2, name: ["প্রফেসর সালমা খাতুন", "Prof. Salma Khatun"], field: ["সবজি ও ফল", "Vegetables and fruit"], role: ["উদ্যানতত্ত্ব বিশেষজ্ঞ", "Horticulturist"], exp: 20, place: ["রাজশাহী", "Rajshahi"], fee: 0, rating: 4.8, reply: ["১ ঘণ্টা", "1 hour"], online: true, emoji: "👩🏽‍🏫" },
  { id: 3, name: ["ড. মাহমুদুল হাসান", "Dr. Mahmudul Hasan"], field: ["মাটি ও সার", "Soil and fertiliser"], role: ["মৃত্তিকা বিজ্ঞানী", "Soil scientist"], exp: 12, place: ["গাজীপুর", "Gazipur"], fee: 200, rating: 4.7, reply: ["২ ঘণ্টা", "2 hours"], online: false, emoji: "👨🏽‍🔬" },
  { id: 4, name: ["কৃষিবিদ তানজিলা রহমান", "Tanzila Rahman"], field: ["উদ্ভিদ রোগ", "Plant disease"], role: ["উদ্ভিদ রোগতত্ত্ববিদ", "Plant pathologist"], exp: 9, place: ["ঝিনাইদহ", "Jhenaidah"], fee: 0, rating: 4.9, reply: ["২০ মিনিট", "20 min"], online: true, emoji: "👩🏽‍🔬" },
  { id: 5, name: ["ডা. রফিকুল ইসলাম", "Dr. Rafiqul Islam"], field: ["গবাদি পশু ও মাছ", "Livestock and fish"], role: ["প্রাণিসম্পদ চিকিৎসক", "Veterinarian"], exp: 11, place: ["ময়মনসিংহ", "Mymensingh"], fee: 300, rating: 4.6, reply: ["৩ ঘণ্টা", "3 hours"], online: false, emoji: "👨🏽‍⚕️" },
];

// Scripted assistant answers for the mockup. Matched by keyword; the real AI is built from Dec 11.
export const assistantQA = [
  { keys: ["ধান", "দাগ", "rice", "spot", "blast"], q: ["🌾 ধানের পাতায় দাগ", "🌾 Spots on rice leaves"], a: [
    "চোখের মত ধূসর দাগ হলে এটা সম্ভবত **ব্লাস্ট রোগ**।\n\n১. ইউরিয়া সার আপাতত বন্ধ রাখুন\n২. ট্রাইসাইক্লাজোল ৭৫ WP, প্রতি লিটারে ০.৮ গ্রাম, বিকালে স্প্রে করুন\n৩. জমিতে ২–৩ সেমি পানি রাখুন\n\nনিশ্চিত হতে 📷 বোতাম চেপে পাতার ছবি পাঠান।",
    "Eye-shaped grey spots usually mean **rice blast**.\n\n1. Pause urea for now\n2. Spray Tricyclazole 75 WP, 0.8 g per litre, in the afternoon\n3. Keep 2–3 cm of water in the field\n\nTo confirm, tap 📷 and send a leaf photo."] },
  { keys: ["টমেটো", "হলুদ", "tomato", "yellow"], q: ["🍅 টমেটো গাছ হলুদ হচ্ছে", "🍅 Tomato leaves turning yellow"], a: [
    "নিচের পাতা থেকে হলুদ হলে সাধারণত **নাইট্রোজেন বা পটাশের ঘাটতি**, আর দাগসহ হলুদ হলে **আর্লি ব্লাইট** হতে পারে।\n\n১. গাছপ্রতি ১০ গ্রাম ইউরিয়া ও ৫ গ্রাম MoP দিন\n২. দাগওয়ালা পাতা তুলে ফেলুন\n৩. ৭ দিনে উন্নতি না হলে ছবি দিয়ে পরীক্ষা করুন",
    "Yellowing from the lower leaves usually means **nitrogen or potash deficiency**; yellow with spots may be **early blight**.\n\n1. Give 10 g urea and 5 g MoP per plant\n2. Remove spotted leaves\n3. If no better in 7 days, scan a photo"] },
  { keys: ["দাম", "বিক্রি", "price", "sell"], q: ["💰 এখন টমেটো কত দামে বিক্রি করব?", "💰 What price should I sell tomatoes at?"], a: [
    "আজ আপনার এলাকায় টমেটোর ন্যায্য দাম **৳২৪–২৮/কেজি**। ফড়িয়া দিচ্ছে প্রায় ৳১৮। স্বপ্ন সুপারশপ (খুলনা) ৳২৭/কেজিতে ৩০০ কেজি চাইছে। **সরাসরি বাজার**-এ অফার দিন।",
    "Today's fair price for tomato near you is **৳24–28/kg**; middlemen pay about ৳18. Shwapno (Khulna) wants 300 kg at ৳27/kg. Make an offer in the **Direct market**."] },
  { keys: ["ঋণ", "লোন", "loan", "credit"], q: ["🏦 কীভাবে ঋণ পাব?", "🏦 How can I get a loan?"], a: [
    "আপনার ক্রেডিট স্কোর **৭১২ (ভালো)**। আপনি জামানত ছাড়াই সর্বোচ্চ **৳৪০,০০০** ঋণের যোগ্য। ব্র্যাক ক্ষুদ্রঋণ ৯% সুদে ৳৩০,০০০ দিচ্ছে। **কৃষি ক্রেডিট**-এ আবেদন করুন।",
    "Your credit score is **712 (Good)**. You qualify for up to **৳40,000** without collateral. BRAC Microfinance offers ৳30,000 at 9%. Apply in **Krishi credit**."] },
  { keys: ["বৃষ্টি", "আবহাওয়া", "rain", "weather"], q: ["🌧️ এই সপ্তাহে বৃষ্টি হবে?", "🌧️ Will it rain this week?"], a: [
    "বুধ ও বৃহস্পতিবার ভারী বৃষ্টির সম্ভাবনা (৭৫–৮০%)। পাকা টমেটো মঙ্গলবারের মধ্যে তুলে ফেলুন, আর জমির নালা পরিষ্কার রাখুন।",
    "Heavy rain is likely on Wednesday and Thursday (75–80%). Harvest ripe tomatoes by Tuesday and keep field drains clear."] },
];

export const loanApplicants = [
  { id: "LA-3301", name: ["রহিম উদ্দিন", "Rahim Uddin"], place: ["মহেশপুর, ঝিনাইদহ", "Maheshpur, Jhenaidah"], amount: 30000, purpose: ["বীজ ও সার", "Seed and fertiliser"], score: 712, sales: 68400, risk: "low", status: "pending" },
  { id: "LA-3298", name: ["সালমা বেগম", "Salma Begum"], place: ["চৌগাছা, যশোর", "Chaugachha, Jashore"], amount: 20000, purpose: ["সেচ পাম্প মেরামত", "Pump repair"], score: 688, sales: 41200, risk: "low", status: "pending" },
  { id: "LA-3290", name: ["নাসির আহমেদ", "Nasir Ahmed"], place: ["শেরপুর, বগুড়া", "Sherpur, Bogura"], amount: 40000, purpose: ["মরিচ চাষ", "Chilli cultivation"], score: 604, sales: 22800, risk: "medium", status: "pending" },
  { id: "LA-3285", name: ["আবুল কাশেম", "Abul Kashem"], place: ["বিরল, দিনাজপুর", "Biral, Dinajpur"], amount: 35000, purpose: ["ধান মাড়াই যন্ত্র ভাড়া", "Thresher rental"], score: 741, sales: 92500, risk: "low", status: "approved" },
  { id: "LA-3279", name: ["মো. জসিম", "Md. Jashim"], place: ["সদর, পাবনা", "Sadar, Pabna"], amount: 25000, purpose: ["পেঁয়াজ বীজ", "Onion seed"], score: 552, sales: 9800, risk: "high", status: "review" },
];

export const profileActivity = [
  { icon: "🛒", t: ["স্বপ্ন সুপারশপে ২০০ কেজি টমেটো বিক্রি", "Sold 200 kg tomato to Shwapno"], ago: ["আজ", "Today"] },
  { icon: "🔨", t: ["আমন ধানের নিলামে নতুন বিড ৳১,২৬৫", "New bid ৳1,265 on your Aman paddy auction"], ago: ["২ ঘণ্টা আগে", "2 h ago"] },
  { icon: "📷", t: ["টমেটো পাতা স্ক্যান: লেট ব্লাইট", "Scanned tomato leaf: late blight"], ago: ["গতকাল", "Yesterday"] },
  { icon: "🎓", t: ["AWD সেচ কোর্স সম্পন্ন", "Completed the AWD irrigation course"], ago: ["৩ দিন আগে", "3 days ago"] },
  { icon: "💳", t: ["ক্ষুদ্রঋণের শেষ কিস্তি পরিশোধ", "Paid final micro-loan instalment"], ago: ["২ সপ্তাহ আগে", "2 weeks ago"] },
];

// Labour (worker) dashboard sample data
export const worker = { name: ["আব্দুল করিম", "Abdul Karim"], place: ["যশোর", "Jashore"], skills: [["ধান রোপণ", "Rice transplanting"], ["সেচ", "Irrigation"], ["স্প্রে", "Spraying"]], wage: 600, rating: 4.8 };
export const workerJobs = [
  { id: "J-512", farmer: ["রহিম উদ্দিন", "Rahim Uddin"], place: ["মহেশপুর, ঝিনাইদহ", "Maheshpur, Jhenaidah"], task: ["আমন ধান কাটা", "Aman paddy harvest"], days: 3, start: ["২ ডিসেম্বর", "Dec 2"], km: 6, status: "new" },
  { id: "J-509", farmer: ["সালমা বেগম", "Salma Begum"], place: ["চৌগাছা, যশোর", "Chaugachha, Jashore"], task: ["বেগুন ক্ষেতে স্প্রে", "Spraying brinjal field"], days: 1, start: ["১ ডিসেম্বর", "Dec 1"], km: 3, status: "new" },
  { id: "J-503", farmer: ["আবুল কাশেম", "Abul Kashem"], place: ["ঝিকরগাছা, যশোর", "Jhikargachha, Jashore"], task: ["সেচ নালা তৈরি", "Digging irrigation channels"], days: 2, start: ["৫ ডিসেম্বর", "Dec 5"], km: 11, status: "accepted" },
];
export const workerWeek = [
  { d: ["শনি", "Sat"], job: ["সালমা বেগম", "Salma Begum"] }, { d: ["রবি", "Sun"], job: null }, { d: ["সোম", "Mon"], job: ["রহিম উদ্দিন", "Rahim Uddin"] },
  { d: ["মঙ্গল", "Tue"], job: ["রহিম উদ্দিন", "Rahim Uddin"] }, { d: ["বুধ", "Wed"], job: ["রহিম উদ্দিন", "Rahim Uddin"] }, { d: ["বৃহঃ", "Thu"], job: ["আবুল কাশেম", "Abul Kashem"] }, { d: ["শুক্র", "Fri"], job: null },
];
export const workerPayouts = [
  { who: ["মো. জসিম", "Md. Jashim"], task: ["আলু রোপণ", "Potato planting"], amt: 2400, ago: ["৩ দিন আগে", "3 days ago"] },
  { who: ["নাসির আহমেদ", "Nasir Ahmed"], task: ["মরিচ ক্ষেতে নিড়ানি", "Weeding chilli field"], amt: 1200, ago: ["৬ দিন আগে", "6 days ago"] },
  { who: ["রহিম উদ্দিন", "Rahim Uddin"], task: ["সেচ", "Irrigation"], amt: 1800, ago: ["১০ দিন আগে", "10 days ago"] },
];

// Expert dashboard sample data
export const expertMe = { name: ["কৃষিবিদ তানজিলা রহমান", "Agriculturist Tanzila Rahman"], role: ["উদ্ভিদ রোগতত্ত্ববিদ", "Plant pathologist"], place: ["ঝিনাইদহ", "Jhenaidah"], rating: 4.9 };
export const expertRequests = [
  { id: "C-881", farmer: ["রহিম উদ্দিন", "Rahim Uddin"], place: ["মহেশপুর", "Maheshpur"], crop: ["টমেটো", "Tomato"], emoji: "🍅", mode: "call", when: ["১০ মিনিট আগে", "10 min ago"], ai: ["লেট ব্লাইট · ৯১%", "Late blight · 91%"], text: ["পাতায় বাদামি দাগ, ৩ দিন ধরে বাড়ছে। ম্যানকোজেব দেব কি?", "Brown spots on leaves, spreading for 3 days. Should I use Mancozeb?"], urgent: true },
  { id: "C-879", farmer: ["করিম মিয়া", "Karim Mia"], place: ["মুন্সীগঞ্জ", "Munshiganj"], crop: ["আলু", "Potato"], emoji: "🥔", mode: "chat", when: ["৩৫ মিনিট আগে", "35 min ago"], ai: ["লেট ব্লাইট · ৭৮%", "Late blight · 78%"], text: ["আলুর পাতা কালো হয়ে কুঁকড়ে যাচ্ছে।", "Potato leaves turning black and curling."], urgent: true },
  { id: "C-874", farmer: ["নাসির আহমেদ", "Nasir Ahmed"], place: ["শেরপুর, বগুড়া", "Sherpur, Bogura"], crop: ["মরিচ", "Chilli"], emoji: "🌶️", mode: "video", when: ["১ ঘণ্টা আগে", "1 h ago"], ai: ["পাতা কোঁকড়ানো ভাইরাস · ৬৯%", "Leaf curl virus · 69%"], text: ["মরিচ গাছের পাতা কুঁকড়ে যাচ্ছে, ফুল ঝরে পড়ছে।", "Chilli leaves curling and flowers dropping."], urgent: false },
  { id: "C-866", farmer: ["সালমা বেগম", "Salma Begum"], place: ["চৌগাছা", "Chaugachha"], crop: ["বেগুন", "Brinjal"], emoji: "🍆", mode: "chat", when: ["গতকাল", "Yesterday"], ai: ["ডগা ও ফল ছিদ্রকারী · ৮৪%", "Shoot and fruit borer · 84%"], text: ["ফেরোমন ফাঁদ কতদিন পর পর বদলাব?", "How often should I change the pheromone lure?"], urgent: false, done: true },
];
export const expertSchedule = [
  { time: ["সকাল ১০:০০", "10:00 AM"], what: ["ভিডিও কল · নাসির আহমেদ", "Video call · Nasir Ahmed"] },
  { time: ["দুপুর ১২:৩০", "12:30 PM"], what: ["মাঠ পরিদর্শন · মহেশপুর ব্লক", "Field visit · Maheshpur block"] },
  { time: ["বিকাল ৩:০০", "3:00 PM"], what: ["লাইভ ক্লাস: শীতকালীন সবজির রোগ", "Live class: winter vegetable diseases"] },
];
export const replyTemplates = [
  ["ম্যানকোজেব ৮০ WP, প্রতি লিটারে ২ গ্রাম, ৭ দিন পর পর ২ বার স্প্রে করুন। আক্রান্ত পাতা তুলে পুঁতে ফেলুন।", "Spray Mancozeb 80 WP, 2 g per litre, twice, 7 days apart. Remove infected leaves and bury them."],
  ["আরও কাছ থেকে পাতার উপর ও নিচের দুটি ছবি পাঠান।", "Please send two close-up photos, of the top and underside of a leaf."],
  ["এটা গুরুতর মনে হচ্ছে, আমি কাল মাঠে আসব।", "This looks serious; I'll visit your field tomorrow."],
];
