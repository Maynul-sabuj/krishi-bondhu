// Free-to-use photos from Pexels (https://www.pexels.com/license/). Credits are also listed in README.md.
// `npm run fetch-photos` downloads them into public/photos so the site serves them itself.
// If a local copy is missing, the Pexels CDN is used; if that also fails, the SVG illustration is shown.
export const photos = {
  hero: { id: 9091822, by: "Shardar Tarikul Islam", alt: ["সূর্যোদয়ে ধানক্ষেতে একজন প্রবীণ কৃষক", "Elderly farmer inspecting rice plants at sunrise"] },
  paddy: { id: 11621573, by: "Shuvrasankha Paul", alt: ["সবুজ ধানক্ষেতে কাজ করছেন দুইজন কৃষক", "Two farmers working in a green paddy field"] },
  harvest: { id: 35069664, by: "Musaddek Sayek", alt: ["মাড়াই যন্ত্রে ফসল তুলছেন বাংলাদেশি কৃষকরা", "Bangladeshi farmers harvesting with a threshing machine"] },
  woman: { id: 2321837, by: "K", alt: ["ধানক্ষেতে হাসিমুখে একজন নারী কৃষক", "Smiling woman farmer harvesting rice"] },
  fertilizer: { id: 18185333, by: "Nirjon Nakib", alt: ["ফসলের মাঠে সার ছিটাচ্ছেন একজন তরুণ কৃষক", "Young farmer spreading fertiliser on a crop field"] },
  sack: { id: 9328359, by: "Simon Reza", alt: ["মাথায় বস্তা নিয়ে ধানক্ষেত দিয়ে হাঁটছেন একজন কৃষক", "Farmer carrying a sack through a rice field"] },
};

export const photoSources = (key, w = 1920) => {
  const { id } = photos[key];
  return [`./photos/${key}.jpg`, `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`];
};
