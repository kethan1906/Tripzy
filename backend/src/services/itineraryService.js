/**
 * Itinerary generation: a rule-based planner over curated attractions.
 *
 * For each day it picks unvisited attractions that match the traveller's interests, orders them to keep
 * distances short, fits them around meals, keeps entry fees inside the daily budget where it can, and
 * attaches a crowd prediction for the hour of each visit.
 */

const { getDestination, listCities } = require('../data/destinations');
const { haversineKm, isoDate, addDays } = require('../utils/geo');
const { HttpError } = require('../utils/http');
const { predictMany, locationTypeFor } = require('./crowdService');

const INTEREST_TYPES = {
  culture: ['culture', 'history'], history: ['history', 'culture'], nature: ['nature'], adventure: ['activity'],
  food: ['food'], shopping: ['shopping'], photography: ['sightseeing', 'nature'], wellness: ['nature'],
  nightlife: ['food', 'shopping'], sports: ['activity']
};
const MEALS = { budget: { lunch: 12, dinner: 18 }, comfort: { lunch: 22, dinner: 35 }, luxury: { lunch: 45, dinner: 75 } };
const DAY_START = 9 * 60;
const LUNCH_AT = 13 * 60;
const LAST_VISIT_ENDS = 19 * 60;
const TRAVEL_GAP = 30;
const MAX_VISITS = 3;

const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const roundUp = (minutes) => Math.ceil(minutes / 15) * 15;

const requireDestinations = (names) => names.map((name) => {
  const found = getDestination(name);
  if (!found) throw new HttpError(422, `No attraction data for "${name}" yet. Supported cities: ${listCities().join(', ')}.`);
  return found;
});

/** Attractions that match the interests come first; the rest follow so that long trips stay varied. */
const rankAttractions = (destination, interests) => {
  const wanted = new Set(interests.flatMap((i) => INTEREST_TYPES[i] || []));
  const matches = destination.attractions.filter((a) => wanted.has(a.type));
  return [...matches, ...destination.attractions.filter((a) => !wanted.has(a.type))];
};

/** Take the day's attractions from the queue, preferring ones that fit the remaining entry-fee budget. */
const takeForDay = (queue, destination, feeBudget, groupSize) => {
  const picked = [];
  let minutes = 0;
  let spent = 0;
  const fits = (a) => minutes + a.duration + TRAVEL_GAP * picked.length <= LAST_VISIT_ENDS - DAY_START - 90;
  while (picked.length < MAX_VISITS) {
    const affordable = queue.findIndex((a) => fits(a) && spent + a.cost * groupSize <= feeBudget);
    // The first visit of the day is kept even over budget, so no day is empty.
    const index = affordable >= 0 ? affordable : picked.length === 0 ? 0 : -1;
    if (index < 0 || queue.length === 0) break;
    const [next] = queue.splice(index, 1);
    picked.push(next);
    minutes += next.duration;
    spent += next.cost * groupSize;
  }
  // Order by nearest neighbour from the first pick.
  const ordered = picked.splice(0, 1);
  while (picked.length) {
    const here = ordered[ordered.length - 1].coordinates;
    picked.sort((a, b) => haversineKm(here, a.coordinates) - haversineKm(here, b.coordinates));
    ordered.push(picked.shift());
  }
  return ordered;
};

const visit = (attraction, start, groupSize) => ({
  time: clock(start), title: attraction.name, description: `Visit ${attraction.name}`,
  location: { name: attraction.name, address: attraction.address, coordinates: attraction.coordinates },
  duration: attraction.duration,
  category: { food: 'food', shopping: 'shopping', activity: 'activity' }[attraction.type] || 'sightseeing',
  estimatedCost: attraction.cost * groupSize,
  weatherDependant: !attraction.indoor
});

const meal = (name, start, near, cost, duration) => ({
  time: clock(start), title: name, description: `${name} near ${near.name}`,
  location: { name: `Near ${near.name}`, address: near.address, coordinates: near.coordinates },
  duration, category: 'food', estimatedCost: cost, weatherDependant: false
});

const planDay = (attractions, travelStyle, groupSize) => {
  const prices = MEALS[travelStyle];
  const activities = [];
  let cursor = DAY_START;
  let hadLunch = false;
  let last = attractions[0];
  const eatLunch = () => {
    const at = Math.max(LUNCH_AT, cursor);
    activities.push(meal('Lunch', at, last, prices.lunch * groupSize, 60));
    cursor = at + 60 + TRAVEL_GAP;
    hadLunch = true;
  };
  attractions.forEach((attraction, i) => {
    if (!hadLunch && i > 0 && cursor + attraction.duration > LUNCH_AT + TRAVEL_GAP) eatLunch();
    activities.push(visit(attraction, cursor, groupSize));
    last = attraction;
    cursor = roundUp(cursor + attraction.duration + TRAVEL_GAP);
  });
  if (!hadLunch) eatLunch();
  activities.push(meal('Dinner', Math.max(LAST_VISIT_ENDS, cursor), last, prices.dinner * groupSize, 90));
  return activities;
};

const costOf = (activities) => activities.reduce((sum, a) => sum + (a.estimatedCost || 0), 0);
const isVisit = (activity) => !['Lunch', 'Dinner'].includes(activity.title);
const attractionByName = (city, name) => getDestination(city)?.attractions.find((a) => a.name === name);

