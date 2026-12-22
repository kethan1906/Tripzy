import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Check, LocateFixed, Navigation, Pause, Play, SkipForward, Square } from 'lucide-react'
import toast from 'react-hot-toast'
import { crowdAPI, itineraryAPI, liveTripAPI, weatherAPI } from '../services/api'
import { useAction } from '../hooks/useAction'
import { useGeolocation } from '../hooks/useGeolocation'
import { Button, ConfirmModal, CrowdBadge, Empty, Field, PageHeader, Panel, QueryState, SavedCopyNotice } from '../components/ui'
import { CrowdLine, WeatherLine } from '../components/ui/ConditionsPanel'
import CabPanel from '../components/livetrip/CabPanel'
import StepList from '../components/livetrip/StepList'
import TripMap from '../components/map/TripMap'
import { duration } from '../utils/format'
import { fetchRoadRoute, formatDistance, hasCoordinates, metresBetween } from '../utils/geo'

const ARRIVAL_METRES = 50
const LOCATION_UPLOAD_MS = 15_000

function StartPanel() {
  const [choice, setChoice] = useState('')
  const plans = useQuery({ queryKey: ['itineraries'], queryFn: itineraryAPI.getAll })
  const start = useAction(liveTripAPI.start, { refresh: [['live-trip'], ['trips'], ['trip']] })
  return (
    <Panel title="Start a live trip" className="max-w-2xl">
      <p className="mb-4">Pick an itinerary. Its stops appear on a map, you check them off as you go, and with GPS on Tripzy does it when you come within {ARRIVAL_METRES} m.</p>
      <QueryState query={plans}>
        {({ itineraries }) => (itineraries.length === 0 ? (
          <Empty title="You need an itinerary first"><Link to="/itinerary" className="btn btn-primary">Generate an itinerary</Link></Empty>
        ) : (
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); start.mutate(choice || itineraries[0]._id) }}>
            <Field label="Itinerary"><select className="input" value={choice || itineraries[0]._id} onChange={(e) => setChoice(e.target.value)}>{itineraries.map((i) => <option key={i._id} value={i._id}>{i.title}</option>)}</select></Field>
            <Button type="submit" variant="primary" className="justify-self-start" busy={start.isPending}><Navigation size={17} aria-hidden /> Start</Button>
          </form>
        ))}
      </QueryState>
    </Panel>
  )
}

