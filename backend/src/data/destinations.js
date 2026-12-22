/**
 * Curated destinations: the single source of attraction data for itineraries,
 * hotspots, booking distances and city coordinates.
 *
 * type    interest category used by the itinerary generator
 * cost    typical entry price per person in USD (illustrative)
 * indoor  a sensible swap when the forecast is bad
 */

const place = (name, type, duration, cost, lat, lng, address, indoor = false) => ({
  name, type, duration, cost, coordinates: { lat, lng }, address, indoor
});

const DESTINATIONS = [
  {
    city: 'Paris', country: 'France', timezone: 'Europe/Paris', coordinates: { lat: 48.8566, lng: 2.3522 },
    attractions: [
      place('Eiffel Tower', 'sightseeing', 120, 25, 48.8584, 2.2945, 'Champ de Mars, 5 Av. Anatole France'),
      place('Louvre Museum', 'culture', 180, 17, 48.8606, 2.3376, 'Rue de Rivoli, 75001 Paris', true),
      place('Notre-Dame Cathedral', 'sightseeing', 60, 0, 48.8530, 2.3499, '6 Parvis Notre-Dame'),
      place('Montmartre', 'culture', 120, 5, 48.8867, 2.3431, 'Montmartre, Paris'),
      place('Seine River Cruise', 'activity', 90, 15, 48.8566, 2.3444, 'Port de la Bourdonnais'),
      place("Musée d'Orsay", 'culture', 120, 16, 48.8600, 2.3266, "1 Rue de la Légion d'Honneur", true),
      place('Champs-Élysées', 'shopping', 120, 0, 48.8698, 2.3078, 'Champs-Élysées, Paris'),
      place('Palace of Versailles', 'history', 240, 20, 48.8049, 2.1204, "Place d'Armes, Versailles", true)
    ]
  },
  {
    city: 'Tokyo', country: 'Japan', timezone: 'Asia/Tokyo', coordinates: { lat: 35.6762, lng: 139.6503 },
    attractions: [
      place('Senso-ji Temple', 'culture', 90, 0, 35.7148, 139.7967, '2-3-1 Asakusa, Taito City'),
      place('Tokyo Skytree', 'sightseeing', 120, 20, 35.7101, 139.8107, '1-1-2 Oshiage, Sumida City', true),
      place('Shibuya Crossing', 'sightseeing', 30, 0, 35.6595, 139.7004, 'Shibuya, Tokyo'),
      place('Tsukiji Outer Market', 'food', 120, 30, 35.6654, 139.7707, 'Tsukiji, Chuo City'),
      place('Shinjuku Gyoen', 'nature', 120, 5, 35.6852, 139.7100, '11 Naitomachi, Shinjuku City'),
      place('Meiji Shrine', 'culture', 90, 0, 35.6763, 139.6993, '1-1 Yoyogikamizonocho, Shibuya City'),
      place('Akihabara', 'shopping', 180, 0, 35.7022, 139.7742, 'Akihabara, Taito City', true)
    ]
  },
  {
    city: 'New York', country: 'USA', timezone: 'America/New_York', coordinates: { lat: 40.7128, lng: -74.0060 }, aliases: ['nyc', 'new york city'],
    attractions: [
      place('Central Park', 'nature', 180, 0, 40.7851, -73.9683, 'Central Park, New York, NY'),
      place('Metropolitan Museum', 'culture', 180, 25, 40.7794, -73.9632, '1000 5th Ave, New York, NY', true),
      place('Times Square', 'sightseeing', 60, 0, 40.7580, -73.9855, 'Times Square, New York, NY'),
      place('Brooklyn Bridge', 'sightseeing', 90, 0, 40.7061, -73.9969, 'Brooklyn Bridge, New York, NY'),
      place('Statue of Liberty', 'history', 180, 24, 40.6892, -74.0445, 'Liberty Island, New York, NY'),
      place('High Line', 'nature', 90, 0, 40.7480, -74.0048, 'High Line, New York, NY'),
      place('MoMA', 'culture', 120, 25, 40.7614, -73.9776, '11 W 53rd St, New York, NY', true),
      place('9/11 Memorial', 'history', 120, 0, 40.7115, -74.0134, '180 Greenwich St, New York, NY')
    ]
  },
  {
    city: 'London', country: 'UK', timezone: 'Europe/London', coordinates: { lat: 51.5074, lng: -0.1278 },
    attractions: [
      place('Big Ben & Parliament', 'sightseeing', 60, 0, 51.4994, -0.1245, 'Westminster, London SW1A 0AA'),
      place('British Museum', 'culture', 180, 0, 51.5194, -0.1270, 'Great Russell St, London WC1B 3DG', true),
      place('Tower of London', 'history', 150, 28, 51.5081, -0.0759, 'London EC3N 4AB'),
      place('Buckingham Palace', 'sightseeing', 90, 0, 51.5014, -0.1419, 'Westminster, London SW1A 1AA'),
      place('Hyde Park', 'nature', 120, 0, 51.5073, -0.1657, 'Hyde Park, London W2 2UH'),
      place('Tate Modern', 'culture', 120, 0, 51.5076, -0.0994, 'Bankside, London SE1 9TG', true)
    ]
  },
  {
    city: 'Dubai', country: 'UAE', timezone: 'Asia/Dubai', coordinates: { lat: 25.2048, lng: 55.2708 },
    attractions: [
      place('Burj Khalifa', 'sightseeing', 120, 35, 25.1972, 55.2744, '1 Sheikh Mohammed bin Rashid Blvd', true),
      place('Dubai Mall', 'shopping', 180, 0, 25.1975, 55.2796, 'Financial Center Rd, Dubai', true),
      place('Palm Jumeirah', 'sightseeing', 120, 0, 25.1124, 55.1390, 'Palm Jumeirah, Dubai'),
      place('Dubai Creek', 'culture', 90, 5, 25.2637, 55.2979, 'Al Seef, Dubai'),
      place('Desert Safari', 'activity', 300, 60, 24.9857, 55.4272, 'Dubai Desert, UAE')
    ]
  },
  {
    city: 'Mumbai', country: 'India', timezone: 'Asia/Kolkata', coordinates: { lat: 19.0760, lng: 72.8777 }, aliases: ['bombay'],
    attractions: [
      place('Gateway of India', 'sightseeing', 60, 0, 18.9220, 72.8347, 'Apollo Bandar, Colaba, Mumbai'),
      place('Marine Drive', 'sightseeing', 90, 0, 18.9432, 72.8231, 'Marine Drive, Mumbai'),
      place('Elephanta Caves', 'history', 180, 15, 18.9633, 72.9315, 'Gharapuri, Mumbai'),
      place('Chhatrapati Shivaji Museum', 'culture', 120, 8, 18.9268, 72.8325, '159-161 Mahatma Gandhi Rd, Mumbai', true),
      place('Bandra-Worli Sea Link', 'sightseeing', 45, 0, 19.0176, 72.8162, 'Bandra-Worli Sea Link, Mumbai'),
      place('Juhu Beach', 'nature', 90, 0, 19.0883, 72.8264, 'Juhu, Mumbai')
    ]
  },
  {
    city: 'Delhi', country: 'India', timezone: 'Asia/Kolkata', coordinates: { lat: 28.6139, lng: 77.2090 }, aliases: ['new delhi'],
    attractions: [
      place('Red Fort', 'history', 120, 10, 28.6562, 77.2410, 'Netaji Subhash Marg, Lal Qila, Delhi'),
      place('Qutub Minar', 'history', 90, 8, 28.5245, 77.1855, 'Mehrauli, New Delhi'),
      place('India Gate', 'sightseeing', 60, 0, 28.6129, 77.2295, 'India Gate, New Delhi'),
      place("Humayun's Tomb", 'history', 90, 8, 28.5933, 77.2507, 'Mathura Rd, Nizamuddin, New Delhi'),
      place('Chandni Chowk', 'food', 120, 20, 28.6506, 77.2334, 'Chandni Chowk, Old Delhi'),
      place('Lotus Temple', 'culture', 60, 0, 28.5535, 77.2588, 'Bahapur, New Delhi', true)
    ]
  },
  {
    city: 'Hyderabad', country: 'India', timezone: 'Asia/Kolkata', coordinates: { lat: 17.3850, lng: 78.4867 },
    attractions: [
      place('Charminar', 'history', 60, 5, 17.3616, 78.4747, 'Charminar, Hyderabad'),
      place('Golconda Fort', 'history', 150, 8, 17.3833, 78.4011, 'Ibrahim Bagh, Hyderabad'),
      place('Hussain Sagar Lake', 'nature', 90, 5, 17.4239, 78.4738, 'Hussain Sagar, Hyderabad'),
      place('Ramoji Film City', 'activity', 300, 35, 17.2543, 78.6808, 'Anaspur Village, Hayathnagar'),
      place('Birla Mandir', 'culture', 60, 0, 17.4062, 78.4691, 'Adarsh Nagar, Hyderabad'),
      place('Salar Jung Museum', 'culture', 120, 5, 17.3712, 78.4810, 'Salar Jung Rd, Darulshifa', true)
    ]
  },
  {
    city: 'Singapore', country: 'Singapore', timezone: 'Asia/Singapore', coordinates: { lat: 1.3521, lng: 103.8198 },
    attractions: [
      place('Marina Bay Sands', 'sightseeing', 120, 25, 1.2834, 103.8607, '10 Bayfront Ave, Singapore', true),
      place('Gardens by the Bay', 'nature', 150, 20, 1.2816, 103.8636, '18 Marina Gardens Dr, Singapore'),
      place('Sentosa Island', 'activity', 300, 30, 1.2494, 103.8303, 'Sentosa Island, Singapore'),
      place('Chinatown', 'culture', 90, 0, 1.2838, 103.8448, 'Chinatown, Singapore'),
      place('Universal Studios', 'activity', 300, 60, 1.2540, 103.8238, 'Sentosa, Singapore'),
      place('Singapore Zoo', 'nature', 240, 35, 1.4043, 103.7930, '80 Mandai Lake Rd, Singapore')
    ]
  },
  {
    city: 'Rome', country: 'Italy', timezone: 'Europe/Rome', coordinates: { lat: 41.9028, lng: 12.4964 },
    attractions: [
      place('Colosseum', 'history', 150, 16, 41.8902, 12.4922, 'Piazza del Colosseo, 1, Rome'),
      place('Vatican Museums', 'culture', 240, 20, 41.9065, 12.4536, 'Viale Vaticano, Rome', true),
      place('Trevi Fountain', 'sightseeing', 45, 0, 41.9009, 12.4833, 'Piazza di Trevi, Rome'),
      place('Roman Forum', 'history', 120, 12, 41.8925, 12.4853, 'Via Sacra, Rome'),
      place('Pantheon', 'history', 60, 5, 41.8986, 12.4769, 'Piazza della Rotonda, Rome', true)
    ]
  },
  {
    city: 'Barcelona', country: 'Spain', timezone: 'Europe/Madrid', coordinates: { lat: 41.3851, lng: 2.1734 },
    attractions: [
      place('Sagrada Familia', 'sightseeing', 120, 26, 41.4036, 2.1744, 'Carrer de Mallorca, 401, Barcelona', true),
      place('Park Güell', 'nature', 120, 10, 41.4145, 2.1527, "Carrer d'Olot, s/n, Barcelona"),
      place('Las Ramblas', 'shopping', 90, 0, 41.3797, 2.1735, 'La Rambla, Barcelona'),
      place('Barcelona Cathedral', 'culture', 60, 0, 41.3840, 2.1762, 'Pla de la Seu, s/n, Barcelona', true),
      place('Camp Nou', 'activity', 120, 26, 41.3809, 2.1228, "C. d'Arístides Maillol, 12, Barcelona")
    ]
  }
];

const byKey = new Map();
DESTINATIONS.forEach((d) => {
  [d.city, ...(d.aliases || [])].forEach((name) => byKey.set(name.toLowerCase(), d));
});

/** Look a city up by name. Accepts "Paris", " paris " and "Paris, France". */
const getDestination = (name) => {
  if (typeof name !== 'string') return null;
  const full = name.toLowerCase().trim();
  return byKey.get(full) || byKey.get(full.split(',')[0].trim()) || null;
};

const listCities = () => DESTINATIONS.map((d) => d.city);

module.exports = { DESTINATIONS, getDestination, listCities };
