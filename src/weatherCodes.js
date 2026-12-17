// WMO weather codes (as used by Open-Meteo) -> [Bangla, English, icon kind].
export function weatherKind(code) {
  if (code === 0) return [["পরিষ্কার", "Clear"], "sun"];
  if (code <= 2) return [["আংশিক মেঘলা", "Partly cloudy"], "sun"];
  if (code === 3) return [["মেঘলা", "Overcast"], "cloud"];
  if (code === 45 || code === 48) return [["কুয়াশা", "Fog"], "cloud"];
  if (code >= 95) return [["বজ্রবৃষ্টি", "Thunderstorm"], "rain"];
  if (code >= 51) return [["বৃষ্টি", "Rain"], "rain"];
  return [["মেঘলা", "Cloudy"], "cloud"];
}
