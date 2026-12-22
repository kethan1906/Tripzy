import { Check } from 'lucide-react'
import clsx from 'clsx'
import { hasCoordinates } from '../../utils/geo'

const STATE = { active: 'now', completed: 'done', skipped: 'skipped' }

export default function StepList({ steps, onSelect }) {
  return (
    <ol className="route">
      {steps.map((s, i) => (
        <li key={s._id}>
          <span className={clsx('stop', STATE[s.status])}>{s.status === 'completed' ? <Check size={17} aria-label="Done" /> : i + 1}</span>
          {(i === 0 || steps[i - 1].day !== s.day) && <div className="list-title">Day {s.day}</div>}
          <button type="button" className={clsx('text-left hover:underline', s.status === 'active' && 'font-bold', s.status === 'skipped' && 'line-through')}
            disabled={!hasCoordinates(s.location)} onClick={() => onSelect(s.location.coordinates)}>
            <span className="tabular-nums">{s.time}</span> {s.title}
          </button>
        </li>
      ))}
    </ol>
  )
}
