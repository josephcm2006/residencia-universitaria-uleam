import React, { useCallback, useEffect, useState } from 'react';

interface WeatherState {
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  isDay: boolean;
  tempMin: number | null;
  tempMax: number | null;
  updatedAt: string;
}

const OPEN_METEO_MANTA_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=-0.9526&longitude=-80.7454&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=America%2FGuayaquil';

function describeWeatherCode(code: number, isDay: boolean): { label: string; kind: 'sun' | 'cloud' | 'rain' | 'storm' } {
  if (code === 0) return { label: isDay ? 'Despejado' : 'Noche despejada', kind: 'sun' };
  if (code === 1 || code === 2) return { label: 'Parcialmente nublado', kind: 'cloud' };
  if (code === 3) return { label: 'Nublado', kind: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Neblina costera', kind: 'cloud' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: code >= 63 || code >= 81 ? 'Lluvia moderada' : 'Llovizna ligera', kind: 'rain' };
  }
  if (code >= 95) return { label: 'Tormenta eléctrica', kind: 'storm' };
  return { label: 'Clima costero', kind: 'cloud' };
}

function WeatherGlyph({ kind, isDay }: { kind: 'sun' | 'cloud' | 'rain' | 'storm'; isDay: boolean }) {
  if (kind === 'sun') {
    return isDay ? (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
    ) : (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#93C5FD" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      </svg>
    );
  }

  if (kind === 'rain' || kind === 'storm') {
    return (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
        <path d="M8 19v2" />
        <path d="M12 17v4" />
        <path d="M16 19v2" />
      </svg>
    );
  }

  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#E2E8F0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
    </svg>
  );
}

export default function ClimaMantaWidget() {
  const [weather, setWeather] = useState<WeatherState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchWeather = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const response = await fetch(OPEN_METEO_MANTA_URL);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const current = data?.current;
      if (!current || typeof current.temperature_2m !== 'number') {
        throw new Error('Respuesta climática incompleta');
      }

      const maxArr = data?.daily?.temperature_2m_max;
      const minArr = data?.daily?.temperature_2m_min;

      setWeather({
        temperature: Math.round(current.temperature_2m),
        apparentTemperature: Math.round(current.apparent_temperature ?? current.temperature_2m),
        humidity: Math.round(current.relative_humidity_2m ?? 0),
        windSpeed: Math.round(current.wind_speed_10m ?? 0),
        weatherCode: Number(current.weather_code ?? 2),
        isDay: current.is_day !== 0,
        tempMax: Array.isArray(maxArr) && typeof maxArr[0] === 'number' ? Math.round(maxArr[0]) : null,
        tempMin: Array.isArray(minArr) && typeof minArr[0] === 'number' ? Math.round(minArr[0]) : null,
        updatedAt: new Date().toLocaleTimeString('es-EC', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
      });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather();
  }, [fetchWeather]);

  const info = weather ? describeWeatherCode(weather.weatherCode, weather.isDay) : null;

  return (
    <aside className="weather-glass-card" aria-label="Clima actual en Manta, Campus ULEAM">
      <div className="weather-card-top">
        <div className="weather-location-pill">
          <span className="weather-live-dot" aria-hidden="true" />
          <span>Manta · Campus ULEAM</span>
        </div>
        <button
          type="button"
          className="weather-refresh-btn"
          onClick={fetchWeather}
          disabled={loading}
          title="Actualizar clima desde Open-Meteo"
          aria-label="Actualizar clima"
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={loading ? { animation: 'spin 1s linear infinite' } : undefined}
          >
            <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
          </svg>
        </button>
      </div>

      {loading && !weather ? (
        <div className="weather-loading">
          <span>Consultando clima en vivo (Open-Meteo)…</span>
        </div>
      ) : error && !weather ? (
        <div className="weather-fallback">
          <strong>Manta · Manabí</strong>
          <span>No se pudo consultar Open-Meteo en este momento.</span>
        </div>
      ) : weather && info ? (
        <>
          <div className="weather-main-row">
            <div className="weather-temp-group">
              <WeatherGlyph kind={info.kind} isDay={weather.isDay} />
              <strong className="weather-temp-value">{weather.temperature}°C</strong>
            </div>
            <div className="weather-condition-meta">
              <span className="weather-condition-label">{info.label}</span>
              <span className="weather-feels-like">Sensación {weather.apparentTemperature}°C</span>
            </div>
          </div>

          <div className="weather-stats-row">
            <span>Humedad {weather.humidity}%</span>
            <span>Viento {weather.windSpeed} km/h</span>
            {weather.tempMin !== null && weather.tempMax !== null && (
              <span>
                {weather.tempMin}° / {weather.tempMax}°
              </span>
            )}
          </div>

          <div className="weather-card-foot">
            <span>API Open-Meteo</span>
            <span>Actualizado {weather.updatedAt}</span>
          </div>
        </>
      ) : null}
    </aside>
  );
}
