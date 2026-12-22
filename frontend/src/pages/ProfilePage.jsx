import { useState } from 'react'
import toast from 'react-hot-toast'
import { authAPI } from '../services/api'
import { useAction } from '../hooks/useAction'
import useAuthStore from '../store/authStore'
import { Button, Field, PageHeader, Panel } from '../components/ui'
import { STYLES } from '../components/trips/options'

const NOTIFICATIONS = [['tripReminders', 'Departure reminders'], ['weatherAlerts', 'Rain on trip days'], ['crowdAlerts', 'Busy itinerary days']]

export default function ProfilePage() {
  const { user, setUser } = useAuthStore()
  const [name, setName] = useState(user.name)
  const [travelStyle, setTravelStyle] = useState(user.preferences.travelStyle)
  const [notifications, setNotifications] = useState(user.preferences.notifications)
  const [password, setPassword] = useState({ current: '', next: '', confirm: '' })
  const save = useAction(authAPI.updateProfile, { success: 'Profile saved', onSuccess: (data) => setUser(data.user) })
  const change = useAction(authAPI.changePassword, { success: 'Password changed', onSuccess: () => setPassword({ current: '', next: '', confirm: '' }) })
  const setPw = (key) => (e) => setPassword({ ...password, [key]: e.target.value })

  const submitPassword = (e) => {
    e.preventDefault()
    if (password.next !== password.confirm) toast.error('The two new passwords do not match.')
    else change.mutate({ currentPassword: password.current, newPassword: password.next })
  }

  return (
    <>
      <PageHeader title="Profile" intro={`Signed in as ${user.email}`} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Details and alerts">
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate({ name, preferences: { travelStyle, notifications } }) }}>
            <Field label="Name"><input className="input" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Usual travel style" hint="Used for plans drafted from a booking without a trip.">
              <select className="input capitalize" value={travelStyle} onChange={(e) => setTravelStyle(e.target.value)}>{STYLES.map((s) => <option key={s}>{s}</option>)}</select>
            </Field>
            <fieldset className="m-0 grid justify-items-start gap-2 border-0 p-0">
              <legend className="label mb-1">Alert me about</legend>
              {NOTIFICATIONS.map(([key, label]) => (
                <label key={key} className="check !font-normal"><input type="checkbox" checked={notifications[key] !== false} onChange={(e) => setNotifications({ ...notifications, [key]: e.target.checked })} /> {label}</label>
              ))}
            </fieldset>
            <Button type="submit" variant="primary" className="justify-self-start" busy={save.isPending}>Save profile</Button>
          </form>
        </Panel>
        <Panel title="Password">
          <form className="grid gap-4" onSubmit={submitPassword}>
            <Field label="Current password"><input type="password" className="input" autoComplete="current-password" required value={password.current} onChange={setPw('current')} /></Field>
            <Field label="New password" hint="At least 6 characters"><input type="password" className="input" autoComplete="new-password" minLength={6} maxLength={72} required value={password.next} onChange={setPw('next')} /></Field>
            <Field label="Repeat new password"><input type="password" className="input" autoComplete="new-password" required value={password.confirm} onChange={setPw('confirm')} /></Field>
            <Button type="submit" className="justify-self-start" busy={change.isPending}>Change password</Button>
          </form>
        </Panel>
      </div>
    </>
  )
}
