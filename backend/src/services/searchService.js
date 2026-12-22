/**
 * Simulated travel inventory.
 *
 * Tripzy has no contract with an airline, rail or hotel supplier, so operators, times and prices here are
 * generated and fictional. Results are deterministic: the same search always returns the same offers. That
 * lets the booking endpoint rebuild an offer from its id instead of trusting a price sent by the browser.
 */

const { getDestination } = require('../data/destinations');
const { haversineKm, addDays } = require('../utils/geo');
const { HttpError } = require('../utils/http');

const DEFAULT_KM = 900;       // used when either city is outside the curated list

const hash = (text) => {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
};

/** Small seeded generator (mulberry32): returns numbers in [0, 1). */
const seeded = (text) => {
  let a = hash(text);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const cityName = (value) => getDestination(value)?.city || value.trim();
const distanceBetween = (from, to) => {
  const [a, b] = [getDestination(from), getDestination(to)];
  return a && b ? haversineKm(a.coordinates, b.coordinates) : DEFAULT_KM;
};
const durationText = (minutes) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;

/** Departure and arrival as bare local date-times. */
const schedule = (date, departMinutes, minutes) => {
  const depart = new Date(new Date(`${date}T00:00:00Z`).getTime() + departMinutes * 60000);
  const arrive = new Date(depart.getTime() + minutes * 60000);
  return { departureTime: depart.toISOString(), arrivalTime: arrive.toISOString(), duration: durationText(minutes) };
};

const requireFields = (params, names) => {
  names.forEach((name) => {
    if (typeof params[name] !== 'string' || !params[name].trim()) throw new HttpError(400, `${name} is required.`);
  });
};
const requireDate = (value, name) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) throw new HttpError(400, `${name} must be a valid date.`);
};
const peopleCount = (value) => {
  const count = value === undefined ? 1 : Number(value);
  if (!Number.isInteger(count) || count < 1 || count > 9) throw new HttpError(400, 'Number of people must be between 1 and 9.');
  return count;
};

/** Shared validation for flights, trains and buses. */
const routeParams = (params) => {
  requireFields(params, ['from', 'to', 'date']);
  requireDate(params.date, 'date');
  const from = cityName(params.from);
  const to = cityName(params.to);
  if (from.toLowerCase() === to.toLowerCase()) throw new HttpError(400, 'Origin and destination must be different.');
  return { from, to, date: params.date, passengers: peopleCount(params.passengers), km: distanceBetween(from, to) };
};

