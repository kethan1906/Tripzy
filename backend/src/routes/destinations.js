const express = require('express');
const { DESTINATIONS } = require('../data/destinations');

const router = express.Router();

// Public: the landing page lists the supported cities before sign-in.
router.get('/', (req, res) => res.json({
  success: true,
  destinations: DESTINATIONS.map(({ city, country, coordinates, attractions }) => ({
    city, country, coordinates, attractionCount: attractions.length, highlights: attractions.slice(0, 3).map((a) => a.name)
  }))
}));

module.exports = router;
