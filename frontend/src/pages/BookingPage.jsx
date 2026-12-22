import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { bookingsAPI } from '../services/api'
import { Button, Empty, ErrorNotice, Field, PageHeader, Panel, QueryState, Tabs } from '../components/ui'
import BookingList from '../components/booking/BookingList'
import BookingModal from '../components/booking/BookingModal'
import OfferCard from '../components/booking/OfferCard'
import { SEARCH_TYPES } from '../components/booking/searchTypes'
import { localDate, plural } from '../utils/format'

function SearchPanel({ type, onBook }) {
  const [form, setForm] = useState(type.initial)
  const [params, setParams] = useState(null)
  const results = useQuery({ queryKey: ['search', type.kind, params], queryFn: () => bookingsAPI.search(type.kind, params), enabled: Boolean(params) })
  return (
    <>
      <Panel>
        <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => { e.preventDefault(); setParams(form) }}>
          {type.fields.map(({ name, label, options, ...input }) => (
            <Field key={name} label={label}>
              {options ? (
                <select className="input capitalize" value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })}>{options.map((o) => <option key={o}>{o}</option>)}</select>
              ) : (
                <input
                  className="input" required value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })}
                  {...(input.type === 'date' && { min: name === 'checkOut' ? form.checkIn : localDate() })}
                  {...(input.type === 'number' && { min: 1, max: 9 })} {...input}
                />
              )}
            </Field>
          ))}
          <div className="sm:col-span-2 lg:col-span-5"><Button type="submit" variant="primary" busy={results.isFetching}><Search size={17} aria-hidden /> Search {type.label.toLowerCase()}</Button></div>
        </form>
      </Panel>
      {results.isError && <ErrorNotice error={results.error} />}
      {results.data && (
        <section aria-label="Search results" className="grid gap-4">
          <h2 className="list-title">{plural(results.data.data.offers.length, 'offer')}, cheapest first</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {results.data.data.offers.map((o) => <OfferCard key={o.id} offer={o} onBook={() => onBook({ offer: o, params })} />)}
          </div>
        </section>
      )}
    </>
  )
}

export default function BookingPage() {
  const { state } = useLocation()
  const [active, setActive] = useState('flight')
  const [choice, setChoice] = useState(null)
  const bookings = useQuery({ queryKey: ['bookings'], queryFn: () => bookingsAPI.getAll({ limit: 100 }) })
  return (
    <>
      <PageHeader title="Book" intro="Try the full booking flow with simulated offers: made-up operators, realistic distances and times. Nothing is charged." />
      <Tabs label="What to book" tabs={SEARCH_TYPES} active={active} onChange={setActive} />
      <SearchPanel key={active} type={SEARCH_TYPES.find((t) => t.id === active)} onBook={setChoice} />
      <Panel title="Your bookings">
        <QueryState query={bookings}>
          {(data) => (data.bookings.length ? <BookingList bookings={data.bookings} /> : <Empty title="No bookings yet"><p>Bookings you make appear here.</p></Empty>)}
        </QueryState>
      </Panel>
      {choice && <BookingModal {...choice} defaultTripId={state?.tripId} onClose={() => setChoice(null)} />}
    </>
  )
}
