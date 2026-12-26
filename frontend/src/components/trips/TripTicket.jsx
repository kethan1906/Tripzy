import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { daysUntil, formatRange, money, plural } from '../../utils/format'
import { StatusBadge } from '../ui'

const countdown = (trip) => {
  const left = daysUntil(trip.startDate)
  if (trip.status === 'completed' || trip.status === 'cancelled') return null
  if (left > 1) return `In ${left} days`
  if (left === 1) return 'Tomorrow'
  return daysUntil(trip.endDate) >= 0 ? 'Under way' : null
}

/** A trip drawn as a boarding pass. `actions` go on the stub. */
export default function TripTicket({ trip, actions }) {
  const when = countdown(trip)
  return (
    <article className="ticket">
      <div className="flex-1 p-5">
        <div className="mb-2 flex flex-wrap items-center gap-2"><StatusBadge status={trip.status} />{when && <span className="tag font-bold">{when}</span>}</div>
        <h3 className="panel-title break-words"><Link to={`/trips/${trip._id}`} className="no-underline hover:underline">{trip.title}</Link></h3>
        <p className="mt-1 flex items-center gap-1.5 font-bold"><MapPin size={16} aria-hidden />{trip.destinations?.[0]?.name || 'No destination yet'}</p>
      </div>
      <div className="ticket-stub flex flex-wrap items-center justify-between gap-3">
        <div className="text-[15px]">
          <div>{formatRange(trip.startDate, trip.endDate)}</div>
          <div className="soft">{plural(trip.duration, 'day')}, {money(trip.budget?.total)} budget</div>
        </div>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
    </article>
  )
}
