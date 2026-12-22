import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import useAuthStore from './store/authStore'
import AppLayout from './components/layout/AppLayout'
import { Loading } from './components/ui'
import LandingPage from './pages/LandingPage'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import DashboardPage from './pages/DashboardPage'
import TripsPage from './pages/TripsPage'
import TripDetailPage from './pages/TripDetailPage'
import BookingPage from './pages/BookingPage'
import ItineraryPage from './pages/ItineraryPage'
import ExpensesPage from './pages/ExpensesPage'
import AlertsPage from './pages/AlertsPage'
import GroupsPage from './pages/GroupsPage'
import GroupDetailPage from './pages/GroupDetailPage'
import ProfilePage from './pages/ProfilePage'
import NotFoundPage from './pages/NotFoundPage'

// The map library is only downloaded by the pages that show a map.
const MapPage = lazy(() => import('./pages/MapPage'))
const LiveTripPage = lazy(() => import('./pages/LiveTripPage'))

function RequireAuth() {
  const token = useAuthStore((s) => s.token)
  const location = useLocation()
  return token ? <AppLayout /> : <Navigate to="/login" replace state={{ from: location.pathname }} />
}

function GuestOnly() {
  const token = useAuthStore((s) => s.token)
  const location = useLocation()
  return token ? <Navigate to={location.state?.from || '/dashboard'} replace /> : <Outlet />
}

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<RequireAuth />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/trips/:id" element={<TripDetailPage />} />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/itinerary/:id?" element={<ItineraryPage />} />
          <Route path="/live-trip" element={<LiveTripPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/expenses/:tripId?" element={<ExpensesPage />} />
          <Route path="/groups" element={<GroupsPage />} />
          <Route path="/groups/:id" element={<GroupDetailPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
