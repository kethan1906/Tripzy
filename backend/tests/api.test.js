/** HTTP tests against a real in-memory MongoDB. */
const { test, describe } = require('node:test');
const { expect } = require('expect');
const { app, request, axios, useDatabase, signUp, mockForecast, dateIn, tripBody } = require('./helpers');
const { Expense, Alert } = require('../src/models/ExpenseAlert');
const { generateAllAlerts } = require('../src/services/alertService');

useDatabase();

const makeTrip = async (client, extra) => (await client.post('/trips', tripBody(extra))).body.trip;
const makePlan = async (client, extra = {}) => (await client.post('/itinerary/generate', {
  destinations: ['Hyderabad'], duration: 2, budget: 800, startDate: dateIn(3), ...extra
})).body.itinerary;

describe('authentication', () => {
  test('register, log in with any letter case, and read the profile without the password hash', async () => {
    const asha = await signUp();
    const res = await request(app).post('/api/auth/login').send({ email: 'ASHA@example.com', password: 'secret123' });
    expect(res.status).toBe(200);
    const me = await asha.get('/auth/me');
    expect(me.body.user.email).toBe('asha@example.com');
    expect(me.body.user.password).toBeUndefined();
  });

  test('bad input, duplicates, wrong passwords and missing tokens are rejected', async () => {
    await signUp();
    const post = (url, body) => request(app).post(`/api/auth/${url}`).send(body);
    expect((await post('register', { name: 'A', email: 'nope', password: 'secret123' })).status).toBe(400);
    expect((await post('register', { name: 'Asha', email: 'asha@example.com', password: 'secret123' })).status).toBe(409);
    expect((await post('login', { email: 'asha@example.com', password: 'wrong' })).status).toBe(401);
    expect((await post('login', { email: { $gt: '' }, password: { $gt: '' } })).status).toBe(400);
    expect((await request(app).get('/api/trips')).status).toBe(401);
    expect((await request(app).get('/api/trips').set('Authorization', 'Bearer junk')).status).toBe(401);
  });

  test('profile updates keep untouched preferences', async () => {
    const asha = await signUp();
    const res = await asha.put('/auth/profile', { name: 'Asha K', preferences: { notifications: { crowdAlerts: false } } });
    expect(res.body.user).toMatchObject({ name: 'Asha K', preferences: { travelStyle: 'comfort', notifications: { crowdAlerts: false, weatherAlerts: true } } });
  });

  test('changing the password needs the current one', async () => {
    const asha = await signUp();
    expect((await asha.put('/auth/change-password', { currentPassword: 'nope', newPassword: 'newsecret' })).status).toBe(400);
    expect((await asha.put('/auth/change-password', { currentPassword: 'secret123', newPassword: 'newsecret' })).status).toBe(200);
    expect((await request(app).post('/api/auth/login').send({ email: asha.email, password: 'newsecret' })).status).toBe(200);
  });
});

describe('trips', () => {
  test('create, update, list and validate', async () => {
    const asha = await signUp();
    const trip = await makeTrip(asha);
    expect(trip.duration).toBe(3);
    const updated = await asha.put(`/trips/${trip._id}`, { endDate: dateIn(9), user: '507f1f77bcf86cd799439011' });
    expect(updated.body.trip).toMatchObject({ duration: 7, user: asha.user._id });
    expect((await asha.get('/trips')).body.trips).toHaveLength(1);
    const bad = await asha.post('/trips', tripBody({ endDate: dateIn(1) }));
    expect(bad.status).toBe(400);
    expect(bad.body.error).toMatch(/End date/);
  });

  test("another user's trip is invisible", async () => {
    const [asha, ben] = [await signUp(), await signUp('Ben')];
    const { _id } = await makeTrip(asha);
    for (const res of [ben.get(`/trips/${_id}`), ben.get(`/trips/${_id}/stats`), ben.put(`/trips/${_id}`, { title: 'x' }), ben.del(`/trips/${_id}`), ben.get(`/expenses/${_id}`)]) {
      expect((await res).status).toBe(404);
    }
    expect((await asha.get('/trips/not-an-id')).status).toBe(400);
  });

  test('deleting a trip removes its expenses and itineraries', async () => {
    const asha = await signUp();
    const trip = await makeTrip(asha);
    await makePlan(asha, { tripId: trip._id });
    await asha.post('/expenses', { trip: trip._id, title: 'Cab', amount: 5, category: 'transport' });
    await asha.del(`/trips/${trip._id}`);
    expect((await asha.get('/itinerary')).body.itineraries).toHaveLength(0);
    expect((await asha.get('/expenses/all')).body.expenses).toHaveLength(0);
  });
});

