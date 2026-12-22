/** Pure logic: no database or network. */
const { test, describe, beforeEach } = require('node:test');
const { expect } = require('expect');
const axios = require('axios');
const { getDestination, DESTINATIONS } = require('../src/data/destinations');
const { haversineKm, wallTime, zonedInstant } = require('../src/utils/geo');
const { estimateCabs } = require('../src/services/cabService');
const { splitEqually, summariseDebts } = require('../src/services/splitService');
const { search, findOffer } = require('../src/services/searchService');
const { buildItinerary } = require('../src/services/itineraryService');
const { predict } = require('../src/services/crowdService');

beforeEach(() => { axios.post = async () => { throw new Error('offline'); }; });

describe('destinations and geography', () => {
  test('cities match by name, alias and "City, Country"', () => {
    expect(getDestination(' paris ').city).toBe('Paris');
    expect(getDestination('NYC').city).toBe('New York');
    expect(getDestination('Tokyo, Japan').city).toBe('Tokyo');
    expect(getDestination('Atlantis')).toBeNull();
    expect(getDestination(undefined)).toBeNull();
  });

  test('every attraction lies within 60 km of its city', () => {
    DESTINATIONS.forEach((d) => d.attractions.forEach((a) => {
      expect(haversineKm(d.coordinates, a.coordinates)).toBeLessThan(60);
    }));
  });

  test('wall-clock conversion is reversible, including across a DST change', () => {
    ['2027-03-27', '2027-03-28', '2027-07-01'].forEach((date) => {
      expect(wallTime(zonedInstant(date, '09:00', 'Europe/Paris'), 'Europe/Paris')).toBe(`${date}T09:00:00`);
    });
    expect(zonedInstant('2027-01-01', '09:00', 'Asia/Kolkata').toISOString()).toBe('2027-01-01T03:30:00.000Z');
  });
});

describe('cab estimates', () => {
  const charminar = { lat: 17.3616, lng: 78.4747 };
  const golconda = { lat: 17.3833, lng: 78.4011 };

  test('Indian routes list four providers in rupees with the cheapest marked', () => {
    const { cabOptions, cheapest, distance } = estimateCabs(charminar, golconda);
    expect(cabOptions).toHaveLength(4);
    expect(cheapest).toBe('Rapido');
    expect(cabOptions[0].price).toBe(Math.round(20 + distance * 14));
  });

  test('elsewhere only Uber is offered, without a rupee fare', () => {
    const { cabOptions, cheapest } = estimateCabs({ lat: 48.8584, lng: 2.2945 }, { lat: 48.8606, lng: 2.3376 });
    expect(cabOptions).toEqual([expect.objectContaining({ provider: 'Uber', price: null })]);
    expect(cheapest).toBeNull();
  });

  test('distances no cab would drive are refused', () => {
    expect(() => estimateCabs(charminar, { lat: 28.6, lng: 77.2 })).toThrow(/too far/);
  });
});

describe('expense splitting', () => {
  test('shares always add up to the total', () => {
    [[100, 3], [0.05, 2], [19.99, 7]].forEach(([amount, people]) => {
      const cents = splitEqually(amount, people).reduce((s, v) => s + Math.round(v * 100), 0);
      expect(cents).toBe(Math.round(amount * 100));
    });
  });

  test('debts in both directions are netted and settled shares ignored', () => {
    const { balances, debts } = summariseDebts([
      { paidBy: 'a', splits: [{ user: 'a', amount: 30, settled: true }, { user: 'b', amount: 30 }, { user: 'c', amount: 30, settled: true }] },
      { paidBy: 'b', splits: [{ user: 'a', amount: 10 }, { user: 'b', amount: 10, settled: true }] }
    ]);
    expect(debts).toEqual([{ from: 'b', to: 'a', amount: 20 }]);
    expect(balances).toEqual({ a: 20, b: -20 });
  });
});

describe('simulated inventory', () => {
  const params = { from: 'Hyderabad', to: 'Delhi', date: '2027-02-01', passengers: '2' };

  test('the same search returns the same offers, cheapest first', () => {
    const offers = search('flight', params);
    expect(search('flight', params)).toEqual(offers);
    expect(offers.map((o) => o.price)).toEqual(offers.map((o) => o.price).sort((a, b) => a - b));
    expect(offers[0].price).toBe(offers[0].pricePerPerson * 2);
  });

  test('offer ids are unique and cannot be reused with different search details', () => {
    const offers = search('train', params);
    expect(new Set(offers.map((o) => o.id)).size).toBe(offers.length);
    expect(() => findOffer('train', { ...params, passengers: '9' }, offers[0].id)).toThrow(/no longer available/);
  });

  [
    ['flight', { ...params, to: 'hyderabad' }, /different/],
    ['flight', { ...params, date: 'soon' }, /valid date/],
    ['flight', { ...params, passengers: '0' }, /between 1 and 9/],
    ['hotel', { city: 'Paris', checkIn: '2027-02-03', checkOut: '2027-02-03' }, /after check-in/],
    ['spaceship', params, /Unknown/]
  ].forEach(([type, bad, message]) => {
    test(`${type} search rejects bad input: ${message.source}`, () => {
      expect(() => search(type, bad)).toThrow(message);
    });
  });
});