/** Set crowd levels on every visit, and a day-level forecast, from one batch prediction. */
const applyCrowds = async (days) => {
  const visits = days.flatMap((day) => day.activities.filter(isVisit).map((activity) => ({ day, activity })));
  const predictions = await predictMany(visits.map(({ day, activity }) => {
    const attraction = attractionByName(day.location, activity.title);
    return {
      location: day.location, datetime: `${isoDate(day.date)}T${activity.time}:00`,
      locationType: attraction ? locationTypeFor(attraction) : 'tourist_spot',
      weather: day.weather?.condition
    };
  }));
  visits.forEach(({ activity }, i) => { activity.crowdLevel = predictions[i].level; });
  days.forEach((day) => {
    const own = predictions.filter((_, i) => visits[i].day === day);
    if (own.length === 0) return;
    const busiest = own.reduce((a, b) => (b.score > a.score ? b : a));
    day.crowdForecast = { level: busiest.level, score: busiest.score, peakHours: busiest.peakHours, source: busiest.source };
  });
};

const summarise = (days, budget) => {
  const total = days.reduce((sum, d) => sum + d.estimatedDayCost, 0);
  const names = [...new Set(days.flatMap((d) => d.activities.filter(isVisit).map((a) => a.title)))];
  return { totalDays: days.length, totalEstimatedCost: total, currency: 'USD', topAttractions: names.slice(0, 3), withinBudget: total <= budget };
};

/** Build the itinerary document fields (everything except the owner). */
const buildItinerary = async ({ destinations, duration, budget, interests = [], travelStyle = 'comfort', groupSize = 1, startDate }) => {
  const cities = requireDestinations(destinations).slice(0, duration);
  const start = new Date(`${isoDate(startDate || new Date())}T00:00:00Z`);
  const mealCost = (MEALS[travelStyle].lunch + MEALS[travelStyle].dinner) * groupSize;
  const feeBudget = Math.max(0, budget / duration - mealCost);

  const days = [];
  cities.forEach((destination, cityIndex) => {
    // Split days evenly; earlier cities absorb the remainder.
    const cityDays = Math.floor(duration / cities.length) + (cityIndex < duration % cities.length ? 1 : 0);
    let queue = rankAttractions(destination, interests);
    for (let d = 0; d < cityDays; d += 1) {
      if (queue.length === 0) queue = rankAttractions(destination, interests);
      const attractions = takeForDay(queue, destination, feeBudget, groupSize);
      const activities = planDay(attractions, travelStyle, groupSize);
      days.push({
        day: days.length + 1, date: addDays(start, days.length), location: destination.city,
        theme: attractions.map((a) => a.name).slice(0, 2).join(' & '),
        activities, estimatedDayCost: costOf(activities)
      });
    }
  });
  await applyCrowds(days);

  const cityNames = cities.map((c) => c.city);
  return {
    title: `${duration}-day ${cityNames.join(' & ')} itinerary`,
    params: { budget, duration, interests, travelStyle, groupSize, startDate: start, destinations: cityNames },
    days, summary: summarise(days, budget)
  };
};

/** Suggest a stop that is not already in the plan. */
const unusedAttraction = (days, city, test) => {
  const used = new Set(days.flatMap((d) => d.activities.map((a) => a.title)));
  return getDestination(city)?.attractions.find((a) => !used.has(a.name) && test(a));
};

/**
 * Adapt a plan to a forecast: outdoor visits on wet days are swapped for unused indoor attractions, and
 * crowd levels are predicted again. `forecasts` maps "City|YYYY-MM-DD" to a daily forecast.
 * Changes `itinerary.days` in place and returns a list of what changed.
 */
const adaptItinerary = async (itinerary, forecasts, isWet) => {
  const changes = [];
  const { groupSize = 1, budget = 0 } = itinerary.params;
  itinerary.days.forEach((day) => {
    const forecast = forecasts.get(`${day.location}|${isoDate(day.date)}`);
    if (!forecast) return;
    day.weather = { condition: forecast.condition, description: forecast.description, temperature: forecast.temperature.max };
    if (!isWet(forecast.condition)) return;
    day.activities.forEach((activity) => {
      if (!activity.weatherDependant) return;
      const swap = unusedAttraction(itinerary.days, day.location, (a) => a.indoor && a.duration <= activity.duration + TRAVEL_GAP);
      if (!swap) {
        activity.tips = [`${forecast.description} expected. Carry rain protection.`];
        return;
      }
      changes.push(`Day ${day.day}: ${activity.title} replaced by ${swap.name} (${forecast.description.toLowerCase()} expected)`);
      const start = Number(activity.time.slice(0, 2)) * 60 + Number(activity.time.slice(3));
      Object.assign(activity, visit(swap, start, groupSize), { tips: [`Indoor swap for ${activity.title}.`] });
    });
    day.estimatedDayCost = costOf(day.activities);
  });
  const before = itinerary.days.map((d) => d.crowdForecast?.level);
  await applyCrowds(itinerary.days);
  itinerary.days.forEach((d, i) => {
    if (before[i] !== d.crowdForecast?.level) changes.push(`Day ${d.day}: crowd forecast is now ${d.crowdForecast.level}`);
  });
  itinerary.summary = { ...itinerary.summary, ...summarise(itinerary.days, budget) };
  return changes;
};

module.exports = { buildItinerary, adaptItinerary, summarise, costOf };