/** Road route through the current day's stops, or null while loading or when routing is unavailable. */
const useRoadRoute = (stops) => {
  const [route, setRoute] = useState(null)
  const key = stops.map((s) => s._id).join()
  useEffect(() => {
    const controller = new AbortController()
    setRoute(null)
    fetchRoadRoute(stops.map((s) => s.location.coordinates), controller.signal).then((r) => { if (!controller.signal.aborted) setRoute(r) })
    return () => controller.abort()
    // `stops` is rebuilt on every refresh; its ids say whether the route really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return route
}

function ActiveTrip({ liveTrip }) {
  const { _id: id, steps, currentStepIndex: index, status, stats } = liveTrip
  const step = steps[index]
  const next = steps[index + 1]
  const [focus, setFocus] = useState(null)
  const [ending, setEnding] = useState(false)
  const lastUpload = useRef(0)
  const refresh = [['live-trip'], ['trips'], ['trip']]

  const finish = useAction((action) => liveTripAPI.finishStep(id, index, action), {
    refresh, success: ({ nextStep }) => (nextStep ? `Next: ${nextStep.title}` : 'Trip complete!'),
  })
  const change = useAction((action) => liveTripAPI.setStatus(id, action), { refresh })

  const gps = useGeolocation((point) => {
    if (status !== 'active') return
    if (Date.now() - lastUpload.current > LOCATION_UPLOAD_MS) {
      lastUpload.current = Date.now()
      liveTripAPI.updateLocation(id, point).catch(() => {})     // the next position is sent anyway
    }
    if (!finish.isPending && hasCoordinates(step.location) && step.type !== 'meal' && metresBetween(point, step.location.coordinates) <= ARRIVAL_METRES) {
      toast.success(`You have arrived at ${step.title}`)
      finish.mutate('complete')
    }
  })

  const place = step.location.coordinates
  const weather = useQuery({ queryKey: ['weather', step._id], queryFn: () => weatherAPI.getCurrent({ lat: place.lat, lon: place.lng }), staleTime: 600_000 })
  const crowd = useQuery({ queryKey: ['crowd', step.city, step._id], queryFn: () => crowdAPI.predict(step.city), staleTime: 600_000 })

  const today = useMemo(() => steps.filter((s) => s.day === step.day && s.type !== 'meal' && hasCoordinates(s.location)), [steps, step.day])
  const route = useRoadRoute(today)
  const lines = useMemo(() => [{ points: route?.line || today.map((s) => [s.location.coordinates.lat, s.location.coordinates.lng]) }], [route, today])
  const markers = useMemo(() => [
    ...today.map((s) => ({
      id: s._id, ...s.location.coordinates, title: s.title, text: `${s.time}, ${s.location.address}`, label: steps.indexOf(s) + 1,
      tone: { active: 'now', completed: 'done' }[s.status],
    })),
    ...(gps.position ? [{ id: 'you', lat: gps.position.lat, lng: gps.position.lng, title: 'You are here', tone: 'you' }] : []),
  ], [today, steps, gps.position])

  // Compare cabs to where the traveller is heading: the current stop with GPS on, otherwise the one after it.
  const cabTo = gps.position ? step : next
  const cabFrom = gps.position || place
  const done = steps.filter((s) => s.status === 'completed').length

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr]">
      <div className="grid gap-6">
        <div className="panel h-[380px] overflow-hidden !p-0 lg:h-[480px]"><TripMap markers={markers} lines={lines} focus={focus} fitKey={`${id}|${step.day}`} label={`Map of day ${step.day}`} /></div>
        <div className="notice">
          <span>{status === 'paused' ? 'Paused.' : 'Live.'} {done} of {steps.length} stops done.{route && ` Today's route: ${formatDistance(route.metres)}, ${duration(route.minutes)} of driving.`}</span>
          {stats.totalDistance > 0 && <span>{stats.totalDistance.toFixed(1)} km tracked</span>}
        </div>
        <Panel title="All stops"><StepList steps={steps} onSelect={(c) => setFocus({ ...c })} /></Panel>
      </div>
      <div className="grid gap-6">
        <div className="bubble mb-4">
          <div className="list-title">Now, stop {index + 1}</div>
          <h2 className="panel-title mt-1">{step.title}</h2>
          <p>{step.time}, {step.location.address}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {step.type !== 'meal' && <CrowdBadge level={step.crowdLevel} />}
            {gps.position && <span className="tag font-bold">{formatDistance(metresBetween(gps.position, place))} away</span>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" disabled={status !== 'active'} busy={finish.isPending} onClick={() => finish.mutate('complete')}><Check size={17} aria-hidden /> Done</Button>
            <Button disabled={status !== 'active' || finish.isPending} onClick={() => finish.mutate('skip')}><SkipForward size={17} aria-hidden /> Skip</Button>
            <a className="btn" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}>Directions</a>
          </div>
        </div>
        <Panel title="Controls">
          <div className="flex flex-wrap gap-2">
            <Button aria-pressed={gps.tracking} onClick={gps.tracking ? gps.stop : gps.start}><LocateFixed size={17} aria-hidden /> {gps.tracking ? 'Stop GPS' : 'Use GPS'}</Button>
            {status === 'active'
              ? <Button busy={change.isPending} onClick={() => change.mutate('pause')}><Pause size={17} aria-hidden /> Pause</Button>
              : <Button variant="primary" busy={change.isPending} onClick={() => change.mutate('resume')}><Play size={17} aria-hidden /> Resume</Button>}
            <Button variant="danger" onClick={() => setEnding(true)}><Square size={15} aria-hidden /> End trip</Button>
          </div>
          {gps.error && <p className="mt-3 font-bold text-[var(--high)]" role="alert">{gps.error}</p>}
          {gps.position && <button type="button" className="link mt-3" onClick={() => setFocus({ ...gps.position })}>Show me on the map</button>}
        </Panel>
        {cabTo && <CabPanel liveTripId={id} from={cabFrom} step={cabTo} />}
        <Panel title="Conditions"><div className="grid gap-4"><WeatherLine query={weather} /><div className="rule pt-4"><CrowdLine query={crowd} /></div></div></Panel>
      </div>
      {ending && <ConfirmModal title="End this live trip?" confirmLabel="End trip" busy={change.isPending} onClose={() => setEnding(false)} onConfirm={() => change.mutate('end')}>The remaining stops stay unvisited. You can start the itinerary again later.</ConfirmModal>}
    </div>
  )
}

export default function LiveTripPage() {
  const active = useQuery({ queryKey: ['live-trip'], queryFn: liveTripAPI.getActive })
  return (
    <>
      <PageHeader title="Live trip" intro={active.data?.data.liveTrip?.itinerary?.title} />
      <SavedCopyNotice response={active.data} />
      <QueryState query={active}>{({ liveTrip }) => (liveTrip ? <ActiveTrip key={liveTrip._id} liveTrip={liveTrip} /> : <StartPanel />)}</QueryState>
    </>
  )
}