describe('bookings', () => {
  const params = { city: 'Hyderabad', checkIn: dateIn(3), checkOut: dateIn(5), guests: '2' };
  const firstOffer = async (client) => (await client.get(`/bookings/search/hotels?${new URLSearchParams(params)}`)).body.offers[0];

  test('booking without a trip records the expense and plans the stay', async () => {
    const asha = await signUp();
    const offer = await firstOffer(asha);
    const res = await asha.post('/bookings', { type: 'hotel', offerId: offer.id, params, pricing: { totalPrice: 1 } });
    expect(res.status).toBe(201);
    expect(res.body.booking.pricing.totalPrice).toBeCloseTo(offer.price * 1.1);
    expect(res.body.itinerary.days).toHaveLength(3);
    expect((await asha.get('/expenses/all')).body.totalSpent).toBeCloseTo(offer.price * 1.1);
  });

  test('cancelling removes the expense and cannot be repeated', async () => {
    const asha = await signUp();
    const trip = await makeTrip(asha);
    const offer = await firstOffer(asha);
    const { booking } = (await asha.post('/bookings', { type: 'hotel', offerId: offer.id, params, trip: trip._id })).body;
    expect((await asha.put(`/bookings/${booking._id}/cancel`)).body.booking.status).toBe('cancelled');
    expect((await asha.get(`/expenses/${trip._id}`)).body.totalSpent).toBe(0);
    expect((await asha.put(`/bookings/${booking._id}/cancel`)).status).toBe(404);
  });

  [
    ['flights', { from: 'Hyderabad', to: 'Delhi', date: dateIn(4) }, 'flight'],
    ['trains', { from: 'Mumbai', to: 'Delhi', date: dateIn(4) }, 'train'],
    ['buses', { from: 'Hyderabad', to: 'Warangal', date: dateIn(4) }, 'bus'],
    ['guides', { city: 'Tokyo', date: dateIn(4) }, 'tour_guide']
  ].forEach(([kind, search, type]) => test(`${kind} can be searched and booked`, async () => {
    const asha = await signUp();
    const { offers, simulated } = (await asha.get(`/bookings/search/${kind}?${new URLSearchParams(search)}`)).body;
    expect(simulated).toBe(true);
    const res = await asha.post('/bookings', { type, offerId: offers[0].id, params: search });
    expect(res.status).toBe(201);
    expect(res.body.booking.bookingReference).toMatch(/^TZ-/);
  }));

  test('an invented offer is refused', async () => {
    const asha = await signUp();
    expect((await asha.post('/bookings', { type: 'hotel', offerId: 'fake', params })).status).toBe(404);
  });
});

describe('expenses and budget', () => {
  test('analysis adds up, and each budget threshold alerts once', async () => {
    const asha = await signUp();
    const trip = await makeTrip(asha);
    const spend = (amount) => asha.post('/expenses', { trip: trip._id, title: 'Item', amount, category: 'food' });
    await spend(500);
    expect(await Alert.countDocuments()).toBe(0);
    await spend(420);
    await spend(10);
    await spend(100);
    await spend(10);
    const titles = (await asha.get('/alerts')).body.alerts.map((a) => a.title).reverse();
    expect(titles).toEqual(['90% of budget used: Goa break', 'Budget exceeded: Goa break']);
    const { analysis } = (await asha.get(`/expenses/${trip._id}/analysis`)).body;
    expect(analysis).toMatchObject({ totalSpent: 1040, remaining: -40, percentUsed: 104, isOverBudget: true, byCategory: { food: 1040 } });
  });

  test('invalid amounts are rejected; edits and deletes work', async () => {
    const asha = await signUp();
    expect((await asha.post('/expenses', { title: 'Free', amount: 0, category: 'food' })).status).toBe(400);
    expect((await asha.post('/expenses', { title: 'Odd', amount: 5, category: 'magic' })).status).toBe(400);
    const { expense } = (await asha.post('/expenses', { title: 'Tea', amount: 2, category: 'food' })).body;
    expect((await asha.put(`/expenses/${expense._id}`, { amount: 3 })).body.expense.amount).toBe(3);
    await asha.del(`/expenses/${expense._id}`);
    expect(await Expense.countDocuments()).toBe(0);
  });
});

