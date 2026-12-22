/** Weather, crowd predictions and city hotspots. */

const { getDestination, listCities } = require('../data/destinations');
const weather = require('../services/weatherService');
const crowd = require('../services/crowdService');
const { HttpError, asyncHandler } = require('../utils/http');

const getCurrentWeather = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await weather.getCurrent(req.query)) });
});

const getForecast = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await weather.getForecast(req.query, Number(req.query.days) || 5)) });
});

const predictCrowd = asyncHandler(async (req, res) => {
  const { location, datetime, locationType } = req.body;
  res.json({ success: true, prediction: await crowd.predict({ location, datetime, locationType }) });
});

const getCrowdHotspots = asyncHandler(async (req, res) => {
  const destination = getDestination(req.query.city);
  if (!destination) throw new HttpError(404, `No attraction data for that city. Supported cities: ${listCities().join(', ')}.`);
  res.json({
    success: true, city: destination.city, center: destination.coordinates,
    hotspots: await crowd.getHotspots(destination, req.query.datetime)
  });
});

module.exports = { getCurrentWeather, getForecast, predictCrowd, getCrowdHotspots };
