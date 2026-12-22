import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { crowdAPI, destinationsAPI, itineraryAPI, weatherAPI } from '../services/api'
import TripMap from '../components/map/TripMap'
import { WeatherLine } from '../components/ui/ConditionsPanel'
import { CrowdBadge, Field, PageHeader, Panel, QueryState } from '../components/ui'
import { formatDay } from '../utils/format'
import { hasCoordinates } from '../utils/geo'

const NONE = []

export default function MapPage() {
  const [city, setCity] = useState('Hyderabad')
  const [planId, setPlanId] = useState('')
  const [day, setDay] = useState(1)
  const [focus, setFocus] = useState(null)
  const destinations = useQuery({ queryKey: ['destinations'], queryFn: destinationsAPI.getAll, staleTime: Infinity })
  const plans = useQuery({ queryKey: ['itineraries'], queryFn: itineraryAPI.getAll })
  const hotspots = useQuery({ queryKey: ['hotspots', city], queryFn: () => crowdAPI.getHotspots(city), staleTime: 300_000 })
  const weather = useQuery({ queryKey: ['weather', city], queryFn: () => weatherAPI.getCurrent({ city }), staleTime: 600_000 })

  const plan = plans.data?.data.itineraries.find((i) => i._id === planId)
  const planDay = plan?.days.find((d) => d.day === day)
  const spots = hotspots.data?.data.hotspots

  const { markers, lines } = useMemo(() => {
    if (planDay) {
      const stops = planDay.activities.filter((a) => a.category !== 'food' || !a.title.match(/^(Lunch|Dinner)$/)).filter((a) => hasCoordinates(a.location))
      return {
        markers: stops.map((a, i) => ({ id: a._id, ...a.location.coordinates, title: a.title, text: `${a.time}, ${a.location.address}`, label: i + 1, tone: a.crowdLevel })),
        lines: [{ points: stops.map((a) => [a.location.coordinates.lat, a.location.coordinates.lng]) }],
      }
    }
    return { markers: (spots || NONE).map((h) => ({ id: h.name, lat: h.lat, lng: h.lng, title: h.name, text: `Crowd score ${h.crowdScore}`, tone: h.crowdLevel })), lines: NONE }
  }, [planDay, spots])

  const choosePlan = (e) => {
    const next = plans.data.data.itineraries.find((i) => i._id === e.target.value)
    setPlanId(e.target.value)
    setDay(1)
    setFocus(null)
    if (next) setCity(next.days[0].location)
  }

  return (
    <>
      <PageHeader title="Crowd map" intro="Predicted crowd at each sight right now, or a day of one of your itineraries." />
      <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr]">
        <div className="panel h-[420px] overflow-hidden !p-0 lg:h-[600px]">
          <TripMap markers={markers} lines={lines} focus={focus} fitKey={`${city}|${planId}|${day}|${markers.length}`} label={`Map of ${city}`} />
        </div>
        <div className="grid gap-6">
          <Panel title="Show">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="City">
                <select className="input" value={city} onChange={(e) => { setCity(e.target.value); setPlanId(''); setFocus(null) }}>
                  {(destinations.data?.data.destinations || [{ city }]).map((d) => <option key={d.city}>{d.city}</option>)}
                </select>
              </Field>
              <Field label="Itinerary">
                <select className="input" value={planId} onChange={choosePlan}><option value="">Crowd levels only</option>{plans.data?.data.itineraries.map((i) => <option key={i._id} value={i._id}>{i.title}</option>)}</select>
              </Field>
            </div>
            {plan && (
              <div role="group" aria-label="Day" className="mt-4 flex flex-wrap gap-2">
                {plan.days.map((d) => <button key={d.day} type="button" className="toggle" aria-pressed={d.day === day} title={formatDay(d.date)} onClick={() => { setDay(d.day); setCity(d.location); setFocus(null) }}>Day {d.day}</button>)}
              </div>
            )}
          </Panel>
          <Panel title={`${city} now`}><WeatherLine query={weather} /></Panel>
          <Panel title="Crowds now">
            <QueryState query={hotspots}>
              {({ hotspots: list }) => (
                <>
                  <ul className="m-0 grid list-none gap-1 p-0">
                    {[...list].sort((a, b) => a.crowdScore - b.crowdScore).map((h) => (
                      <li key={h.name}>
                        <button type="button" className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--caption)]" onClick={() => setFocus({ lat: h.lat, lng: h.lng })}>
                          {h.name} <CrowdBadge level={h.crowdLevel} />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="hint mt-3">Quietest first. {list[0].source === 'model' ? 'Estimates from a model trained on synthetic data, not live counts.' : 'Rule-based estimates; the prediction service is offline.'}</p>
                </>
              )}
            </QueryState>
          </Panel>
        </div>
      </div>
    </>
  )
}