describe('itineraries', () => {
  test('generate, fetch by itinerary or trip id, edit and delete', async () => {
    const asha = await signUp();
    const trip = await makeTrip(asha);
    const plan = await makePlan(asha, { tripId: trip._id });
    expect((await asha.get(`/itinerary/${trip._id}`)).body.itinerary._id).toBe(plan._id);
    const activity = plan.days[0].activities[0];
    const edited = (await asha.put(`/itinerary/${plan._id}`, { title: 'Fort run', removeActivityId: activity._id })).body.itinerary;
    expect(edited).toMatchObject({ title: 'Fort run', version: 2 });
    expect(edited.days[0].activities.map((a) => a._id)).not.toContain(activity._id);
    expect(edited.summary.totalEstimatedCost).toBe(plan.summary.totalEstimatedCost - activity.estimatedCost);
    await asha.del(`/itinerary/${plan._id}`);
    expect((await asha.get(`/itinerary/${plan._id}`)).status).toBe(404);
  });

  test('an unsupported city and an over-long trip are refused', async () => {
    const asha = await signUp();
    const generate = (body) => asha.post('/itinerary/generate', { destinations: ['Hyderabad'], duration: 2, budget: 500, ...body });
    expect((await generate({ destinations: ['Atlantis'] })).status).toBe(422);
    expect((await generate({ duration: 40 })).status).toBe(400);
  });

  test('rain swaps outdoor stops for indoor ones and saves an alert', async () => {
    const asha = await signUp();
    const plan = await makePlan(asha, { duration: 1 });
    mockForecast(dateIn(0), 63);
    const res = (await asha.put(`/itinerary/${plan._id}/adapt`)).body;
    expect(res.changes.join()).toMatch(/replaced by Salar Jung Museum/);
    expect(res.itinerary.days[0].weather.condition).toBe('rain');
    const saved = (await asha.get(`/itinerary/${plan._id}`)).body.itinerary;
    expect(saved.days[0].activities.map((a) => a.title)).toContain('Salar Jung Museum');
    expect((await asha.get('/alerts')).body.alerts[0].type).toBe('itinerary');
  });

  test('without a forecast nothing changes and the reason is given', async () => {
    const asha = await signUp();
    const plan = await makePlan(asha);
    expect((await asha.put(`/itinerary/${plan._id}/adapt`)).status).toBe(503);
    mockForecast('2020-01-01', 63);
    expect((await asha.put(`/itinerary/${plan._id}/adapt`)).status).toBe(422);
  });
});

