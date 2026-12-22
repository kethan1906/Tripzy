import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Plane, Plus } from 'lucide-react'
import { alertsAPI, expensesAPI, liveTripAPI, tripsAPI } from '../services/api'
import useAuthStore from '../store/authStore'
import { Button, Empty, Kpi, PageHeader, Panel, QueryState, SavedCopyNotice } from '../components/ui'
import AlertCard from '../components/ui/AlertCard'
import ConditionsPanel from '../components/ui/ConditionsPanel'
import TripTicket from '../components/trips/TripTicket'
import TripFormModal from '../components/trips/TripFormModal'
import { daysUntil, money, plural } from '../utils/format'

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const [creating, setCreating] = useState(false)
  const trips = useQuery({ queryKey: ['trips'], queryFn: tripsAPI.getAll })
  const expenses = useQuery({ queryKey: ['expenses', 'all'], queryFn: () => expensesAPI.getAll() })
  const alerts = useQuery({ queryKey: ['alerts', 'unread'], queryFn: () => alertsAPI.getAll({ isRead: false, limit: 5 }) })
  const live = useQuery({ queryKey: ['live-trip'], queryFn: liveTripAPI.getActive })
  const liveTrip = live.data?.data.liveTrip

  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`}>
        <Button variant="primary" onClick={() => setCreating(true)}><Plus size={18} aria-hidden /> New trip</Button>
      </PageHeader>
      <SavedCopyNotice response={trips.data} />

      {liveTrip && (
        <div className="notice">
          <span>{liveTrip.status === 'paused' ? 'Paused' : 'Live now'}: {liveTrip.steps[liveTrip.currentStepIndex].title}, stop {liveTrip.currentStepIndex + 1} of {liveTrip.steps.length}</span>
          <Link to="/live-trip" className="btn btn-small">Open live trip</Link>
        </div>
      )}

      <QueryState query={trips} label="Loading your trips...">
        {({ trips: all }) => {
          const upcoming = all.filter((t) => !['completed', 'cancelled'].includes(t.status) && daysUntil(t.endDate) >= 0)
          const next = upcoming[0]
          return (
            <>
              <section aria-label="Totals" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Kpi label="Trips" value={all.length} note={plural(upcoming.length, 'upcoming trip')} />
                <Kpi label="Next departure" value={next ? Math.max(0, daysUntil(next.startDate)) : '-'} note={next ? 'days to go' : 'nothing planned'} />
                <Kpi label="Spent" value={expenses.data ? money(Math.round(expenses.data.data.totalSpent)) : '-'} note="across all trips" />
                <Kpi label="Unread alerts" value={alerts.data?.data.unreadCount ?? '-'} />
              </section>

              <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr]">
                <Panel title="Coming up" actions={<Link to="/trips" className="link">All trips</Link>}>
                  {upcoming.length === 0 ? (
                    <Empty icon={Plane} title="No upcoming trips">
                      <p>Create a trip, then generate a day-by-day plan for it.</p>
                      <Button variant="primary" onClick={() => setCreating(true)}>Create a trip</Button>
                    </Empty>
                  ) : (
                    <div className="grid gap-5 pr-1">{upcoming.slice(0, 3).map((t) => <TripTicket key={t._id} trip={t} />)}</div>
                  )}
                </Panel>
                <div className="grid gap-6">
                  <Panel title="Alerts" actions={<Link to="/alerts" className="link">All alerts</Link>}>
                    <QueryState query={alerts}>
                      {({ alerts: list }) => (list.length === 0
                        ? <p className="soft italic">Nothing needs your attention.</p>
                        : <div className="grid gap-3">{list.slice(0, 3).map((a) => <AlertCard key={a._id} alert={a} compact />)}</div>)}
                    </QueryState>
                  </Panel>
                  <ConditionsPanel initialCity={next?.destinations?.[0]?.name || 'Hyderabad'} />
                </div>
              </div>
            </>
          )
        }}
      </QueryState>
      {creating && <TripFormModal onClose={() => setCreating(false)} />}
    </>
  )
}
