/** API client. Every function returns the axios response; errors are left to the caller. */
import axios from 'axios'
import { withOfflineCopy } from '../utils/offlineCache'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 20000 })

let onSessionExpired = () => {}

/** Called by the auth store, which owns the token. */
export const setToken = (token) => {
  if (token) api.defaults.headers.common.Authorization = `Bearer ${token}`
  else delete api.defaults.headers.common.Authorization
}
export const setSessionExpiredHandler = (handler) => { onSessionExpired = handler }

api.interceptors.response.use(undefined, (error) => {
  // A 401 on the login form means a wrong password, not an expired session.
  if (error.response?.status === 401 && !error.config.url.startsWith('/auth/login')) onSessionExpired()
  return Promise.reject(error)
})

export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/change-password', data),
}

export const destinationsAPI = { getAll: () => api.get('/destinations') }

export const tripsAPI = {
  getAll: () => withOfflineCopy('trips', () => api.get('/trips', { params: { limit: 100, sort: 'startDate' } })),
  getOne: (id) => withOfflineCopy(`trip:${id}`, () => api.get(`/trips/${id}`)),
  create: (data) => api.post('/trips', data),
  update: (id, data) => api.put(`/trips/${id}`, data),
  remove: (id) => api.delete(`/trips/${id}`),
}

export const bookingsAPI = {
  search: (kind, params) => api.get(`/bookings/search/${kind}`, { params }),
  getAll: (params) => api.get('/bookings', { params }),
  create: (data) => api.post('/bookings', data),
  cancel: (id) => api.put(`/bookings/${id}/cancel`),
}

export const itineraryAPI = {
  getAll: () => withOfflineCopy('itineraries', () => api.get('/itinerary')),
  /** Accepts an itinerary id or a trip id. */
  getOne: (id) => withOfflineCopy(`itinerary:${id}`, () => api.get(`/itinerary/${id}`)),
  generate: (data) => api.post('/itinerary/generate', data),
  update: (id, data) => api.put(`/itinerary/${id}`, data),
  adapt: (id) => api.put(`/itinerary/${id}/adapt`),
  remove: (id) => api.delete(`/itinerary/${id}`),
}

export const expensesAPI = {
  getAll: (tripId = 'all') => api.get(`/expenses/${tripId}`, { params: { limit: 100 } }),
  getAnalysis: (tripId) => api.get(`/expenses/${tripId}/analysis`),
  create: (data) => api.post('/expenses', data),
  update: (id, data) => api.put(`/expenses/${id}`, data),
  remove: (id) => api.delete(`/expenses/${id}`),
}

export const alertsAPI = {
  getAll: (params) => api.get('/alerts', { params }),
  refresh: () => api.post('/alerts/refresh'),
  markRead: (id) => api.put(`/alerts/${id}/read`),
  markAllRead: () => api.put('/alerts/read-all'),
  remove: (id) => api.delete(`/alerts/${id}`),
}

export const weatherAPI = {
  getCurrent: (params) => api.get('/weather/current', { params }),
  getForecast: (params) => api.get('/weather/forecast', { params }),
}

export const crowdAPI = {
  predict: (location, locationType) => api.post('/crowd/predict', { location, locationType, datetime: new Date().toISOString() }),
  getHotspots: (city) => api.get('/crowd/hotspots', { params: { city, datetime: new Date().toISOString() } }),
}

export const groupsAPI = {
  getAll: () => api.get('/groups'),
  getOne: (id) => api.get(`/groups/${id}`),
  create: (data) => api.post('/groups', data),
  update: (id, data) => api.put(`/groups/${id}`, data),
  remove: (id) => api.delete(`/groups/${id}`),
  join: (code) => api.post(`/groups/join/${encodeURIComponent(code)}`),
  leave: (id) => api.post(`/groups/${id}/leave`),
  createPoll: (id, data) => api.post(`/groups/${id}/polls`, data),
  vote: (id, pollId, optionId) => api.post(`/groups/${id}/polls/${pollId}/vote`, { optionId }),
  closePoll: (id, pollId) => api.put(`/groups/${id}/polls/${pollId}/close`),
  addExpense: (id, data) => api.post(`/groups/${id}/expenses`, data),
  getBalances: (id) => api.get(`/groups/${id}/balances`),
  settle: (id, memberId) => api.post(`/groups/${id}/settle`, { memberId }),
  sendMessage: (id, message) => api.post(`/groups/${id}/messages`, { message }),
}

export const liveTripAPI = {
  getActive: () => withOfflineCopy('live-trip', () => api.get('/livetrip/active')),
  start: (itineraryId) => api.post('/livetrip/start', { itineraryId }),
  finishStep: (id, index, action) => api.put(`/livetrip/${id}/step/${index}/${action}`),
  updateLocation: (id, point) => api.put(`/livetrip/${id}/location`, point),
  setStatus: (id, action) => api.put(`/livetrip/${id}/${action}`),
  getCabs: (id, from, to) => api.get(`/livetrip/${id}/transport-options`, {
    params: { fromLat: from.lat, fromLng: from.lng, toLat: to.lat, toLng: to.lng },
  }),
}
