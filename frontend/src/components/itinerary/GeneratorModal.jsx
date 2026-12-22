import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { destinationsAPI, itineraryAPI, tripsAPI } from '../../services/api'
import { useAction } from '../../hooks/useAction'
import { localDate } from '../../utils/format'
import { Button, Field, Modal, QueryState, ToggleGroup } from '../ui'
import { INTERESTS, STYLES } from '../trips/options'

const MAX_DAYS = 14
const fromTrip = (trip) => ({
  tripId: trip._id, startDate: trip.startDate.slice(0, 10), duration: Math.min(MAX_DAYS, trip.duration), budget: trip.budget.total,
  interests: trip.interests, travelStyle: trip.travelStyle,
})

export default function GeneratorModal({ trip, onClose, onCreated }) {
  const [form, setForm] = useState({
    tripId: '', cities: [], startDate: localDate(7), duration: 3, budget: 800, groupSize: 1, interests: [], travelStyle: 'comfort',
    ...(trip && fromTrip(trip)),
  })
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const trips = useQuery({ queryKey: ['trips'], queryFn: tripsAPI.getAll })
  const destinations = useQuery({ queryKey: ['destinations'], queryFn: destinationsAPI.getAll, staleTime: Infinity })
  const generate = useAction(itineraryAPI.generate, {
    refresh: [['itineraries'], ['itinerary']], success: 'Itinerary ready', onSuccess: (data) => { onCreated(data.itinerary); onClose() },
  })

  const chooseTrip = (e) => {
    const chosen = trips.data.data.trips.find((t) => t._id === e.target.value)
    setForm({ ...form, ...(chosen ? { ...fromTrip(chosen), cities: [] } : { tripId: '' }) })
  }

  return (
    <Modal title="New itinerary" onClose={onClose} wide>
      <QueryState query={destinations}>
        {({ destinations: list }) => {
          const names = list.map((d) => d.city)
          const linked = trips.data?.data.trips.find((t) => t._id === form.tripId) || trip
          const tripCity = form.tripId && names.find((n) => linked?.destinations?.[0]?.name?.toLowerCase().startsWith(n.toLowerCase()))
          const cities = form.cities.length ? form.cities : tripCity ? [tripCity] : []
          const submit = (e) => {
            e.preventDefault()
            const { cities: _, tripId, ...rest } = form
            generate.mutate({ ...rest, destinations: cities, ...(tripId && { tripId }) })
          }
          return (
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
              <Field label="For trip" className="sm:col-span-2" hint="Choosing a trip fills in its dates, budget and interests.">
                <select className="input" value={form.tripId} onChange={chooseTrip}>
                  <option value="">Not linked to a trip</option>
                  {(trips.data?.data.trips || []).map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
                </select>
              </Field>
              <div className="field sm:col-span-2">
                <span className="label">Cities</span>
                <ToggleGroup label="Cities" options={names} value={cities} onChange={(next) => setForm({ ...form, cities: next })} />
                <span className="hint">With several cities the days are shared between them, in the order you pick.</span>
              </div>
              <Field label="First day"><input type="date" className="input" required value={form.startDate} onChange={set('startDate')} /></Field>
              <Field label="Days"><input type="number" min={Math.max(1, cities.length)} max={MAX_DAYS} className="input" required value={form.duration} onChange={set('duration')} /></Field>
              <Field label="Budget (USD)"><input type="number" min="1" className="input" required value={form.budget} onChange={set('budget')} /></Field>
              <Field label="People"><input type="number" min="1" max="20" className="input" required value={form.groupSize} onChange={set('groupSize')} /></Field>
              <Field label="Travel style" className="sm:col-span-2">
                <select className="input capitalize" value={form.travelStyle} onChange={set('travelStyle')}>{STYLES.map((s) => <option key={s}>{s}</option>)}</select>
              </Field>
              <div className="field sm:col-span-2">
                <span className="label">Interests</span>
                <ToggleGroup label="Interests" options={INTERESTS} value={form.interests} onChange={(interests) => setForm({ ...form, interests })} />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3 sm:col-span-2">
                {cities.length === 0 && <span className="hint">Pick at least one city.</span>}
                <Button onClick={onClose}>Cancel</Button>
                <Button type="submit" variant="primary" disabled={cities.length === 0 || cities.length > 5} busy={generate.isPending}>Generate</Button>
              </div>
            </form>
          )
        }}
      </QueryState>
    </Modal>
  )
}
