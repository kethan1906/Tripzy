import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { groupsAPI, itineraryAPI, tripsAPI } from '../../services/api'
import { useAction } from '../../hooks/useAction'
import { Button, Field, Modal } from '../ui'

export default function GroupFormModal({ group, onClose, onSaved }) {
  const [form, setForm] = useState({ name: group?.name || '', description: group?.description || '', tripId: group?.trip?._id || '', itineraryId: group?.itinerary?._id || '' })
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const trips = useQuery({ queryKey: ['trips'], queryFn: tripsAPI.getAll })
  const plans = useQuery({ queryKey: ['itineraries'], queryFn: itineraryAPI.getAll })
  const save = useAction((data) => (group ? groupsAPI.update(group._id, data) : groupsAPI.create(data)), {
    refresh: [['groups'], ['group']], success: group ? 'Group updated' : 'Group created', onSuccess: (data) => { onClose(); onSaved?.(data.group) },
  })
  return (
    <Modal title={group ? 'Edit group' : 'New group'} onClose={onClose}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(form) }}>
        <Field label="Name"><input className="input" required maxLength={100} value={form.name} onChange={set('name')} /></Field>
        <Field label="Description"><textarea className="input" rows={2} maxLength={500} value={form.description} onChange={set('description')} /></Field>
        <Field label="Trip"><select className="input" value={form.tripId} onChange={set('tripId')}><option value="">None</option>{trips.data?.data.trips.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}</select></Field>
        <Field label="Shared itinerary" hint="Members can read it but not change it."><select className="input" value={form.itineraryId} onChange={set('itineraryId')}><option value="">None</option>{plans.data?.data.itineraries.map((i) => <option key={i._id} value={i._id}>{i.title}</option>)}</select></Field>
        <div className="flex justify-end gap-3"><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" busy={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  )
}
