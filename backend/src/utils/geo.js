/** Geography and wall-clock helpers shared by services. */

const toRad = (deg) => (deg * Math.PI) / 180;

/** Great-circle distance in kilometres between two { lat, lng } points. */
const haversineKm = (a, b) => {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

/** An instant as the local wall-clock string "YYYY-MM-DDTHH:mm:ss" in a time zone. */
const wallTime = (instant, timeZone) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
    }).formatToParts(instant).map((p) => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
};

/** The instant at which clocks in `timeZone` show the given date and time. */
const zonedInstant = (dateStr, time, timeZone) => {
  const asUtc = new Date(`${dateStr}T${time}:00Z`);
  const shown = new Date(`${wallTime(asUtc, timeZone)}Z`);
  return new Date(asUtc.getTime() - (shown - asUtc));
};

const isoDate = (date) => new Date(date).toISOString().slice(0, 10);
const addDays = (date, days) => new Date(new Date(date).getTime() + days * 86400000);

module.exports = { haversineKm, wallTime, zonedInstant, isoDate, addDays };
