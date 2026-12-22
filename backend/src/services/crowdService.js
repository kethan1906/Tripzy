/**
 * Crowd predictions from the ML service, with a rule-based estimate when it is unreachable.
 * Every prediction says where it came from: source is "model" or "rules".
 */

const axios = require('axios');
const { getDestination } = require('../data/destinations');
const { wallTime } = require('../utils/geo');
const logger = require('../utils/logger');

const TIMEOUT_MS = 8000;

/** Map an attraction to one of the location types the model was trained on. */
const locationTypeFor = (attraction) => {
  if (/beach/i.test(attraction.name)) return 'beach';
  if (attraction.type === 'culture' && attraction.indoor) return 'museum';
  return { food: 'market', nature: 'park', shopping: 'shopping_mall' }[attraction.type] || 'tourist_spot';
};

/**
 * Crowds depend on the clock at the destination. An instant (with Z or an offset) is converted to
 * the city's local time; a bare local time is used as it is.
 */
const localTime = (city, datetime) => {
  const value = datetime || new Date().toISOString();
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(value)) return value;
  return wallTime(new Date(value), getDestination(city)?.timezone || 'UTC');
};

const recommendationFor = (level) => ({
  high: 'High crowds expected. Early morning or evening is usually quieter.',
  medium: 'Moderate crowds expected. Weekday mornings are usually quieter.',
  low: 'Low crowds expected. A good time to visit.'
}[level]);

const ruleBased = ({ datetime }) => {
  const at = new Date(`${datetime.slice(0, 19)}Z`);
  const hour = at.getUTCHours();
  const weekend = [0, 6].includes(at.getUTCDay());
  let score = 20;
  if (hour >= 9 && hour <= 20) score += 20;
  if (hour >= 10 && hour <= 17) score += 20;
  if (weekend) score += 20;
  const level = score > 65 ? 'high' : score > 40 ? 'medium' : 'low';
  return {
    level, score, confidence: null, source: 'rules',
    peakHours: weekend ? ['11:00', '14:00', '16:00'] : ['12:00', '17:00'],
    recommendation: recommendationFor(level)
  };
};

/** Predict several { location, datetime, locationType, weather } requests in one call. */
const predictMany = async (requests) => {
  const items = requests.map((r) => ({ ...r, datetime: localTime(r.location, r.datetime) }));
  if (items.length === 0) return [];
  try {
    const { data } = await axios.post(`${process.env.ML_SERVICE_URL || 'http://localhost:8000'}/predict/crowd/batch`, {
      predictions: items.map((r) => ({
        location: r.location, datetime: r.datetime,
        location_type: r.locationType || 'tourist_spot', weather: r.weather || 'clear'
      }))
    }, { timeout: TIMEOUT_MS });
    return data.results.map((p) => ({
      level: p.level, score: Math.round(p.score), confidence: p.confidence, source: 'model',
      peakHours: p.peak_hours, recommendation: recommendationFor(p.level)
    }));
  } catch (err) {
    logger.warn(`ML service unavailable, using rule-based crowd estimate: ${err.message}`);
    return items.map(ruleBased);
  }
};

const predict = async (request) => (await predictMany([request]))[0];

/** Predicted crowd level at each curated attraction of a city. */
const getHotspots = async (destination, datetime) => {
  const predictions = await predictMany(destination.attractions.map((a) => ({
    location: destination.city, datetime, locationType: locationTypeFor(a)
  })));
  return destination.attractions.map((a, i) => ({
    name: a.name, address: a.address, ...a.coordinates,
    crowdLevel: predictions[i].level, crowdScore: predictions[i].score, source: predictions[i].source
  }));
};

module.exports = { predict, predictMany, getHotspots, locationTypeFor };
