import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Bell, CheckCheck, RefreshCw } from 'lucide-react'
import { alertsAPI } from '../services/api'
import { useAction } from '../hooks/useAction'
import { Button, Empty, PageHeader, QueryState } from '../components/ui'
import AlertCard from '../components/ui/AlertCard'
import { plural } from '../utils/format'

const TYPES = ['weather', 'crowd', 'itinerary', 'system']
const REFRESH = { refresh: [['alerts']] }

export default function AlertsPage() {
  const [type, setType] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const filter = { limit: 100, ...(type && { type }), ...(unreadOnly && { isRead: false }) }
  const alerts = useQuery({ queryKey: ['alerts', filter], queryFn: () => alertsAPI.getAll(filter) })
  const check = useAction(alertsAPI.refresh, { ...REFRESH, success: ({ created }) => (created ? plural(created, 'new alert') : 'No new alerts') })
  const markRead = useAction(alertsAPI.markRead, REFRESH)
  const markAll = useAction(alertsAPI.markAllRead, REFRESH)
  const remove = useAction(alertsAPI.remove, REFRESH)

  return (
    <>
      <PageHeader title="Alerts" intro="Every hour Tripzy checks trips in the next seven days for departures, rain and busy itinerary days.">
        <Button busy={check.isPending} onClick={() => check.mutate()}><RefreshCw size={16} aria-hidden /> Check now</Button>
        <Button busy={markAll.isPending} disabled={!alerts.data?.data.unreadCount} onClick={() => markAll.mutate()}><CheckCheck size={17} aria-hidden /> Mark all read</Button>
      </PageHeader>
      <div className="flex flex-wrap items-center gap-5">
        <select className="input !w-auto capitalize" aria-label="Alert type" value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        <label className="check"><input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} /> Unread only</label>
      </div>
      <QueryState query={alerts}>
        {({ alerts: list }) => (list.length === 0 ? <Empty icon={Bell} title="All clear"><p>No alerts match.</p></Empty> : (
          <div className="grid gap-3">
            {list.map((a) => (
              <AlertCard key={a._id} alert={a}>
                {!a.isRead && <button type="button" className="link" onClick={() => markRead.mutate(a._id)}>Mark read</button>}
                <button type="button" className="link" onClick={() => remove.mutate(a._id)}>Delete</button>
              </AlertCard>
            ))}
          </div>
        ))}
      </QueryState>
    </>
  )
}
