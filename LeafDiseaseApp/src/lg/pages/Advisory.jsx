import { useEffect, useState } from "react";
import { MapPin, Droplets, Wind, CloudRain, Thermometer, Loader2 } from "lucide-react";
import { DISTRICTS, fetchForecast, sprayWindows, fungalRisk } from "../../services/weatherService";
import { useApp } from "../useApp";
import { t } from "../i18n";

export default function Advisory() {
  const { lang } = useApp();
  const day = new Intl.DateTimeFormat(lang === "ta" ? "ta-IN" : "en-IN", { weekday: "short", day: "numeric", month: "short" });
  const [district, setDistrict] = useState(DISTRICTS[0]);
  const [forecast, setForecast] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);

  // Load the forecast whenever the chosen place changes. State is only set from the async callbacks.
  useEffect(() => {
    let active = true;
    fetchForecast(district.lat, district.lon)
      .then((data) => {
        if (!active) return;
        setForecast(data);
        setError("");
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("weather_error");
        setForecast(null);
        setLoading(false);
      });
    return () => { active = false; };
  }, [district, retry]);

  const chooseDistrict = (place) => {
    setLoading(true);
    setDistrict(place);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) { setError("adv_location_denied"); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { name: null, lat: pos.coords.latitude, lon: pos.coords.longitude };
        chooseDistrict(here);
      },
      () => setError("adv_location_denied"),
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const now = forecast?.current;
  const windows = forecast ? sprayWindows(forecast.hourly) : [];
  const days = forecast ? forecast.daily.time.map((time, i) => ({
    time,
    tmax: forecast.daily.temperature_2m_max[i],
    tmin: forecast.daily.temperature_2m_min[i],
    humidity: forecast.daily.relative_humidity_2m_mean[i],
    rain: forecast.daily.precipitation_probability_max[i],
    risk: fungalRisk(forecast.daily.relative_humidity_2m_mean[i], forecast.daily.precipitation_probability_max[i]),
  })) : [];
  const riskLabel = { low: t(lang, "adv_low"), moderate: t(lang, "adv_moderate"), high: t(lang, "adv_high") };
  const riskClass = { low: "", moderate: "lg-badge-warn", high: "lg-badge-danger" };
  const windowLabel = { good: t(lang, "adv_good"), marginal: t(lang, "adv_marginal"), rain: t(lang, "adv_avoid") };
  const dotClass = { good: "lg-dot-good", marginal: "lg-dot-marginal", rain: "lg-dot-rain" };

  return (
    <div className="field-advisory">
      <h1 className="lg-h1">{t(lang, "adv_title")}</h1>
      <p className="lg-sub">{t(lang, "weather_source")} · {district.name ?? t(lang, "adv_my_location")}</p>

      <div className="lg-toolbar">
        <label className="lg-label">
          {t(lang, "adv_district")}
          <select className="lg-select" value={DISTRICTS.includes(district) ? district.name : "custom"}
            onChange={(e) => chooseDistrict(DISTRICTS.find((d) => d.name === e.target.value))}>
            {DISTRICTS.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
            {!DISTRICTS.includes(district) && <option value="custom">{district.name ?? t(lang, "adv_my_location")}</option>}
          </select>
        </label>
        <button className="lg-btn lg-btn-ghost" onClick={useMyLocation} type="button" style={{ alignSelf: "end" }}>
          <MapPin size={16} /> {t(lang, "adv_use_location")}
        </button>
      </div>

      {error && (
        <div className="lg-alert lg-alert-error" role="alert" style={{ marginBottom: 14 }}>
          {t(lang, error)}{" "}
          <button className="lg-chip-btn" type="button" onClick={() => { setLoading(true); setRetry(v => v + 1); }}>
            {t(lang, "weather_retry")}
          </button>
        </div>
      )}
      {loading && (
        <div className="lg-card lg-card-pad" aria-busy="true" role="status">
          <span className="lg-row"><Loader2 size={18} className="lg-spin" /> {t(lang, "adv_loading")}</span>
          <div className="lg-skeleton" style={{ width: "60%" }} />
          <div className="lg-skeleton" style={{ width: "85%" }} />
          <div className="lg-skeleton" style={{ width: "40%" }} />
        </div>
      )}

      {forecast && now && (
        <>
          <div className="lg-grid-2">
            <section className="lg-card lg-card-pad">
              <h2 className="lg-h2">{t(lang, "adv_now")}</h2>
              <div className="lg-stats">
                <div className="lg-stat"><span className="lg-muted"><Thermometer size={14} /> {t(lang, "adv_temp")}</span><strong>{now.temperature_2m}°C</strong></div>
                <div className="lg-stat"><span className="lg-muted"><Droplets size={14} /> {t(lang, "adv_humidity")}</span><strong>{now.relative_humidity_2m}%</strong></div>
                <div className="lg-stat"><span className="lg-muted"><Wind size={14} /> {t(lang, "adv_wind")}</span><strong>{now.wind_speed_10m} km/h</strong></div>
                <div className="lg-stat"><span className="lg-muted"><CloudRain size={14} /> {t(lang, "adv_rain")}</span><strong>{now.precipitation} mm</strong></div>
              </div>
            </section>

            <section className="lg-card lg-card-pad">
              <h2 className="lg-h2">{t(lang, "adv_spray")}</h2>
              {windows.length === 0 && <p className="lg-muted">—</p>}
              {windows.map((w) => (
                <div key={w.hour} className="lg-hour">
                  <span>{String(w.hour).padStart(2, "0")}:00</span>
                  <span className="lg-muted">{w.wind} km/h · {w.rain}% {t(lang, "weather_rain_short")}</span>
                  <span><span className={`lg-dot ${dotClass[w.status]}`} />{windowLabel[w.status]}</span>
                </div>
              ))}
            </section>
          </div>

          <section className="lg-card lg-card-pad" style={{ marginTop: 16 }}>
            <h2 className="lg-h2">{t(lang, "adv_week")}</h2>
            <p className="lg-muted" style={{ marginTop: 0 }}>{t(lang, "adv_risk_note")}</p>
            <div className="lg-days">
              {days.map((d) => (
                <div key={d.time} className="lg-day">
                  <strong>{day.format(new Date(d.time))}</strong>
                  <span>{Math.round(d.tmin)}° / {Math.round(d.tmax)}°</span>
                  <span className="lg-muted">{t(lang, "weather_humidity_short")} {Math.round(d.humidity)}%</span>
                  <span className="lg-muted">{t(lang, "weather_rain_short")} {d.rain}%</span>
                  <span className={`lg-badge ${riskClass[d.risk]}`}>{riskLabel[d.risk]}</span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
