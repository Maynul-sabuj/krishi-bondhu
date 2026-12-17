// Weather from Open-Meteo (free for non-commercial use, no key). Forecasts are cached for 30 minutes
// per district; if the service is down the last good forecast is served, else the caller gets null.
export const DISTRICT_COORDS = {
  Jhenaidah: [23.54, 89.17], Jashore: [23.17, 89.21], Dinajpur: [25.63, 88.64],
  Bogura: [24.85, 89.37], Munshiganj: [23.55, 90.53], Rangpur: [25.75, 89.25],
};
export const DEFAULT_DISTRICT = "Jhenaidah";
const TTL_MS = 30 * 60 * 1000;
const cache = new Map();
export const clearWeatherCache = () => cache.clear();

// Heavy rain: a high chance, or a lot of rain, on any of the next 5 days.
export const ALERT_PROB = 70;
export const ALERT_MM = 25;
export function rainAlert(days) {
  const d = days.slice(0, 5).find((x) => x.rain >= ALERT_PROB || x.mm >= ALERT_MM);
  return d ? { date: d.date, prob: d.rain, mm: d.mm } : null;
}

export async function getForecast(district) {
  const name = Object.hasOwn(DISTRICT_COORDS, district) ? district : DEFAULT_DISTRICT;
  const hit = cache.get(name);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;
  const [lat, lon] = DISTRICT_COORDS[name];
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`
    + "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,weather_code&timezone=Asia%2FDhaka&forecast_days=7";
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`weather service ${res.status}`);
    const j = await res.json();
    const d = j.daily;
    const days = d.time.map((date, i) => ({
      date, tmax: Math.round(d.temperature_2m_max[i]), tmin: Math.round(d.temperature_2m_min[i]),
      rain: d.precipitation_probability_max[i] ?? 0, mm: Math.round((d.precipitation_sum[i] ?? 0) * 10) / 10, code: d.weather_code[i],
    }));
    const data = {
      district: name, source: "Open-Meteo", fetched_at: new Date().toISOString(),
      current: { temp: Math.round(j.current.temperature_2m), code: j.current.weather_code },
      days, alert: rainAlert(days),
    };
    cache.set(name, { at: Date.now(), data });
    return data;
  } catch {
    return hit?.data ?? null; // stale is better than nothing
  }
}
