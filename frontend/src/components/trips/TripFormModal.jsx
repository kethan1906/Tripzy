import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { destinationsAPI, tripsAPI } from '../../services/api'
import { useAction } from '../../hooks/useAction'
import { Button, Field, Modal, ToggleGroup } from '../ui'
import { INTERESTS, STATUSES, STYLES } from './options'

const day = (value) => (value ? value.slice(0, 10) : '')

export default function TripFormModal({ trip, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: trip?.title || '', destination: trip?.destinations?.[0]?.name || '', startDate: day(trip?.startDate), endDate: day(trip?.endDate),
    budget: trip?.budget?.total ?? '', travelStyle: trip?.travelStyle || 'comfort', status: trip?.status || 'planning',
    interests: trip?.interests || [], notes: trip?.notes || '',
  })
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const cities = useQuery({ queryKey: ['destinations'], queryFn: destinationsAPI.getAll, staleTime: Infinity })
  const save = useAction((data) => (trip ? tripsAPI.update(trip._id, data) : tripsAPI.create(data)), {
    refresh: [['trips'], ['trip']], success: trip ? 'Trip updated' : 'Trip created',
    onSuccess: (data) => { onSaved?.(data.trip); onClose() },
  })

  const submit = (e) => {
    e.preventDefault()
    const { destination, budget, ...rest } = form
    save.mutate({ ...rest, destinations: [{ name: destination.trim() }], budget: { total: Number(budget) } })
  }

  return (
    <Modal title={trip ? 'Edit trip' : 'New trip'} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" className="sm:col-span-2">
          <input className="input" value={form.title} onChange={set('title')} maxLength={200} required placeholder="Hyderabad long weekend" />
        </Field>
        <Field label="Destination" className="sm:col-span-2" hint="Itineraries and crowd maps cover the suggested cities.">
          <input className="input" list="cities" value={form.destination} onChange={set('destination')} required placeholder="Hyderabad" />
          <datalist id="cities">{cities.data?.data.destinations.map((d) => <option key={d.city} value={d.city} />)}</datalist>
        </Field>
        <Field label="First day"><input type="date" className="input" value={form.startDate} onChange={set('startDate')} required /></Field>
        <Field label="Last day"><input type="date" className="input" min={form.startDate} value={form.endDate} onChange={set('endDate')} required /></Field>
        <Field label="Budget (USD)"><input type="number" min="1" className="input" value={form.budget} onChange={set('budget')} required /></Field>
        <Field label="Travel style">
          <select className="input capitalize" value={form.travelStyle} onChange={set('travelStyle')}>{STYLES.map((s) => <option key={s}>{s}</option>)}</select>
        </Field>
        {trip && (
          <Field label="Status" className="sm:col-span-2">
            <select className="input capitalize" value={form.status} onChange={set('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          </Field>
        )}
        <div className="field sm:col-span-2">
          <span className="label">Interests</span>
          <ToggleGroup label="Interests" options={INTERESTS} value={form.interests} onChange={(interests) => setForm({ ...form, interests })} />
        </div>
        <Field label="Notes" className="sm:col-span-2"><textarea className="input" rows={2} maxLength={2000} value={form.notes} onChange={set('notes')} /></Field>
        <div className="flex justify-end gap-3 sm:col-span-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={save.isPending}>{trip ? 'Save changes' : 'Create trip'}</Button>
        </div>
      </form>
    </Modal>
  )
}
