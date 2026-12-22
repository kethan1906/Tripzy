/**
 * Cab estimates: fare = base + distance x rate. These are estimates from a formula, not live quotes;
 * the links hand over to each provider for the real price and the booking.
 */

const { haversineKm } = require('../utils/geo');
const { HttpError } = require('../utils/http');

const ROAD_FACTOR = 1.3;      // roads are longer than straight lines
const MAX_CAB_KM = 150;
const PICKUP_MINUTES = 3;

const uberLink = ({ lat, lng }) => `https://m.uber.com/ul/?${new URLSearchParams({
  action: 'setPickup', pickup: 'my_location', 'dropoff[latitude]': lat, 'dropoff[longitude]': lng
})}`;

const PROVIDERS = [
  { provider: 'Uber', type: 'UberGo', base: 20, perKm: 14, speed: 25, link: uberLink, worldwide: true },
  { provider: 'Ola', type: 'Ola Mini', base: 15, perKm: 11, speed: 28, link: () => 'https://www.olacabs.com' },
  { provider: 'Rapido', type: 'Bike taxi', base: 10, perKm: 6, speed: 35, link: () => 'https://rapido.bike' },
  { provider: 'Auto', type: 'Auto-rickshaw', base: 12, perKm: 9, speed: 20, link: () => 'https://www.olacabs.com' }
];

/** Rough bounding box: the rupee rates and most providers only make sense in India. */
const isInIndia = ({ lat, lng }) => lat > 6 && lat < 37 && lng > 68 && lng < 98;

const estimateCabs = (from, to) => {
  const km = Math.max(0.5, Math.round(haversineKm(from, to) * ROAD_FACTOR * 10) / 10);
  if (km > MAX_CAB_KM) throw new HttpError(422, `That is about ${Math.round(km)} km away, too far for a cab.`);

  const india = isInIndia(from) && isInIndia(to);
  const cabOptions = PROVIDERS.filter((p) => india || p.worldwide).map((p) => ({
    provider: p.provider,
    type: india ? p.type : 'Uber',
    price: india ? Math.round(p.base + km * p.perKm) : null,
    currency: india ? 'INR' : null,
    etaMinutes: Math.round((km / p.speed) * 60 + PICKUP_MINUTES),
    link: p.link(to)
  }));
  const cheapest = india ? cabOptions.reduce((a, b) => (b.price < a.price ? b : a)).provider : null;
  return { distance: km, cabOptions, cheapest };
};

module.exports = { estimateCabs };
