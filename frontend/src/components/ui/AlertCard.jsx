import { Link } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { Bell, CalendarDays, CloudRain, ShieldAlert, Ticket, Users } from 'lucide-react'
import clsx from 'clsx'

const ICONS = { weather: CloudRain, crowd: Users, booking: Ticket, itinerary: CalendarDays, safety: ShieldAlert, system: Bell }
const TONES = { warning: 'medium', danger: 'high', critical: 'high', info: 'info' }

export default function AlertCard({ alert, compact, children }) {
  const Icon = ICONS[alert.type] || Bell
  return (
    <article className={clsx('flex gap-3 rounded-lg p-3.5', alert.isRead ? 'bg-panel shadow-[0_0_0_1px_var(--hair)]' : 'bg-[var(--caption)]')}>
      <span className={clsx('badge h-fit !rounded-lg !p-1.5', TONES[alert.severity])}><Icon size={18} aria-label={alert.type} /></span>
      <div className="min-w-0 flex-1">
        <h3 className="font-bold">{alert.title}</h3>
        <p className="text-[15px]">{alert.message}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="soft">{formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })}</span>
          {alert.action?.url && <Link to={alert.action.url} className="link">{alert.action.label}</Link>}
          {!compact && children}
        </div>
      </div>
    </article>
  )
}
