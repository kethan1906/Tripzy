import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Pencil, Plane, Plus, Trash2 } from 'lucide-react'
import { tripsAPI } from '../services/api'
import { useAction } from '../hooks/useAction'
import { Button, ConfirmModal, Empty, PageHeader, QueryState, SavedCopyNotice } from '../components/ui'
import TripTicket from '../components/trips/TripTicket'
import TripFormModal from '../components/trips/TripFormModal'
import { STATUSES } from '../components/trips/options'
import { daysUntil } from '../utils/format'

export default function TripsPage() {
  const [editing, setEditing] = useState(null)      // a trip, or 'new'
  const [deleting, setDeleting] = useState(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const trips = useQuery({ queryKey: ['trips'], queryFn: tripsAPI.getAll })
  const remove = useAction((id) => tripsAPI.remove(id), {
    refresh: [['trips'], ['itineraries'], ['expenses'], ['bookings'], ['live-trip'], ['groups']], success: 'Trip deleted', onSuccess: () => setDeleting(null),
  })
  const matches = (t) => (!status || t.status === status) &&
    [t.title, t.destinations?.[0]?.name].some((text) => text?.toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <>
      <PageHeader title="Trips" intro="Each trip holds its own budget, itinerary, bookings and expenses.">
        <Button variant="primary" onClick={() => setEditing('new')}><Plus size={18} aria-hidden /> New trip</Button>
      </PageHeader>
      <SavedCopyNotice response={trips.data} />
      <div className="flex flex-wrap gap-3">
        <input type="search" className="input max-w-sm flex-1" placeholder="Search by title or city" aria-label="Search trips" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input !w-auto capitalize" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <QueryState query={trips}>
        {({ trips: all }) => {
          // Current and future trips first, soonest at the top; past trips after them.
          const isPast = (t) => t.status === 'completed' || t.status === 'cancelled' || daysUntil(t.endDate) < 0
          const shown = all.filter(matches).sort((a, b) => isPast(a) - isPast(b))
          if (all.length === 0) {
            return <Empty icon={Plane} title="No trips yet"><Button variant="primary" onClick={() => setEditing('new')}>Create your first trip</Button></Empty>
          }
          if (shown.length === 0) return <Empty title="No trips match"><Button onClick={() => { setSearch(''); setStatus('') }}>Clear filters</Button></Empty>
          return (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((t) => (
                <TripTicket key={t._id} trip={t} actions={<>
                  <button type="button" className="icon-btn" aria-label={`Edit ${t.title}`} onClick={() => setEditing(t)}><Pencil size={16} /></button>
                  <button type="button" className="icon-btn" aria-label={`Delete ${t.title}`} onClick={() => setDeleting(t)}><Trash2 size={16} /></button>
                  <Link to={`/trips/${t._id}`} className="btn btn-small btn-primary">Open</Link>
                </>} />
              ))}
            </div>
          )
        }}
      </QueryState>
      {editing && <TripFormModal trip={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmModal title={`Delete ${deleting.title}?`} confirmLabel="Delete trip" busy={remove.isPending} onClose={() => setDeleting(null)} onConfirm={() => remove.mutate(deleting._id)}>
          This also deletes its itineraries, bookings, expenses and alerts. It cannot be undone.
        </ConfirmModal>
      )}
    </>
  )
}