describe('live trips', () => {
  const start = async (client, extra) => {
    const plan = await makePlan(client, { duration: 1, ...extra });
    return (await client.post('/livetrip/start', { itineraryId: plan._id })).body.liveTrip;
  };

  test('pause, resume, step, skip and finish', async () => {
    const asha = await signUp();
    const trip = await makeTrip(asha);
    const live = await start(asha, { tripId: trip._id });
    const url = `/livetrip/${live._id}`;
    expect((await asha.get(`/trips/${trip._id}`)).body.trip.status).toBe('ongoing');

    expect((await asha.put(`${url}/pause`)).body.liveTrip.status).toBe('paused');
    expect((await asha.put(`${url}/step/0/complete`)).status).toBe(409);
    expect((await asha.put(`${url}/resume`)).body.liveTrip.status).toBe('active');
    expect((await asha.put(`${url}/step/1/complete`)).status).toBe(409);
    expect((await asha.put(`${url}/step/0/skip`)).body.nextStep.status).toBe('active');
    for (let i = 1; i < live.steps.length; i += 1) await asha.put(`${url}/step/${i}/complete`);

    expect((await asha.get('/livetrip/active')).body.liveTrip).toBeNull();
    expect((await asha.get(`/trips/${trip._id}`)).body.trip.status).toBe('completed');
    expect((await asha.put(`${url}/resume`)).status).toBe(409);
  });

  test('ending early closes the trip', async () => {
    const asha = await signUp();
    const live = await start(asha);
    expect((await asha.put(`/livetrip/${live._id}/end`)).body.liveTrip.status).toBe('completed');
  });

  test('starting another trip pauses the first', async () => {
    const asha = await signUp();
    await start(asha);
    const second = await start(asha);
    expect((await asha.get('/livetrip/active')).body.liveTrip._id).toBe(second._id);
  });

  test('position updates add up the distance and feed cab estimates', async () => {
    const asha = await signUp();
    const live = await start(asha);
    const url = `/livetrip/${live._id}`;
    await asha.put(`${url}/location`, { lat: 17.36, lng: 78.47 });
    await asha.put(`${url}/location`, { lat: 17.37, lng: 78.47 });
    expect((await asha.get('/livetrip/active')).body.liveTrip.stats.totalDistance).toBeCloseTo(1.11, 1);
    expect((await asha.put(`${url}/location`, { lat: 999, lng: 0 })).status).toBe(400);
    const cabs = await asha.get(`${url}/transport-options?fromLat=17.36&fromLng=78.47&toLat=17.42&toLng=78.47`);
    expect(cabs.body.cabOptions).toHaveLength(4);
  });

  test("another user's itinerary cannot be started", async () => {
    const [asha, ben] = [await signUp(), await signUp('Ben')];
    const plan = await makePlan(asha);
    expect((await ben.post('/livetrip/start', { itineraryId: plan._id })).status).toBe(404);
  });
});

describe('groups', () => {
  const crew = async () => {
    const [asha, ben] = [await signUp(), await signUp('Ben')];
    const { group } = (await asha.post('/groups', { name: 'Crew' })).body;
    await ben.post(`/groups/join/${group.inviteCode.toLowerCase()}`);
    return { asha, ben, url: `/groups/${group._id}`, group };
  };

  test('outsiders cannot read a group; members can chat', async () => {
    const { ben, url, group } = await crew();
    const eve = await signUp('Eve');
    expect((await eve.get(url)).status).toBe(404);
    expect((await ben.post(`/groups/join/${group.inviteCode}`)).status).toBe(409);
    await ben.post(`${url}/messages`, { message: 'Hello' });
    expect((await ben.get(url)).body.group.chatMessages[0]).toMatchObject({ message: 'Hello', user: { name: 'Ben' } });
  });

  test('single-choice polls move the vote, voting twice removes it, closed polls refuse votes', async () => {
    const { asha, ben, url } = await crew();
    const { poll } = (await asha.post(`${url}/polls`, { question: 'Where?', options: ['Fort', 'Lake'] })).body;
    const cast = async (i) => (await ben.post(`${url}/polls/${poll._id}/vote`, { optionId: poll.options[i]._id })).body.poll.options.map((o) => o.votes.length);
    expect(await cast(0)).toEqual([1, 0]);
    expect(await cast(1)).toEqual([0, 1]);
    expect(await cast(1)).toEqual([0, 0]);
    expect((await ben.put(`${url}/polls/${poll._id}/close`)).status).toBe(403);
    await asha.put(`${url}/polls/${poll._id}/close`);
    expect((await ben.post(`${url}/polls/${poll._id}/vote`, { optionId: poll.options[0]._id })).status).toBe(409);
  });

  test('expenses split, balances net out, and settling clears them', async () => {
    const { asha, ben, url } = await crew();
    await asha.post(`${url}/expenses`, { title: 'Hotel', amount: 100 });
    await ben.post(`${url}/expenses`, { title: 'Dinner', amount: 30 });
    const { debts, totalGroupSpend } = (await ben.get(`${url}/balances`)).body;
    expect(totalGroupSpend).toBe(130);
    expect(debts).toEqual([expect.objectContaining({ fromName: 'Ben', toName: 'Asha', amount: 35 })]);
    expect((await ben.post(`${url}/leave`)).status).toBe(409);
    await ben.post(`${url}/settle`, { memberId: asha.user._id });
    expect((await ben.get(`${url}/balances`)).body.debts).toEqual([]);
    expect((await ben.post(`${url}/leave`)).status).toBe(200);
    expect((await ben.get(url)).status).toBe(404);
  });

  test('expenses cannot be split with outsiders', async () => {
    const { asha, url } = await crew();
    const eve = await signUp('Eve');
    expect((await asha.post(`${url}/expenses`, { title: 'X', amount: 10, splitBetween: [eve.user._id] })).status).toBe(400);
  });

  test('the owner can share an itinerary; members cannot change it', async () => {
    const { asha, ben, url } = await crew();
    const plan = await makePlan(asha);
    expect((await ben.put(url, { itineraryId: plan._id })).status).toBe(403);
    await asha.put(url, { itineraryId: plan._id });
    expect((await ben.get(url)).body.group.itinerary.title).toBe(plan.title);
  });
});

