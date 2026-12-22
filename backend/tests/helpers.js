/** In-memory MongoDB, signed-in API clients, and stand-ins for the two external HTTP services. */
const { before, beforeEach, afterEach, after } = require('node:test');
const { MongoMemoryServer } = require('mongodb-memory-server-core');
const mongoose = require('mongoose');
const request = require('supertest');
const axios = require('axios');
const app = require('../src/app');
const { clearCache } = require('../src/services/weatherService');

let server;

const useDatabase = () => {
  before(async () => {
    server = await MongoMemoryServer.create();
    await mongoose.connect(server.getUri());
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  });
  beforeEach(() => { clearCache(); offline(); });
  afterEach(() => Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({}))));
  after(async () => { await mongoose.disconnect(); await server.stop(); });
};

/** Register a user and return a client whose requests carry their token. */
const signUp = async (name = 'Asha') => {
  const email = `${name.toLowerCase()}@example.com`;
  const res = await request(app).post('/api/auth/register').send({ name, email, password: 'secret123' });
  const call = (method) => (url, body) => request(app)[method](`/api${url}`).set('Authorization', `Bearer ${res.body.token}`).send(body);
  return { user: res.body.user, email, get: call('get'), post: call('post'), put: call('put'), del: call('delete') };
};

const offline = () => {
  const fail = async () => { throw new Error('network down'); };
  Object.assign(axios, { get: fail, post: fail });
};

/** Open-Meteo forecast payload: `code` is the WMO weather code used for every day. */
const mockForecast = (firstDate, code, days = 14) => {
  const time = Array.from({ length: days }, (_, i) => new Date(Date.parse(firstDate) + i * 86400000).toISOString().slice(0, 10));
  axios.get = async () => ({ data: { daily: {
    time, weather_code: time.map(() => code), temperature_2m_max: time.map(() => 30.4),
    temperature_2m_min: time.map(() => 21.2), precipitation_probability_max: time.map(() => 80)
  } } });
};

const dateIn = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
const tripBody = (extra = {}) => ({
  title: 'Goa break', destinations: [{ name: 'Hyderabad' }], startDate: dateIn(3), endDate: dateIn(5), budget: { total: 1000 }, ...extra
});

module.exports = { app, request, axios, useDatabase, signUp, mockForecast, dateIn, tripBody };
