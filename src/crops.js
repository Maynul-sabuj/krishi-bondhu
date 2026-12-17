// Crops buyers can ask for. `en` is what the database stores and matches on.
export const CROPS = [
  ["টমেটো", "Tomato"], ["বেগুন", "Brinjal"], ["আলু", "Potato"], ["কাঁচা মরিচ", "Green chilli"], ["ধান (ব্রি-২৮)", "Paddy (BRRI-28)"],
];
export const cropLabel = (en) => CROPS.find((c) => c[1].toLowerCase() === en.toLowerCase()) ?? [en, en];