describe('weather, crowds and alerts', () => {
  test('current weather comes from Open-Meteo without an API key', async () => {
    const asha = await signUp();
    let calls = 0;
    axios.get = async () => {
      calls += 1;
      return { data: { current: {
        temperature_2m: 27.6, apparent_temperature: 29.1, relative_humidity_2m: 60, weather_code: 61, wind_speed_10m: 3.2
      } } };
    };
    const { body } = await asha.get('/weather/current?city=Hyderabad');
    expect(body).toMatchObject({ provider: 'Open-Meteo', weather: { city: 'Hyderabad', temperature: 28, condition: 'rain' } });
    await asha.get('/weather/current?city=hyderabad');
    expect(calls).toBe(1);
  });

  test('weather is never invented: provider failure is a 503, unknown city a 404', async () => {
    const asha = await signUp();
    expect((await asha.get('/weather/current?city=Paris')).status).toBe(503);
    axios.get = async () => ({ data: {} });
    expect((await asha.get('/weather/current?city=Nowhereville')).status).toBe(404);
    expect((await asha.get('/weather/current')).status).toBe(400);
  });

  test('hotspots are real attractions of the city', async () => {
    const asha = await signUp();
    const { hotspots } = (await asha.get('/crowd/hotspots?city=Hyderabad&datetime=2027-02-06T13:00:00')).body;
    expect(hotspots.find((h) => h.name === 'Charminar')).toMatchObject({ lat: 17.3616, crowdLevel: 'high', source: 'rules' });
    expect((await asha.get('/crowd/hotspots?city=Atlantis')).status).toBe(404);
  });

  test('the alert job warns about rain and departure once, and respects preferences', async () => {
    const asha = await signUp();
    const ben = await signUp('Ben');
    await makeTrip(asha, { startDate: dateIn(1), endDate: dateIn(2) });
    await makeTrip(ben, { startDate: dateIn(1), endDate: dateIn(2) });
    await ben.put('/auth/profile', { preferences: { notifications: { weatherAlerts: false, tripReminders: false } } });
    mockForecast(dateIn(0), 63);
    expect(await generateAllAlerts()).toBe(3);
    expect(await generateAllAlerts()).toBe(0);
    expect((await asha.get('/alerts')).body.alerts.map((a) => a.type).sort()).toEqual(['system', 'weather', 'weather']);
    expect((await ben.get('/alerts')).body.unreadCount).toBe(0);
  });

  test('alerts can be read and deleted', async () => {
    const asha = await signUp();
    await makeTrip(asha, { startDate: dateIn(1), endDate: dateIn(2) });
    expect((await asha.post('/alerts/refresh')).body.created).toBe(1);
    const [alert] = (await asha.get('/alerts')).body.alerts;
    await asha.put(`/alerts/${alert._id}/read`);
    expect((await asha.get('/alerts?isRead=false')).body.alerts).toHaveLength(0);
    expect((await asha.del(`/alerts/${alert._id}`)).status).toBe(200);
    expect((await asha.del(`/alerts/${alert._id}`)).status).toBe(404);
  });
});

test('the demo seed can run repeatedly and leaves other users alone', async () => {
  const { seed, DEMO } = require('../src/utils/seed');
  const asha = await signUp();
  await makeTrip(asha);
  await seed();
  await seed();
  expect((await asha.get('/trips')).body.trips).toHaveLength(1);
  expect((await request(app).post('/api/auth/login').send({ email: DEMO.email, password: DEMO.password })).status).toBe(200);
});
