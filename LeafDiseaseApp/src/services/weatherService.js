// Free weather data from Open-Meteo (no API key, no subscription).
export const DISTRICTS = [
  { name: "Thanjavur", lat: 10.787, lon: 79.139 },
  { name: "Tiruchirappalli", lat: 10.79, lon: 78.705 },
  { name: "Madurai", lat: 9.925, lon: 78.12 },
  { name: "Virudhunagar", lat: 9.587, lon: 77.957 },
  { name: "Coimbatore", lat: 11.017, lon: 76.956 },
  { name: "Erode", lat: 11.341, lon: 77.717 },
];

export async function fetchForecast(lat, lon) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation",
    hourly: "temperature_2m,relative_humidity_2m,precipitation_probability,wind_speed_10m",
    daily: "temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean,precipitation_probability_max",
    timezone: "auto",
    forecast_days: "7",
  });
  let res;
  try {
    res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  } catch (err) {
    throw new Error("Cannot reach the weather service. Check your internet connection and try again.", { cause: err });
  }
  if (!res.ok) throw new Error("Weather service is unavailable right now. Please try again later.");
  return res.json();
}

// Hours today (06:00-18:00) that are suitable for spraying: light wind and low rain chance.
export function sprayWindows(hourly) {
  const today = new Date().toISOString().slice(0, 10);
  const rows = [];
  hourly.time.forEach((time, i) => {
    if (!time.startsWith(today)) return;
    const hour = Number(time.slice(11, 13));
    if (hour < 6 || hour > 18 || hour % 2 !== 0) return;
    const wind = hourly.wind_speed_10m[i];
    const rain = hourly.precipitation_probability[i];
    rows.push({
      hour,
      wind,
      rain,
      status: wind < 15 && rain < 20 ? "good" : rain >= 40 ? "rain" : "marginal",
    });
  });
  return rows;
}

// Simple, explained rule (not a trained model): damp, rainy days favour fungal disease.
export function fungalRisk(humidityMean, rainChanceMax) {
  if (humidityMean >= 85 && rainChanceMax >= 40) return "high";
  if (humidityMean >= 80 || rainChanceMax >= 60) return "moderate";
  return "low";
}
