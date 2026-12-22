# Tripzy

![React](https://img.shields.io/badge/React_18-16213e?logo=react) ![Vite](https://img.shields.io/badge/Vite-16213e?logo=vite) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-16213e?logo=tailwindcss) ![Express](https://img.shields.io/badge/Express-16213e?logo=express) ![MongoDB](https://img.shields.io/badge/MongoDB-16213e?logo=mongodb) ![FastAPI](https://img.shields.io/badge/FastAPI-16213e?logo=fastapi) ![scikit-learn](https://img.shields.io/badge/scikit--learn-16213e?logo=scikitlearn)

## Overview

Tripzy is a travel companion that covers a trip from planning to the last cab home. It builds day-by-day itineraries, guides you through them on a live map, tracks the budget, and lets a group chat, vote and split costs.

It has three parts: a React frontend, a Node.js/Express API with MongoDB, and a Python service that predicts crowd levels.

## Problem Statement

Planning a trip usually means one app for the itinerary, another for maps, a spreadsheet for money and a chat group for decisions, and none of them knows about the others. Tripzy keeps them together: a booking counts against the budget, a rainy forecast can change the plan, and the plan becomes the route you follow.

## Key Features

- **Itineraries** for 11 cities, built from curated attractions, your interests, budget and group size, with a crowd prediction for the hour of each visit. Several cities can share one plan.
- **Adapt to conditions:** checks the forecast, swaps outdoor stops for indoor ones on wet days and refreshes crowd levels.
- **Live trip:** stops on a map with a road route, GPS check-in within 50 m, skip, pause and resume.
- **Cab comparison** for Uber, Ola, Rapido and autos in India, with estimated fares and links to each app. Elsewhere it links to Uber.
- **Budget tracking** by category and day, with alerts at 90% and 100%.
- **Groups:** invite codes, chat, polls, a shared itinerary, split expenses and settling up.
- **Smart alerts** every hour for departures, rain on trip days and busy itinerary days. Each type can be turned off.
- **Simulated booking** of flights, trains, buses, hotels and tours. Operators and prices are made up and nothing is charged.
- **Offline copies** of trips, itineraries and the live trip once they have been opened.

## Technology Stack

| Purpose | Technology |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS, TanStack Query, Zustand, Leaflet with OpenStreetMap |
| Backend | Node.js, Express, Mongoose, JWT, express-validator, Helmet, node-cron |
| Database | MongoDB |
| Crowd prediction | Python, FastAPI, scikit-learn, pandas |
| External data | Open-Meteo or OpenWeather (weather), OSRM (road routes) |
| Deployment | Docker Compose, Nginx |
| Tests | Node test runner with an in-memory MongoDB, Vitest, pytest |

## Screenshots

All screenshots show the demo data created by `npm run seed`.

![Four-day Hyderabad itinerary with times, costs and crowd levels](screenshots/itinerary.png)

| Budget and expenses | Splitting costs in a group |
| --- | --- |
| ![Expenses by category and day](screenshots/expenses.png) | ![Who owes whom](screenshots/group-expenses.png) |

| Trips | Simulated flight search |
| --- | --- |
| ![Trips shown as tickets](screenshots/trips.png) | ![Flight offers](screenshots/booking.png) |

**Landing page**

![Landing page](screenshots/landing.png)

## System Architecture

```text
React app --/api--> Express API ----> MongoDB
   |                    |
   |                    +--> FastAPI crowd service (falls back to simple rules if it is down)
   |                    +--> Open-Meteo, or OpenWeather if a key is set
   |                    +--> hourly alert job (node-cron)
   |
   +--> OpenStreetMap tiles, OSRM road routes
   +--> service worker (app shell) and IndexedDB (saved plans) for offline reading
```

### Project workflow

1. **Create a trip** with a city, dates, budget and interests.
2. **Generate an itinerary.** The planner ranks attractions by interest, fits them around meals, keeps entry fees within the daily budget where it can, and orders each day by distance. All visits are sent to the crowd service in one request.
3. **Book and spend.** Bookings and expenses count against the trip budget.
4. **Before leaving,** the hourly job adds reminders and rain or crowd alerts, and *Adapt to conditions* updates the plan.
5. **Start the live trip** and follow it stop by stop.

## Project Structure

```text
Tripzy/
├── backend/
│   ├── src/
│   │   ├── app.js, server.js    Express app; startup and alert schedule
│   │   ├── routes/              URLs and input validation
│   │   ├── controllers/         request handling and ownership checks
│   │   ├── services/            itinerary, weather, crowd, cab, search, split, budget and alert logic
│   │   ├── models/              Mongoose schemas
│   │   ├── data/destinations.js curated cities and attractions
│   │   └── utils/               geography, HTTP helpers, logger, demo data
│   └── tests/
├── frontend/
│   ├── src/
│   │   ├── pages/               one file per screen
│   │   ├── components/          ui, layout, map, trips, booking, itinerary, livetrip, groups
│   │   ├── hooks/, store/       GPS, online status, actions; signed-in user
│   │   ├── services/api.js      API client
│   │   └── utils/               formatting, distances, offline copies
│   └── public/                  service worker, manifest, icons
├── ml-service/
│   ├── main.py                  prediction API
│   ├── train_model.py           generates the synthetic data and trains the model
│   ├── features.py              columns shared by training and serving
│   └── data/, models/           dataset, trained model and its metadata
├── screenshots/
└── docker-compose.yml
```

## Getting Started

### Prerequisites

- Node.js 22 or newer
- MongoDB 7 or newer, local or Atlas
- Python 3.11 to 3.14

With Docker you need none of these.

### Installation

```bash
git clone https://github.com/kethan1906/Tripzy.git
cd Tripzy

cd backend && npm install && cd ..
cd frontend && npm install && cd ..

cd ml-service
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### Configuration

Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` and `JWT_SECRET`. The API does not start without them.

| Variable | Required | Meaning |
| --- | --- | --- |
| `MONGODB_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | Long random string that signs login tokens |
| `JWT_EXPIRES_IN` | no | Token lifetime, default `7d` |
| `OPENWEATHER_API_KEY` | no | Use OpenWeather; without it Open-Meteo is used, which needs no key |
| `ML_SERVICE_URL` | no | Default `http://localhost:8000` |
| `FRONTEND_URL` | no | Allowed browser origin, default `http://localhost:3000` |
| `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX` | no | Default 1000 requests per 15 minutes |
| `TRUST_PROXY` | no | Set to `1` behind one reverse proxy |

The frontend needs no settings. `VITE_API_URL` in `frontend/.env` is only for an API on another origin.

### Database setup

```bash
cd backend
npm run seed      # sign in with demo@tripzy.com / demo1234
```

This is optional. It creates two demo accounts and replaces only their data.

### Running the application

In three terminals:

```bash
cd ml-service && source .venv/bin/activate && python main.py   # http://localhost:8000
cd backend && npm run dev                                      # http://localhost:5000
cd frontend && npm run dev                                     # http://localhost:3000
```

Open http://localhost:3000.

**With Docker Compose** instead:

```bash
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
docker compose up --build      # http://localhost:3000
```

### Using the app

1. **Trips:** create a trip, then open it and choose **Generate itinerary**.
2. **Itineraries:** remove activities, rename the plan, adapt it to the forecast, or start it as a live trip.
3. **Live trip:** choose **Use GPS** to be checked in automatically, or mark stops done yourself.
4. **Crowd map:** predicted crowd at each sight now, or the route of an itinerary day.
5. **Groups:** share the invite code. The owner can attach a trip and an itinerary.

## API Reference

All `/api` routes except register, login and destinations need `Authorization: Bearer <token>`. Errors are JSON: `{"error": "message"}`.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/register`, `/login`; `GET /api/auth/me`; `PUT /api/auth/profile`, `/change-password` |
| Destinations | `GET /api/destinations` |
| Trips | `GET`, `POST /api/trips`; `GET`, `PUT`, `DELETE /api/trips/:id`; `GET /api/trips/:id/stats` |
| Itineraries | `GET /api/itinerary`; `POST /api/itinerary/generate`; `GET`, `PUT`, `DELETE /api/itinerary/:id`; `PUT /api/itinerary/:id/adapt` |
| Live trip | `POST /api/livetrip/start`; `GET /api/livetrip/active`; `PUT /api/livetrip/:id/step/:index/complete`, `/skip`; `PUT /api/livetrip/:id/location`, `/pause`, `/resume`, `/end`; `GET /api/livetrip/:id/transport-options` |
| Bookings | `GET /api/bookings/search/flights`, `/trains`, `/buses`, `/hotels`, `/guides`; `GET`, `POST /api/bookings`; `GET /api/bookings/summary`, `/:id`; `PUT /api/bookings/:id/cancel` |
| Expenses | `GET /api/expenses/all`, `/:tripId`, `/:tripId/analysis`; `POST /api/expenses`; `PUT`, `DELETE /api/expenses/:id` |
| Groups | `GET`, `POST /api/groups`; `GET`, `PUT`, `DELETE /api/groups/:id`; `POST /api/groups/join/:code`; `POST /api/groups/:id/leave`, `/polls`, `/expenses`, `/settle`, `/messages`; `POST /api/groups/:id/polls/:pollId/vote`; `PUT /api/groups/:id/polls/:pollId/close`; `GET /api/groups/:id/balances` |
| Alerts | `GET`, `POST /api/alerts`; `POST /api/alerts/refresh`; `PUT /api/alerts/read-all`, `/:id/read`; `DELETE /api/alerts/:id` |
| Weather and crowds | `GET /api/weather/current`, `/forecast`; `POST /api/crowd/predict`; `GET /api/crowd/hotspots` |
| Health | `GET /health` |

Crowd service (interactive docs at http://localhost:8000/docs):

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health`, `/model/info` | Status, and model details with accuracy |
| `POST` | `/predict/crowd` | Level, score, confidence and peak hours for one visit |
| `POST` | `/predict/crowd/batch` | Up to 100 visits in one request |
| `GET` | `/predict/crowd/hourly` | All 24 hours of a day |

## Implementation Details

### Database design

| Collection | Holds |
| --- | --- |
| `users` | Account, travel style, alert settings |
| `trips` | Destination, dates, budget, interests, status |
| `itineraries` | Days with their activities, and a change log |
| `livetrips` | A run through an itinerary: stops, progress, recent positions |
| `bookings` | Booked offers with a reference |
| `expenses` | Amounts by category, linked to a trip and sometimes a booking |
| `alerts` | Messages; generated ones have a key that prevents duplicates |
| `groups` | Members, polls, split expenses and the latest 500 messages |

Every query is limited to the signed-in user's own data or groups. Deleting a trip deletes what belongs to it.

### Crowd model

A random forest predicts low, medium or high from the hour, weekday, month, weather, type of place and city. It is trained on **8,000 synthetic rows** that `train_model.py` generates from hand-written rules plus noise. Its accuracy on held-out synthetic rows is 84.9%, against 69.1% for always guessing the most common level. That measures how well it recovers the rules, **not** how well it predicts real crowds.

### Design decisions

- **Bookings cannot be repriced by the client.** A search always returns the same offers, so the API rebuilds the chosen offer from its id and the search, and uses its own price.
- **Weather is never invented.** If the provider is unreachable the app says so.
- **Crowds use local time at the destination**, not the server's or the traveller's.
- **Money is split in whole cents,** so shares always add up to the total.

## Testing

```bash
cd backend && npm test && npm run lint       # 61 tests
cd frontend && npm test && npm run lint      # 7 tests
cd ml-service && pip install -r requirements-dev.txt && pytest      # 11 tests
```

The first backend run downloads a MongoDB binary. The backend tests call the API over HTTP with a real in-memory MongoDB, and cover sign-in, ownership checks, budgets, booking and cancelling, itinerary generation for every city, adapting to rain, the live trip, group money and the alert job. Weather and crowd responses are stubbed. The screens have no automated tests in this repository; they were exercised in a headless browser at phone, tablet and desktop widths, including simulated GPS and offline reading.

## Limitations

- Bookings are simulated. There is no payment and no airline, rail or hotel supplier.
- Itineraries and the crowd map cover 11 cities. Weather works for any city.
- Crowd levels come from a model trained on synthetic data.
- Cab fares are estimates (`base + distance × rate`), and only the Uber link fills in the destination.
- Budgets are in US dollars, with no currency conversion.
- Group chat refreshes every 10 seconds. There are no push notifications or emails.
- The public OSRM and OpenStreetMap servers are for light use. A busy deployment needs its own.

## Future Improvements

These are **not implemented**.

- Real booking suppliers and payments.
- More cities, or attractions from a places API.
- Training on real footfall data.
- Several currencies.
- Live chat over WebSockets, and push notifications.

## License

[MIT](LICENSE)

## Author

**M. Srinikethan**  
B.Tech, Data Science  
VNR Vignana Jyothi Institute of Engineering and Technology (VNR VJIET)  
GitHub: [@kethan1906](https://github.com/kethan1906)
