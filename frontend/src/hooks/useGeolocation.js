import { useCallback, useEffect, useRef, useState } from 'react'

const MESSAGES = { 1: 'Location access was refused. Allow it in the browser to use GPS.', 2: 'Your position is unavailable.', 3: 'Finding your position took too long.' }

/** Watches the device position while tracking is on. `onPosition` always sees the latest render's values. */
export const useGeolocation = (onPosition) => {
  const [position, setPosition] = useState(null)
  const [tracking, setTracking] = useState(false)
  const [error, setError] = useState('')
  const handler = useRef(onPosition)
  useEffect(() => { handler.current = onPosition })

  useEffect(() => {
    if (!tracking) return undefined
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const point = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }
        setError('')
        setPosition(point)
        handler.current(point)
      },
      (failure) => {
        setError(MESSAGES[failure.code] || failure.message)
        if (failure.code === 1) setTracking(false)
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [tracking])

  const start = useCallback(() => {
    if (!navigator.geolocation) setError('This device does not support GPS.')
    else setTracking(true)
  }, [])
  const stop = useCallback(() => setTracking(false), [])
  return { position, tracking, error, start, stop }
}
