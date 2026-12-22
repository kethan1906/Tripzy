import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Bell, CalendarDays, LayoutDashboard, LogOut, Map, Menu, Navigation, Plane, Ticket, Users, Wallet, WifiOff, X } from 'lucide-react'
import useAuthStore from '../../store/authStore'
import { alertsAPI } from '../../services/api'
import { useOnline } from '../../hooks/useOnline'
import { Loading } from '../ui'

const NAV = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/trips', icon: Plane, label: 'Trips' },
  { to: '/booking', icon: Ticket, label: 'Book' },
  { to: '/itinerary', icon: CalendarDays, label: 'Itineraries' },
  { to: '/live-trip', icon: Navigation, label: 'Live trip' },
  { to: '/map', icon: Map, label: 'Crowd map' },
  { to: '/expenses', icon: Wallet, label: 'Expenses' },
  { to: '/groups', icon: Users, label: 'Groups' },
]

function NavLinks({ className }) {
  return NAV.map(({ to, icon: Icon, label }) => (
    <NavLink key={to} to={to} className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''} ${className || ''}`}>
      <Icon size={17} aria-hidden />{label}
    </NavLink>
  ))
}

export default function AppLayout() {
  const { user, logout } = useAuthStore()
  const online = useOnline()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => { setMenuOpen(false); window.scrollTo(0, 0) }, [pathname])

  const { data } = useQuery({
    queryKey: ['alerts', 'unread'], queryFn: () => alertsAPI.getAll({ isRead: false, limit: 5 }), refetchInterval: 60_000,
  })
  const unread = data?.data.unreadCount || 0

  return (
    <>
      <header className="masthead">
        <div className="shell pt-4">
          <div className="flex items-center justify-between gap-3 pb-3">
            <Link to="/dashboard" className="wordmark">Tripzy</Link>
            <div className="flex items-center gap-2 sm:gap-3">
              {!online && <span className="chip chip-pop"><WifiOff size={15} aria-hidden /> Offline</span>}
              <Link to="/alerts" className={`chip ${unread ? 'chip-pop' : ''}`} aria-label={`Alerts, ${unread} unread`}>
                <Bell size={15} aria-hidden /> {unread}
              </Link>
              <Link to="/profile" className="chip hidden sm:inline-flex">{user.name.split(' ')[0]}</Link>
              <button type="button" className="chip hidden lg:inline-flex" onClick={logout}><LogOut size={15} aria-hidden /> Sign out</button>
              <button type="button" className="chip lg:hidden" aria-expanded={menuOpen} aria-label="Menu" onClick={() => setMenuOpen(!menuOpen)}>
                {menuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </div>
          <nav aria-label="Main" className="hidden gap-1 lg:flex"><NavLinks /></nav>
          {menuOpen && (
            <nav aria-label="Main" className="grid grid-cols-2 gap-1 pb-3 sm:grid-cols-4 lg:hidden">
              <NavLinks className="!rounded-lg" />
              <NavLink to="/profile" className="nav-tab !rounded-lg">Profile</NavLink>
              <button type="button" className="nav-tab" onClick={logout}><LogOut size={17} aria-hidden /> Sign out</button>
            </nav>
          )}
        </div>
      </header>
      <main className="shell grid gap-6 pb-12 pt-6">
        <Suspense fallback={<Loading />}><Outlet /></Suspense>
      </main>
    </>
  )
}
