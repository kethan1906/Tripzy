import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, Plus } from 'lucide-react'
import clsx from 'clsx'
import { itineraryAPI } from '../services/api'
import { Button, Empty, PageHeader, QueryState, SavedCopyNotice } from '../components/ui'
import GeneratorModal from '../components/itinerary/GeneratorModal'
import ItineraryDetail from '../components/itinerary/ItineraryDetail'
import { money, plural } from '../utils/format'

function Selected({ id }) {
  const itinerary = useQuery({ queryKey: ['itinerary', id], queryFn: () => itineraryAPI.getOne(id) })
  return <QueryState query={itinerary}>{(data) => <ItineraryDetail key={data.itinerary._id} itinerary={data.itinerary} />}</QueryState>
}

export default function ItineraryPage() {
  const { id } = useParams()              // an itinerary id or a trip id
  const { state } = useLocation()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(Boolean(state?.planTrip))
  const list = useQuery({ queryKey: ['itineraries'], queryFn: itineraryAPI.getAll })

  return (
    <>
      <PageHeader title="Itineraries" intro="Day-by-day plans built from curated attractions, your interests and your budget.">
        <Button variant="primary" onClick={() => setCreating(true)}><Plus size={18} aria-hidden /> New itinerary</Button>
      </PageHeader>
      <SavedCopyNotice response={list.data} />
      <QueryState query={list}>
        {({ itineraries }) => {
          if (itineraries.length === 0) return <Empty icon={CalendarDays} title="No itineraries yet"><Button variant="primary" onClick={() => setCreating(true)}>Generate one</Button></Empty>
          const selected = id || itineraries[0]._id
          return (
            <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
              <nav aria-label="Saved itineraries" className="grid gap-3">
                {itineraries.map((i) => (
                  <Link key={i._id} to={`/itinerary/${i._id}`} aria-current={i._id === selected || undefined}
                    className={clsx('block rounded-lg border p-3.5 no-underline', i._id === selected || i.trip?._id === selected ? 'border-[var(--zap)] bg-[var(--info-tint)]' : 'border-[var(--hair)] bg-panel hover:border-[var(--field-line)]')}>
                    <strong>{i.title}</strong>
                    <div className="text-sm">{plural(i.summary.totalDays, 'day')}, {money(i.summary.totalEstimatedCost)}{i.trip && `, ${i.trip.title}`}</div>
                  </Link>
                ))}
              </nav>
              <Selected id={selected} />
            </div>
          )
        }}
      </QueryState>
      {creating && <GeneratorModal trip={state?.planTrip} onClose={() => setCreating(false)} onCreated={(i) => navigate(`/itinerary/${i._id}`, { replace: true })} />}
    </>
  )
}