describe('itinerary generator', () => {
  const build = (extra) => buildItinerary({ destinations: ['Paris'], duration: 3, budget: 1500, startDate: '2027-02-01', ...extra });
  const visits = (plan) => plan.days.flatMap((d) => d.activities).filter((a) => !['Lunch', 'Dinner'].includes(a.title));
  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

  test('days are consecutive, ordered in time without overlaps, and have two meals', async () => {
    const plan = await build();
    expect(plan.days.map((d) => d.date.toISOString().slice(0, 10))).toEqual(['2027-02-01', '2027-02-02', '2027-02-03']);
    plan.days.forEach((day) => {
      expect(day.activities.filter((a) => ['Lunch', 'Dinner'].includes(a.title))).toHaveLength(2);
      day.activities.slice(1).forEach((a, i) => {
        const previous = day.activities[i];
        expect(minutes(a.time)).toBeGreaterThanOrEqual(minutes(previous.time) + previous.duration);
      });
    });
  });

  test('every supported city yields a valid 14-day plan', async () => {
    for (const { city } of DESTINATIONS) {
      const plan = await build({ destinations: [city], duration: 14 });
      expect(plan.days).toHaveLength(14);
      plan.days.forEach((d) => expect(d.activities.length).toBeGreaterThanOrEqual(3));
    }
  });

  test('attractions are not repeated while unvisited ones remain', async () => {
    const titles = visits(await build({ duration: 2 })).map((a) => a.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  test('interests come first', async () => {
    const [first] = visits(await build({ destinations: ['London'], interests: ['nature'] }));
    expect(first.title).toBe('Hyde Park');
  });

  test('a tight budget favours free sights and is reported honestly', async () => {
    const cheap = await build({ budget: 120, travelStyle: 'budget' });
    const rich = await build({ budget: 5000, travelStyle: 'budget' });
    expect(cheap.summary.totalEstimatedCost).toBeLessThan(rich.summary.totalEstimatedCost);
    expect((await build({ budget: 10 })).summary.withinBudget).toBe(false);
    expect(rich.summary.withinBudget).toBe(true);
  });

  test('costs scale with group size', async () => {
    const one = await build({ duration: 1, budget: 5000 });
    const four = await build({ duration: 1, budget: 20000, groupSize: 4 });
    expect(four.summary.totalEstimatedCost).toBe(one.summary.totalEstimatedCost * 4);
  });

  test('several destinations share the days', async () => {
    const plan = await build({ destinations: ['Paris', 'Rome'], duration: 3 });
    expect(plan.days.map((d) => d.location)).toEqual(['Paris', 'Paris', 'Rome']);
  });

  test('an unsupported city is refused instead of given invented places', async () => {
    await expect(build({ destinations: ['Atlantis'] })).rejects.toThrow(/No attraction data for "Atlantis"/);
  });
});

describe('crowd predictions', () => {
  test('an instant is converted to the local time of the city before predicting', async () => {
    let sent;
    axios.post = async (url, body) => {
      sent = body;
      return { data: { results: [{ level: 'high', score: 80.4, confidence: 0.9, peak_hours: ['13:00'] }] } };
    };
    const result = await predict({ location: 'Hyderabad', datetime: '2027-02-01T06:30:00Z' });
    expect(sent.predictions[0].datetime).toBe('2027-02-01T12:00:00');
    expect(result).toMatchObject({ level: 'high', score: 80, source: 'model', peakHours: ['13:00'] });
  });

  test('without the ML service a repeatable rule-based estimate is labelled as such', async () => {
    const request = { location: 'Paris', datetime: '2027-02-06T13:00:00' };
    const first = await predict(request);
    expect(first).toMatchObject({ level: 'high', source: 'rules', confidence: null });
    expect(await predict(request)).toEqual(first);
    expect((await predict({ location: 'Paris', datetime: '2027-02-03T03:00:00' })).level).toBe('low');
  });
});
