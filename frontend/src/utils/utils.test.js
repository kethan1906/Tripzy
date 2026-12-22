import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { daysUntil, duration, errorMessage, formatClock, formatDay, formatRange, localDate, money } from './format'
import { fetchRoadRoute, formatDistance, hasCoordinates, metresBetween } from './geo'

describe('format', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 22, 23, 30) }))
  afterEach(() => vi.useRealTimers())

  test('money hides empty cents and uses the currency', () => {
    expect(money(1200)).toBe('$1,200')
    expect(money(12.5)).toBe('$12.50')
    expect(money(150000, 'INR')).toBe('₹1,50,000')
  })

  test('calendar days do not shift with the time zone', () => {
    expect(formatDay('2027-01-01T00:00:00.000Z')).toBe('1 Jan 2027')
    expect(formatRange('2027-01-01', '2027-01-03')).toBe('1 Jan to 3 Jan 2027')
    expect(formatClock('2027-01-01T09:05:00.000Z')).toBe('09:05')
  })

  test('today is the local date, even late in the evening', () => {
    expect(localDate()).toBe('2026-12-22')
    expect(localDate(10)).toBe('2027-01-01')
    expect(daysUntil('2026-12-25T00:00:00.000Z')).toBe(3)
  })

  test('durations and errors read naturally', () => {
    expect([45, 60, 95].map(duration)).toEqual(['45 min', '1 h', '1 h 35 min'])
    expect(errorMessage({ response: { data: { error: 'Trip not found.' } } })).toBe('Trip not found.')
    expect(errorMessage(new Error('x'))).toMatch(/Cannot reach/)
  })
})

describe('geo', () => {
  test('distance matches a known pair of landmarks', () => {
    const metres = metresBetween({ lat: 48.8584, lng: 2.2945 }, { lat: 48.8606, lng: 2.3376 })
    expect(metres).toBeGreaterThan(3100)
    expect(metres).toBeLessThan(3200)
    expect(formatDistance(metres)).toMatch(/^3\.[12] km$/)
    expect(formatDistance(42.4)).toBe('42 m')
  })

  test('zero is a valid coordinate', () => {
    expect(hasCoordinates({ coordinates: { lat: 0, lng: 0 } })).toBe(true)
    expect(hasCoordinates({})).toBe(false)
  })

  test('routing failures give null so the map can draw straight lines', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    expect(await fetchRoadRoute([{ lat: 1, lng: 1 }, { lat: 2, lng: 2 }])).toBeNull()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => ({ routes: [{ distance: 900, duration: 120, geometry: { coordinates: [[1, 2]] } }] }) }))
    expect(await fetchRoadRoute([{ lat: 1, lng: 1 }, { lat: 2, lng: 2 }])).toEqual({ line: [[2, 1]], metres: 900, minutes: 2 })
    vi.unstubAllGlobals()
  })
})
