import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink } from 'lucide-react'
import { liveTripAPI } from '../../services/api'
import { money } from '../../utils/format'
import { Panel, QueryState } from '../ui'

/** When to leave to reach a stop on time, or null when that is over two hours away or already past. */
const leaveAdvice = (scheduledTime, etaMinutes, now) => {
  const minutes = Math.round((new Date(scheduledTime) - now) / 60000) - etaMinutes
  if (minutes > 120 || minutes < -60) return null
  return minutes <= 3 ? 'Leave now to arrive on time.' : `Leave in about ${minutes} minutes to arrive on time.`
}

export default function CabPanel({ liveTripId, from, step }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])
  const to = step.location.coordinates
  // Rounded so that small GPS movements do not trigger a new request.
  const key = [from.lat.toFixed(3), from.lng.toFixed(3), step._id]
  const cabs = useQuery({ queryKey: ['cabs', liveTripId, ...key], queryFn: () => liveTripAPI.getCabs(liveTripId, from, to) })
  return (
    <Panel title={`Cab to ${step.title}`}>
      <QueryState query={cabs} label="Estimating fares...">
        {({ cabOptions, distance, cheapest }) => {
          const advice = leaveAdvice(step.scheduledTime, Math.min(...cabOptions.map((c) => c.etaMinutes)), now)
          return (
            <div className="grid gap-3">
              {advice && <p className="notice">{advice}</p>}
              <ul className="m-0 grid list-none gap-2 p-0">
                {cabOptions.map((c) => (
                  <li key={c.provider} className="rule flex items-center gap-3 pt-2 first:border-0 first:pt-0">
                    <div className="flex-1"><strong>{c.provider}</strong> {c.provider === cheapest && <span className="tag">Cheapest</span>}<div className="hint">{c.type}, about {c.etaMinutes} min</div></div>
                    {c.price !== null && <strong className="tabular-nums">{money(c.price, c.currency)}</strong>}
                    <a href={c.link} target="_blank" rel="noreferrer" className="btn btn-small">Open <ExternalLink size={14} aria-hidden /></a>
                  </li>
                ))}
              </ul>
              <p className="hint">About {distance} km by road. {cheapest ? 'Fares are estimates from distance; the app shows the real price.' : 'See the fare in the app.'}</p>
            </div>
          )
        }}
      </QueryState>
    </Panel>
  )
}
