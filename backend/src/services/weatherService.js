import { WeatherReport } from '../models/WeatherReport.js';

const WMO_LABELS = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Slight snow',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
};

const estimateRainfallRisk = ({ precipitationMm = 0, rainMm = 0, weatherCode = 0, windSpeedKmh = 0 }) => {
  const wet = Math.max(precipitationMm || 0, rainMm || 0);
  if (wet >= 15 || [82, 96, 99].includes(weatherCode)) {
    return {
      level: 'High',
      note: 'Model-generated indicator: elevated precipitation/storm intensity observed. Not an official flood alert — monitor local meteorological authorities.',
    };
  }
  if (wet >= 5 || [65, 81, 95].includes(weatherCode) || windSpeedKmh >= 45) {
    return {
      level: 'Elevated',
      note: 'Model-generated indicator: moderate-to-heavy rain or strong gusts observed. Localized waterlogging or fallen branches may occur.',
    };
  }
  if (wet > 0.5 || [53, 55, 61, 63, 80].includes(weatherCode)) {
    return {
      level: 'Moderate',
      note: 'Model-generated indicator: active light-to-moderate rain observed.',
    };
  }
  return {
    level: 'Low',
    note: 'Model-generated indicator: no heavy rainfall currently observed at these coordinates. Always verify official advisories.',
  };
};

export const fetchAndStoreWeather = async ({ latitude, longitude, locationLabel = '', userId = null }) => {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(latitude)}` +
    `&longitude=${encodeURIComponent(longitude)}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m` +
    `&daily=precipitation_sum,rain_sum,weather_code&forecast_days=3&timezone=auto`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  let data;
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Weather API error (${res.status})`);
    data = await res.json();
  } finally {
    clearTimeout(timeout);
  }

  const current = data.current || {};
  const weatherCode = current.weather_code ?? null;
  const condition = WMO_LABELS[weatherCode] || 'Observed conditions';
  const riskEstimate = estimateRainfallRisk({
    precipitationMm: current.precipitation ?? 0,
    rainMm: current.rain ?? 0,
    weatherCode,
    windSpeedKmh: current.wind_speed_10m ?? 0,
  });

  const saved = await WeatherReport.create({
    latitude,
    longitude,
    locationLabel,
    source: 'open-meteo',
    observationTime: current.time ? new Date(current.time) : new Date(),
    temperatureC: current.temperature_2m ?? null,
    apparentTempC: current.apparent_temperature ?? null,
    humidityPercent: current.relative_humidity_2m ?? null,
    precipitationMm: current.precipitation ?? null,
    rainMm: current.rain ?? null,
    windSpeedKmh: current.wind_speed_10m ?? null,
    weatherCode,
    condition,
    riskEstimate,
    fetchedBy: userId,
  });

  const forecast = (data.daily?.time || []).map((day, idx) => ({
    date: day,
    precipitationSumMm: data.daily?.precipitation_sum?.[idx] ?? null,
    rainSumMm: data.daily?.rain_sum?.[idx] ?? null,
    weatherCode: data.daily?.weather_code?.[idx] ?? null,
    condition: WMO_LABELS[data.daily?.weather_code?.[idx]] || 'Forecast',
  }));

  return {
    observation: saved,
    forecast,
    disclaimer:
      'Live observation data retrieved from Open-Meteo. Risk indicator is a simplified model estimate, NOT an official government weather alert or confirmed flood prediction.',
  };
};
