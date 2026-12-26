import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, Navigation, Users, Wallet } from 'lucide-react'
import { destinationsAPI } from '../services/api'
import PublicHeader from '../components/layout/PublicHeader'
import HeroStrip from '../components/layout/HeroStrip'
import { QueryState } from '../components/ui'

const STRIP = [
  { icon: CalendarDays, title: 'Plan', text: 'Pick a city, dates, budget and interests. Tripzy lays out each day with times, costs and expected crowds.' },
  { icon: Navigation, title: 'Go', text: 'Follow the plan stop by stop on a live map. Near a stop, GPS checks it off. Compare cab fares to the next one.' },
  { icon: Wallet, title: 'Track', text: 'Bookings and expenses count against the trip budget, with an alert at 90% and at 100%.' },
  { icon: Users, title: 'Share', text: 'Invite friends with a code. Chat, vote, split costs and see who owes whom.' },
]

export default function LandingPage() {
  const destinations = useQuery({ queryKey: ['destinations'], queryFn: destinationsAPI.getAll, staleTime: Infinity })
  return (
    <>
      <PublicHeader />
      <section className="hero">
        <HeroStrip />
        <div className="shell min-h-[600px] pt-12 sm:min-h-[640px] sm:pt-16">
          <div className="grid max-w-[620px] justify-items-start gap-5">
            <h1 className="font-display text-[clamp(38px,6vw,68px)] font-semibold leading-[1.02] tracking-[-0.03em]">From &ldquo;let&rsquo;s go&rdquo; to the last cab home</h1>
            <p className="max-w-[48ch] text-lg">Tripzy plans your days, guides you through them on a map, and keeps the money straight, alone or with a group.</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/register" className="btn btn-primary">Plan a trip</Link>
              <Link to="/login" className="btn">Sign in</Link>
            </div>
          </div>
        </div>
      </section>
      <main className="shell grid gap-14 pb-16 pt-14">
        <section aria-label="What Tripzy does" className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {STRIP.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <Icon size={28} strokeWidth={1.75} className="text-[var(--zap)]" aria-hidden />
              <h2 className="panel-title mt-3">{title}</h2>
              <p className="mt-1">{text}</p>
            </div>
          ))}
        </section>

        <section className="panel">
          <h2 className="panel-title">Cities with ready-made plans</h2>
          <p className="soft mb-4 mt-1">Each one has curated attractions with coordinates, visit times and typical entry prices.</p>
          <QueryState query={destinations}>
            {({ destinations: cities }) => (
              <ul className="m-0 grid list-none gap-x-8 gap-y-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
                {cities.map((d) => (
                  <li key={d.city} className="rule pt-3">
                    <strong>{d.city}</strong>, {d.country}
                    <div className="hint">{d.highlights.join(', ')}</div>
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
        </section>
      </main>
    </>
  )
}
