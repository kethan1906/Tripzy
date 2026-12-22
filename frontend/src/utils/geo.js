const toRad = (deg) => (deg * Math.PI) / 180

export const hasCoordinates = (place) => Number.isFinite(place?.coordinates?.lat) && Number.isFinite(place?.coordinates?.lng)

/** Great-circle distance in metres between two { lat, lng } points. */
export const metresBetween = (a, b) => {
  const h = Math.sin(toRad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(toRad(b.lng - a.lng) / 2) ** 2
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

export const formatDistance = (metres) => (metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`)

/** Driving route through the points from the public OSRM server, or null when it is unavailable. */
export const fetchRoadRoute = async (points, signal) => {
  if (points.length < 2) return null
  try {
    const path = points.map((p) => `${p.lng},${p.lat}`).join(';')
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${path}?overview=full&geometries=geojson`, { signal })
    const route = (await res.json()).routes?.[0]
    return route ? { line: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]), metres: route.distance, minutes: route.duration / 60 } : null
  } catch {
    return null
  }
}
