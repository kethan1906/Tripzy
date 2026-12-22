import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { bookingsAPI, expensesAPI, itineraryAPI, tripsAPI, weatherAPI } from '../services/api'
import { Button, Empty, Kpi, PageHeader, Panel, QueryState, StatusBadge } from '../components/ui'
import BookingList from '../components/booking/BookingList'
import BudgetMeter from '../components/ui/BudgetMeter'
import TripFormModal from '../components/trips/TripFormModal'
import { daysUntil, errorMessage, formatDay, formatRange, money, plural } from '../utils/format'

const FORECAST_REACH = 14

function TripForecast({ trip }) {
  const city = trip.destinations?.[0]?.name
  const inReach = city && daysUntil(trip.endDate) >= 0 && daysUntil(trip.startDate) < FORECAST_REACH
  const forecast = useQuery({
    queryKey: ['forecast', city], queryFn: () => weatherAPI.getForecast({ city, days: FORECAST_REACH }), enabled: Boolean(inReach), staleTime: 600_000,
  })
  if (!inReach) return <p className="soft">The forecast appears here two weeks before you leave.</p>
  if (forecast.isPending) return <p className="soft">Checking the forecast...</p>
  if (forecast.isError) return <p className="soft">{errorMessage(forecast.error)}</p>
  const days = forecast.data.data.forecast.filter((d) => d.date >= trip.startDate.slice(0, 10) && d.date <= trip.endDate.slice(0, 10))
  if (days.length === 0) return <p className="soft">No forecast for these dates yet.</p>
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {days.map((d) => (
        <li key={d.date} className="flex flex-wrap justify-between gap-x-4">
          <strong>{formatDay(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}</strong>
          <span>{d.description}, {d.temperature.min} to {d.temperature.max}&deg;C, {d.precipitation}% rain chance</span>
        </li>
      ))}
    </ul>
  )
}

export default function TripDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const trip = useQuery({ queryKey: ['trip', id], queryFn: () => tripsAPI.getOne(id) })
  const bookings = useQuery({ queryKey: ['bookings', id], queryFn: () => bookingsAPI.getAll({ tripId: id, limit: 100 }) })
  const analysis = useQuery({ queryKey: ['expenses', id, 'analysis'], queryFn: () => expensesAPI.getAnalysis(id) })
  const plans = useQuery({ queryKey: ['itineraries'], queryFn: itineraryAPI.getAll })

  return (
    <QueryState query={trip}>
      {({ trip: t }) => (
        <>
          <PageHeader title={t.title} intro={`${t.destinations?.[0]?.name || 'No destination'}, ${formatRange(t.startDate, t.endDate)}`}>
            <StatusBadge status={t.status} />
            <Button onClick={() => setEditing(true)}><Pencil size={16} aria-hidden /> Edit</Button>
          </PageHeader>
          <section aria-label="Overview" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi label="Length" value={t.duration} note={t.duration === 1 ? 'day' : 'days'} />
            <Kpi label="Budget" value={money(t.budget.total)} note={`${t.travelStyle} style`} />
            <Kpi label="Spent" value={analysis.data ? money(Math.round(analysis.data.data.analysis.totalSpent)) : '-'} />
            <Kpi label="Bookings" value={bookings.data ? bookings.data.data.bookings.filter((b) => b.status === 'confirmed').length : '-'} />
          </section>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Panel title="Itinerary">
              <QueryState query={plans}>
                {({ itineraries }) => {
                  const plan = itineraries.find((i) => i.trip?._id === id)      // newest first
                  if (!plan) {
                    return (
                      <Empty title="No plan yet">
                        <Button variant="primary" onClick={() => navigate('/itinerary', { state: { planTrip: t } })}>Generate itinerary</Button>
                      </Empty>
                    )
                  }
                  return (
                    <div className="grid gap-3">
                      <p><strong>{plan.title}</strong>, about {money(plan.summary.totalEstimatedCost)}</p>
                      <ol className="m-0 grid list-none gap-1.5 p-0">
                        {plan.days.map((d) => <li key={d.day}><span className="tag mr-2 font-bold">Day {d.day}</span>{d.theme}</li>)}
                      </ol>
                      <Link to={`/itinerary/${plan._id}`} className="btn btn-primary justify-self-start">Open itinerary</Link>
                    </div>
                  )
                }}
              </QueryState>
            </Panel>
            <Panel title="Budget" actions={<Link to={`/expenses/${id}`} className="link">Expenses</Link>}>
              <QueryState query={analysis}>{(data) => <BudgetMeter analysis={data.analysis} />}</QueryState>
            </Panel>
            <Panel title="Weather for the trip"><TripForecast trip={t} /></Panel>
            <Panel title="Bookings" actions={<Link to="/booking" state={{ tripId: id }} className="link">Book something</Link>}>
              <QueryState query={bookings}>{(data) => (data.bookings.length ? <BookingList bookings={data.bookings} /> : <p className="soft italic">No bookings for this trip.</p>)}</QueryState>
            </Panel>
            {(t.notes || t.interests.length > 0) && (
              <Panel title="Notes">
                {t.notes && <p className="whitespace-pre-wrap">{t.notes}</p>}
                {t.interests.length > 0 && <div className="mt-3 flex flex-wrap gap-2" aria-label={plural(t.interests.length, 'interest')}>{t.interests.map((i) => <span key={i} className="tag">{i}</span>)}</div>}
              </Panel>
            )}
          </div>
          {editing && <TripFormModal trip={t} onClose={() => setEditing(false)} />}
        </>
      )}
    </QueryState>
  )
}
