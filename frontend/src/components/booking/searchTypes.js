/** What each search tab asks for. `kind` is the API path; `type` is the booking type. */
import { Bus, Compass, Hotel, Plane, TrainFront } from 'lucide-react'
import { localDate } from '../../utils/format'

const from = { name: 'from', label: 'From', placeholder: 'Hyderabad' }
const to = { name: 'to', label: 'To', placeholder: 'Delhi' }
const date = { name: 'date', label: 'Date', type: 'date' }
const passengers = { name: 'passengers', label: 'Passengers', type: 'number' }
const route = { from: '', to: '', date: localDate(7), passengers: '1' }

export const SEARCH_TYPES = [
  {
    id: 'flight', kind: 'flights', label: 'Flights', icon: Plane, initial: { ...route, class: 'economy' },
    fields: [from, to, date, passengers, { name: 'class', label: 'Class', options: ['economy', 'business', 'first'] }],
  },
  {
    id: 'hotel', kind: 'hotels', label: 'Hotels', icon: Hotel, initial: { city: '', checkIn: localDate(7), checkOut: localDate(9), guests: '2' },
    fields: [
      { name: 'city', label: 'City', placeholder: 'Hyderabad' }, { name: 'checkIn', label: 'Check-in', type: 'date' },
      { name: 'checkOut', label: 'Check-out', type: 'date' }, { name: 'guests', label: 'Guests', type: 'number' },
    ],
  },
  { id: 'train', kind: 'trains', label: 'Trains', icon: TrainFront, initial: route, fields: [from, to, date, passengers] },
  { id: 'bus', kind: 'buses', label: 'Buses', icon: Bus, initial: route, fields: [from, to, date, passengers] },
  {
    id: 'tour_guide', kind: 'guides', label: 'Guided tours', icon: Compass, initial: { city: '', date: localDate(7) },
    fields: [{ name: 'city', label: 'City', placeholder: 'Tokyo' }, date],
  },
]
