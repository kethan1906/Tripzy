/**
 * Weather lookups.
 *
 * Uses OpenWeather when OPENWEATHER_API_KEY is set, otherwise Open-Meteo, which needs no key.
 * If the provider cannot be reached the caller gets a 503: weather is never made up.
 */

const axios = require('axios');
const { getDestination } = require('../data/destinations');
const { HttpError } = require('../utils/http');
const logger = require('../utils/logger');

const TIMEOUT_MS = 8000;
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const cache = new Map();

const WET = ['rain', 'drizzle', 'thunderstorm', 'snow'];
const isWet = (condition) => WET.includes(condition);

/** WMO weather codes as used by Open-Meteo, ordered by upper bound. */
const WMO = [
  [0, 'clear', 'Clear sky'], [2, 'clouds', 'Partly cloudy'], [3, 'clouds', 'Overcast'], [48, 'fog', 'Fog'],
  [57, 'drizzle', 'Drizzle'], [67, 'rain', 'Rain'], [77, 'snow', 'Snow'], [82, 'rain', 'Rain showers'],
  [86, 'snow', 'Snow showers'], [99, 'thunderstorm', 'Thunderstorm']
];
const fromWmo = (code) => {
  const [, condition, description] = WMO.find(([max]) => code <= max) || WMO[1];
  return { condition, description };
};

const openWeatherCondition = (main) => {
  const name = main.toLowerCase();
  return ['mist', 'haze', 'smoke'].includes(name) ? 'fog' : name;
};

const getJson = async (url, params) => (await axios.get(url, { params, timeout: TIMEOUT_MS })).data;

/** Resolve a request to { name, lat, lon }, geocoding cities that are not in the curated list. */
const resolvePlace = async ({ city, lat, lon }) => {
  if (lat !== undefined && lon !== undefined) return { name: city || 'Your location', lat: Number(lat), lon: Number(lon) };
  const known = getDestination(city);
  if (known) return { name: known.city, lat: known.coordinates.lat, lon: known.coordinates.lng };
  const data = await getJson('https://geocoding-api.open-meteo.com/v1/search', { name: city.split(',')[0].trim(), count: 1 });
  const hit = data.results?.[0];
  if (!hit) throw new HttpError(404, 'City not found.');
  return { name: hit.name, lat: hit.latitude, lon: hit.longitude };
};

const openMeteo = {
  async current({ name, lat, lon }) {
    const { current } = await getJson('https://api.open-meteo.com/v1/forecast', {
      latitude: lat, longitude: lon, wind_speed_unit: 'ms',
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m'
    });
    return {
      city: name, ...fromWmo(current.weather_code),
      temperature: Math.round(current.temperature_2m),
      feelsLike: Math.round(current.apparent_temperature),
      humidity: current.relative_humidity_2m,
      windSpeed: current.wind_speed_10m
    };
  },
  async forecast({ lat, lon }, days) {
    const { daily } = await getJson('https://api.open-meteo.com/v1/forecast', {
      latitude: lat, longitude: lon, timezone: 'auto', forecast_days: days,
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    });
    return daily.time.map((date, i) => ({
      date, ...fromWmo(daily.weather_code[i]),
      temperature: { min: Math.round(daily.temperature_2m_min[i]), max: Math.round(daily.temperature_2m_max[i]) },
      precipitation: daily.precipitation_probability_max[i] ?? 0
    }));
  }
};

const openWeather = {
  url: 'https://api.openweathermap.org/data/2.5',
  params: ({ lat, lon }) => ({ lat, lon, units: 'metric', appid: process.env.OPENWEATHER_API_KEY }),
  async current(place) {
    const data = await getJson(`${this.url}/weather`, this.params(place));
    return {
      city: place.name,
      condition: openWeatherCondition(data.weather[0].main), description: data.weather[0].description,
      temperature: Math.round(data.main.temp), feelsLike: Math.round(data.main.feels_like),
      humidity: data.main.humidity, windSpeed: data.wind.speed
    };
  },
  // The free plan returns 3-hour steps for five days; they are grouped into calendar days here.
  async forecast(place, days) {
    const { list } = await getJson(`${this.url}/forecast`, this.params(place));
    const byDay = new Map();
    list.forEach((item) => {
      const date = item.dt_txt.slice(0, 10);
      byDay.set(date, [...(byDay.get(date) || []), item]);
    });
    return [...byDay].slice(0, days).map(([date, items]) => {
      const midday = items[Math.floor(items.length / 2)].weather[0];
      return {
        date, condition: openWeatherCondition(midday.main), description: midday.description,
        temperature: {
          min: Math.round(Math.min(...items.map((i) => i.main.temp_min))),
          max: Math.round(Math.max(...items.map((i) => i.main.temp_max)))
        },
        precipitation: Math.round(Math.max(...items.map((i) => i.pop || 0)) * 100)
      };
    });
  }
};

const cached = async (key, load) => {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = await load();
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { at: Date.now(), value });
  return value;
};

const lookup = async (kind, query, days) => {
  if (!query.city && (query.lat === undefined || query.lon === undefined)) {
    throw new HttpError(400, 'Provide a city, or lat and lon.');
  }
  const [name, provider] = process.env.OPENWEATHER_API_KEY ? ['OpenWeather', openWeather] : ['Open-Meteo', openMeteo];
  const round = (v) => (v === undefined ? '' : Number(v).toFixed(2));
  const key = [kind, name, query.city?.toLowerCase(), round(query.lat), round(query.lon), days].join('|');
  try {
    const value = await cached(key, async () => provider[kind](await resolvePlace(query), days));
    return { provider: name, value };
  } catch (err) {
    if (err instanceof HttpError) throw err;
    logger.warn(`${name} ${kind} request failed: ${err.message}`);
    throw new HttpError(503, 'Weather service is unavailable right now.');
  }
};

const getCurrent = async (query) => {
  const { provider, value } = await lookup('current', query);
  return { provider, weather: value };
};

const getForecast = async (query, days = 5) => {
  const { provider, value } = await lookup('forecast', query, Math.min(16, Math.max(1, days)));
  return { provider, forecast: value };
};

module.exports = { getCurrent, getForecast, isWet, clearCache: () => cache.clear() };
