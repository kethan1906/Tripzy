/** Display helpers. Trip dates are calendar days stored at midnight UTC, so they are always shown in UTC. */

export const money = (value = 0, currency = 'USD') => new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
  style: 'currency', currency, minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2,
}).format(value)

const DAY = { day: 'numeric', month: 'short', year: 'numeric' }

export const formatDay = (value, options = DAY) =>
  value ? new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(new Date(value)) : ''

export const formatRange = (start, end) => `${formatDay(start, { day: 'numeric', month: 'short' })} to ${formatDay(end)}`

/** Clock time of a simulated departure, which is stored as a bare local time. */
export const formatClock = (value) => new Date(value).toISOString().slice(11, 16)

/** Today's date where the user is, as YYYY-MM-DD, moved by a number of days. */
export const localDate = (offset = 0) => {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

/** Whole days from today until a calendar day. Negative when it has passed. */
export const daysUntil = (value) => Math.round((Date.parse(new Date(value).toISOString().slice(0, 10)) - Date.parse(localDate())) / 86400000)

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

export const duration = (minutes) => {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(' ')
}

/** The message to show for a failed request. */
export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') =>
  error?.response?.data?.error || (error?.response ? fallback : 'Cannot reach the Tripzy server. Check your connection.')
