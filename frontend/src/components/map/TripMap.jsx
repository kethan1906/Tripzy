/** Leaflet map. Markers and lines are plain data, so pages never touch the map object. */
import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const pinIcon = ({ label, tone }) => {
  const size = tone === 'you' ? 20 : 30
  const el = document.createElement('div')
  el.className = `pin ${tone || ''}`
  el.textContent = label ?? ''
  return L.divIcon({ className: '', html: el, iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
}

const popup = ({ title, text }) => {
  const el = document.createElement('div')
  const strong = document.createElement('strong')
  strong.textContent = title
  el.append(strong)
  if (text) el.append(document.createElement('br'), text)
  return el
}

/**
 * markers: [{ id, lat, lng, title, text, label, tone }]
 * lines:   [{ points: [[lat, lng]], done }]
 * focus:   { lat, lng, zoom }; changing it moves the map. Otherwise the markers are fitted when `fitKey` changes.
 */
export default function TripMap({ markers, lines = [], focus, fitKey, label }) {
  const element = useRef(null)
  const map = useRef(null)
  const layer = useRef(null)

  useEffect(() => {
    const instance = L.map(element.current).setView([20, 40], 2)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(instance)
    map.current = instance
    layer.current = L.layerGroup().addTo(instance)
    return () => instance.remove()
  }, [])

  useEffect(() => {
    layer.current.clearLayers()
    lines.forEach(({ points, done }) => L.polyline(points, done
      ? { color: '#17694d', weight: 5 }
      : { color: '#0f3640', weight: 3, dashArray: '10 8' }).addTo(layer.current))
    markers.forEach((m) => L.marker([m.lat, m.lng], { icon: pinIcon(m), title: m.title, zIndexOffset: m.tone === 'now' || m.tone === 'you' ? 500 : 0 })
      .bindPopup(popup(m)).addTo(layer.current))
  }, [markers, lines])

  useEffect(() => {
    if (markers.length === 0) return
    map.current.fitBounds(markers.map((m) => [m.lat, m.lng]), { padding: [40, 40], maxZoom: 14, animate: false })
    // Refit only when the caller shows something new, not on every marker change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey])

  useEffect(() => {
    if (focus) map.current.setView([focus.lat, focus.lng], focus.zoom || 15)
  }, [focus])

  return <div ref={element} className="map" role="region" aria-label={label} />
}
