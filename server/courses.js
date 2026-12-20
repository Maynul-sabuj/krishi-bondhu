// Course catalogue (content only). Progress is stored per user in course_progress.
// Each course lists one public YouTube video per lesson (an admin can replace them in Admin > Courses).
// The farmer marks each lesson done after watching.
export const COURSES = [
  {
    "id": 1,
    "videos": [{"title": "বীজ নির্বাচন · Choosing boro seed", "url": "https://youtu.be/QE-5gbP3hPo"}, {"title": "বীজতলা তৈরি · Seedbed", "url": "https://youtu.be/yP5YhbdqdZg"}, {"title": "কাদা, সার ও রোপণ · Puddling, fertiliser, transplanting", "url": "https://youtu.be/UMzjit2dnNI"}, {"title": "ব্রি ধান ৮৯ চাষ · BRRI dhan89", "url": "https://youtu.be/L2u63TkU8zw"}, {"title": "শেষ স্প্রে · Final spray", "url": "https://youtu.be/NOMEiol92eU"}],
    "cat": 1,
    "title_bn": "ব্রি ধানের আধুনিক চাষ পদ্ধতি",
    "title_en": "Modern BRRI rice cultivation",
    "level_bn": "শুরু",
    "level_en": "Beginner",
    "lessons": 8,
    "mins": 64,
    "by_bn": "BRRI প্রশিক্ষক দল",
    "by_en": "BRRI trainers",
    "emoji": "🌾"
  },
  {
    "id": 2,
    "videos": [{"title": "চারা উৎপাদন · Growing tomato seedlings", "url": "https://youtu.be/Xzw3mNssRpU"}, {"title": "মালচিং, সার ও রোপণ · Mulching, fertiliser, planting", "url": "https://youtu.be/xu2YYHk2S00"}, {"title": "মাচা তৈরির দুই পদ্ধতি · Two ways to build a trellis", "url": "https://youtu.be/hF2Wv7GiD2I"}, {"title": "মাচায় ফলন বাড়ানো · Trellis for higher yield", "url": "https://youtu.be/Khbe3ylx0As"}],
    "cat": 2,
    "title_bn": "মাচায় টমেটো ও লাউ চাষ",
    "title_en": "Trellis tomato and gourd farming",
    "level_bn": "মধ্যম",
    "level_en": "Intermediate",
    "lessons": 6,
    "mins": 45,
    "by_bn": "কৃষিবিদ তানজিলা রহমান",
    "by_en": "Tanzila Rahman",
    "emoji": "🍅"
  },
  {
    "id": 3,
    "videos": [{"title": "AWD কী · What is AWD", "url": "https://youtu.be/2S1i27-ac3k"}, {"title": "বোরোতে ৩০-৩৫% পানি সাশ্রয় · Saving water in boro", "url": "https://youtu.be/LdFQ481uypw"}, {"title": "পানির পাইপ বসানো · Installing the water pipe", "url": "https://youtu.be/bzSn4PW5gn8"}, {"title": "কৃষকের অভিজ্ঞতা · Farmers' experience", "url": "https://youtu.be/Dcg5PPiiJ3o"}],
    "cat": 3,
    "title_bn": "AWD: কম পানিতে ধান সেচ",
    "title_en": "AWD: rice irrigation with less water",
    "level_bn": "শুরু",
    "level_en": "Beginner",
    "lessons": 4,
    "mins": 28,
    "by_bn": "DAE সম্প্রসারণ",
    "by_en": "DAE extension",
    "emoji": "💧"
  },
  {
    "id": 4,
    "videos": [{"title": "মাটি পরীক্ষার গুরুত্ব · Why test soil", "url": "https://youtu.be/qr1zwH_7gH4"}, {"title": "মাটির নমুনা সংগ্রহ · Collecting a soil sample", "url": "https://youtu.be/QjA6W3zFGe4"}, {"title": "মাটি পরীক্ষার পদ্ধতি · How soil is tested", "url": "https://youtu.be/lGYivB6Az6U"}, {"title": "কোন সমস্যায় কোন সার · Which fertiliser for which problem", "url": "https://youtu.be/GNjM1M_fE-M"}],
    "cat": 4,
    "title_bn": "মাটি পরীক্ষা ও সুষম সার",
    "title_en": "Soil testing and balanced fertiliser",
    "level_bn": "মধ্যম",
    "level_en": "Intermediate",
    "lessons": 5,
    "mins": 40,
    "by_bn": "SRDI বিশেষজ্ঞ",
    "by_en": "SRDI specialist",
    "emoji": "🧪"
  },
  {
    "id": 5,
    "videos": [{"title": "আইপিএম কী ও কেন · What and why IPM", "url": "https://youtu.be/5x7t-ugGMrE"}, {"title": "রোগবালাই দমন · Keeping disease down", "url": "https://youtu.be/J4jqQcAg83M"}, {"title": "ফেরোমন ফাঁদ · Pheromone traps", "url": "https://youtu.be/oL8EcQb63QQ"}, {"title": "মাছি পোকা দমন · Controlling fruit fly", "url": "https://youtu.be/cvlhwNHU0CI"}],
    "cat": 5,
    "title_bn": "সমন্বিত বালাই ব্যবস্থাপনা (IPM)",
    "title_en": "Integrated pest management (IPM)",
    "level_bn": "উন্নত",
    "level_en": "Advanced",
    "lessons": 7,
    "mins": 58,
    "by_bn": "ড. মাহমুদুল হাসান",
    "by_en": "Dr. Mahmudul Hasan",
    "emoji": "🐛"
  },
  {
    "id": 6,
    "videos": [{"title": "আয়-ব্যয়ের হিসাব রাখা · Keeping an income and expense record", "url": "https://youtu.be/DPNrzPwF_TA"}, {"title": "উৎপাদন খরচ ও লাভ · Production cost and profit", "url": "https://youtu.be/vhvatEs3VrM"}, {"title": "কৃষকের লাভের হিসাব · A farmer's profit calculation", "url": "https://youtu.be/M0pIu6bB4LQ"}, {"title": "খামারের হিসাবের স্প্রেডশিট · Farm expenses spreadsheet", "url": "https://youtu.be/6yY9vaB9tXA"}],
    "cat": 6,
    "title_bn": "ফসলের হিসাব ও ন্যায্য দাম",
    "title_en": "Farm bookkeeping and fair pricing",
    "level_bn": "শুরু",
    "level_en": "Beginner",
    "lessons": 5,
    "mins": 35,
    "by_bn": "কৃষি বন্ধু টিম",
    "by_en": "Krishi Bondhu team",
    "emoji": "📒"
  }
];
