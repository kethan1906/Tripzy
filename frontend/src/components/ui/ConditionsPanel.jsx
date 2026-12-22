import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { crowdAPI, weatherAPI } from '../../services/api'
import { errorMessage } from '../../utils/format'
import { Button, CrowdBadge, Panel } from '.'

export function WeatherLine({ query }) {
  if (query.isPending) return <p className="soft">Checking the weather...</p>
  if (query.isError) return <p className="soft">{errorMessage(query.error)}</p>
  const { weather, provider } = query.data.data
  return (
    <div>
      <p><strong className="font-display text-2xl">{weather.temperature}&deg;C</strong> <span className="capitalize">{weather.description}</span></p>
      <p className="hint">Feels like {weather.feelsLike}&deg;C, humidity {weather.humidity}%, wind {Math.round(weather.windSpeed * 3.6)} km/h. Source: {provider}.</p>
    </div>
  )
}

export function CrowdLine({ query }) {
  if (query.isPending) return <p className="soft">Estimating crowds...</p>
  if (query.isError) return <p className="soft">{errorMessage(query.error)}</p>
  const { prediction } = query.data.data
  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-center gap-2"><CrowdBadge level={prediction.level} /><span className="hint">Score {prediction.score} of 100</span></div>
      <p className="text-[15px]">{prediction.recommendation}</p>
      <p className="hint">Peak hours: {prediction.peakHours.join(', ')}. {prediction.source === 'model' ? 'Model estimate from synthetic training data.' : 'Rule-based estimate; the prediction service is offline.'}</p>
    </div>
  )
}

/** Weather and crowd estimate for a city right now. */
export default function ConditionsPanel({ initialCity }) {
  const [city, setCity] = useState(initialCity)
  const [draft, setDraft] = useState(initialCity)
  const weather = useQuery({ queryKey: ['weather', city], queryFn: () => weatherAPI.getCurrent({ city }), staleTime: 600_000 })
  const crowd = useQuery({ queryKey: ['crowd', city], queryFn: () => crowdAPI.predict(city), staleTime: 600_000 })
  return (
    <Panel title="Right now in...">
      <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) setCity(draft.trim()) }}>
        <input className="input" aria-label="City" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={100} />
        <Button type="submit">Check</Button>
      </form>
      <div className="grid gap-4"><WeatherLine query={weather} /><div className="rule pt-4"><CrowdLine query={crowd} /></div></div>
    </Panel>
  )
}
