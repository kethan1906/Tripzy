import { CloudSun, MapPin, Trash2, Utensils } from 'lucide-react'
import { duration, formatDay, money } from '../../utils/format'
import { CrowdBadge, Panel } from '../ui'

/** One day of an itinerary as a route of stops. Pass `onRemove` to allow removing activities. */
export default function DayPlan({ day, onRemove }) {
  return (
    <Panel
      title={<>Day {day.day} <span className="font-body text-base font-normal">{formatDay(day.date, { weekday: 'short', day: 'numeric', month: 'short' })}, {day.location}</span></>}
      actions={<><CrowdBadge level={day.crowdForecast?.level} /><span className="tag font-bold">{money(day.estimatedDayCost)}</span></>}
    >
      {day.weather?.description && <p className="caption mb-4 flex items-center gap-2"><CloudSun size={18} aria-hidden /> {day.weather.description}, up to {day.weather.temperature}&deg;C</p>}
      <ol className="route">
        {day.activities.map((a, i) => (
          <li key={a._id}>
            <span className="stop" aria-hidden>{a.category === 'food' ? <Utensils size={15} /> : i + 1}</span>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-3"><strong className="tabular-nums">{a.time}</strong><span className="text-lg font-bold">{a.title}</span></div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px]">
                  <span className="soft inline-flex items-center gap-1"><MapPin size={14} aria-hidden />{a.location?.address}</span>
                  <span className="soft">{duration(a.duration)}</span>
                  <span className="soft">{a.estimatedCost > 0 ? money(a.estimatedCost) : 'Free'}</span>
                  {a.category !== 'food' && <CrowdBadge level={a.crowdLevel} />}
                </div>
                {a.tips?.map((t) => <p key={t} className="caption mt-1.5 inline-block">{t}</p>)}
              </div>
              {onRemove && <button type="button" className="icon-btn shrink-0" aria-label={`Remove ${a.title}`} onClick={() => onRemove(a)}><Trash2 size={16} /></button>}
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}
