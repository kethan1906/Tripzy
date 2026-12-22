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
      <main className="shell grid gap-8 pb-14 pt-8">
        <section className="grid items-center gap-8 lg:grid-cols-[5fr_6fr]">
          <div className="grid justify-items-start gap-5">
            <h1 className="font-display text-[clamp(32px,5.4vw,56px)] leading-[1.08]">From &ldquo;let&rsquo;s go&rdquo; to the last cab home</h1>
            <p className="max-w-[48ch] text-lg">Tripzy plans your days, guides you through them on a map, and keeps the money straight, alone or with a group.</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/register" className="btn btn-primary">Plan a trip</Link>
              <Link to="/login" className="btn">Sign in</Link>
            </div>
          </div>
          <div className="panel overflow-hidden !p-0"><HeroStrip /></div>
        </section>

        <section aria-label="What Tripzy does" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STRIP.map(({ icon: Icon, title, text }) => (
            <div key={title} className="panel">
              <Icon size={30} aria-hidden />
              <h2 className="panel-title mt-2">{title}</h2>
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