const generators = {
  flight(params) {
    const { from, to, date, passengers, km } = routeParams(params);
    const cabin = params.class || 'economy';
    const cabinRate = { economy: 1, business: 3, first: 5 }[cabin];
    if (!cabinRate) throw new HttpError(400, 'class must be economy, business or first.');
    return ['Skylark Air', 'BlueKite', 'Monsoon Airways', 'Comet Air', 'Paperplane', 'Northwind'].map((carrier, i) => {
      const rand = seeded(`flight|${from}|${to}|${date}|${carrier}`);
      const stops = i < 3 ? 0 : 1;
      const minutes = Math.round((km / 780) * 60 + 40 + stops * 95);
      const pricePerPerson = Math.round((35 + km * 0.07) * cabinRate * (0.8 + rand() * 0.5) * (stops ? 0.85 : 1));
      return {
        key: carrier, carrier, number: `${carrier.slice(0, 2).toUpperCase()}${100 + Math.floor(rand() * 900)}`,
        from, to, class: cabin, stops, passengers, pricePerPerson, price: pricePerPerson * passengers,
        ...schedule(date, 360 + i * 135, minutes)
      };
    });
  },

  train(params) {
    const { from, to, date, passengers, km } = routeParams(params);
    const classes = [['First AC', 4], ['AC 2-tier', 2.5], ['AC 3-tier', 1.6], ['Sleeper', 1]];
    return ['Meridian Express', 'Coral Mail', 'Night Lantern', 'Intercity Swift'].flatMap((carrier, i) => {
      const rand = seeded(`train|${from}|${to}|${date}|${carrier}`);
      const number = `${12000 + Math.floor(rand() * 900)}`;
      const base = (4 + km * 0.012) * (0.9 + rand() * 0.3);
      const timing = schedule(date, 330 + i * 270, Math.round((km / 75) * 60));
      return classes.map(([name, rate]) => {
        const pricePerPerson = Math.round(base * rate);
        return { key: `${carrier}|${name}`, carrier, number, from, to, class: name, passengers, pricePerPerson, price: pricePerPerson * passengers, ...timing };
      });
    });
  },

  bus(params) {
    const { from, to, date, passengers, km } = routeParams(params);
    return [['Roadrunner Lines', 'AC sleeper', 1.5], ['Amber Travels', 'AC seater', 1.2], ['Mango Coaches', 'Non-AC sleeper', 0.8], ['Velvet Bus Co.', 'AC luxury', 2]]
      .map(([carrier, name, rate], i) => {
        const rand = seeded(`bus|${from}|${to}|${date}|${carrier}`);
        const pricePerPerson = Math.round((3 + km * 0.011) * rate * (0.9 + rand() * 0.3));
        return {
          key: carrier, carrier, from, to, class: name, passengers, pricePerPerson, price: pricePerPerson * passengers,
          ...schedule(date, 1140 + i * 50, Math.round((km / 55) * 60))
        };
      });
  },

  hotel(params) {
    requireFields(params, ['city', 'checkIn', 'checkOut']);
    requireDate(params.checkIn, 'checkIn');
    requireDate(params.checkOut, 'checkOut');
    const nights = Math.round((Date.parse(params.checkOut) - Date.parse(params.checkIn)) / 86400000);
    if (nights < 1) throw new HttpError(400, 'Check-out must be after check-in.');
    if (nights > 30) throw new HttpError(400, 'Stays are limited to 30 nights.');
    const guests = peopleCount(params.guests);
    const rooms = Math.ceil(guests / 2);
    const city = cityName(params.city);
    return [
      ['Backpacker Burrow', 2, 22], ['Lantern Inn', 3, 45], ['Tamarind House', 3, 58], ['Harbour & Pine', 4, 90],
      ['The Copper Kettle', 4, 105], ['Hotel Meridian Blue', 5, 170], ['The Marigold Grand', 5, 240]
    ].map(([name, stars, base]) => {
      const rand = seeded(`hotel|${city}|${params.checkIn}|${name}`);
      const pricePerNight = Math.round(base * (0.85 + rand() * 0.4)) * rooms;
      return {
        key: name, name: `${name}, ${city}`, city, stars, nights, guests, rooms, pricePerNight, price: pricePerNight * nights,
        checkIn: params.checkIn, checkOut: params.checkOut,
        roomType: { 2: 'Shared dorm', 3: 'Standard room', 4: 'Superior room', 5: 'Deluxe suite' }[stars],
        amenities: ['WiFi', ...(stars > 2 ? ['Breakfast'] : []), ...(stars > 3 ? ['Gym'] : []), ...(stars > 4 ? ['Pool', 'Spa'] : [])]
      };
    });
  },

  tour_guide(params) {
    requireFields(params, ['city', 'date']);
    requireDate(params.date, 'date');
    const city = cityName(params.city);
    return [
      ['Highlights walk', 3, 25], ['Food trail', 4, 30], ['Photography walk', 4, 28], ['Full-day explorer', 8, 24]
    ].map(([name, hours, rate]) => ({
      key: name, name: `${city} ${name.toLowerCase()}`, city, date: params.date, hours, pricePerHour: rate, price: rate * hours,
      languages: ['English']
    }));
  }
};

const SEARCH_TYPES = Object.keys(generators);

/** All offers for a search, cheapest first. */
const search = (type, params) => {
  if (!generators[type]) throw new HttpError(400, `Unknown search type: ${type}.`);
  return generators[type](params)
    .map(({ key, ...offer }) => ({ id: hash(`${type}|${key}|${JSON.stringify(offer)}`).toString(36), type, currency: 'USD', ...offer }))
    .sort((a, b) => a.price - b.price);
};

/** Rebuild one offer from the search that produced it. */
const findOffer = (type, params, offerId) => {
  const offer = search(type, params).find((o) => o.id === offerId);
  if (!offer) throw new HttpError(404, 'That offer is no longer available. Please search again.');
  return offer;
};

/** The dates and place an itinerary should cover after a booking, or null when none applies. */
const stayFor = (offer) => {
  if (offer.type === 'hotel') return { city: offer.city, startDate: offer.checkIn, duration: Math.min(14, offer.nights + 1) };
  if (offer.type === 'flight') return { city: offer.to, startDate: addDays(offer.arrivalTime, 0).toISOString().slice(0, 10), duration: 3 };
  return null;
};

module.exports = { search, findOffer, stayFor, SEARCH_TYPES };
