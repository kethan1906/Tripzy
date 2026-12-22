import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CloudSun, Navigation, Pencil, Trash2 } from 'lucide-react'
import { itineraryAPI, liveTripAPI } from '../../services/api'
import { useAction } from '../../hooks/useAction'
import { formatDay, money, plural } from '../../utils/format'
import { Button, ConfirmModal, Field, Modal, Panel } from '../ui'
import DayPlan from './DayPlan'

const REFRESH = [['itineraries'], ['itinerary']]

function RenameModal({ itinerary, onClose }) {
  const [title, setTitle] = useState(itinerary.title)
  const rename = useAction((value) => itineraryAPI.update(itinerary._id, { title: value }), { refresh: REFRESH, onSuccess: onClose })
  return (
    <Modal title="Rename itinerary" onClose={onClose}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); rename.mutate(title) }}>
        <Field label="Title"><input className="input" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Button type="submit" variant="primary" className="justify-self-end" busy={rename.isPending}>Save</Button>
      </form>
    </Modal>
  )
}

export default function ItineraryDetail({ itinerary }) {
  const navigate = useNavigate()
  const [dialog, setDialog] = useState(null)     // 'rename', 'delete', or an activity to remove
  const close = () => setDialog(null)
  const { summary, params } = itinerary

  const start = useAction(() => liveTripAPI.start(itinerary._id), { refresh: [['live-trip'], ['trips'], ['trip']], onSuccess: () => navigate('/live-trip') })
  const adapt = useAction(() => itineraryAPI.adapt(itinerary._id), {
    refresh: [...REFRESH, ['alerts']],
    success: ({ changes, daysCovered }) => (changes.length ? changes.join('. ') : `Checked ${plural(daysCovered, 'day')} against the forecast. No changes needed.`),
  })
  const remove = useAction(() => itineraryAPI.remove(itinerary._id), { refresh: REFRESH, success: 'Itinerary deleted', onSuccess: () => navigate('/itinerary') })
  const removeActivity = useAction((id) => itineraryAPI.update(itinerary._id, { removeActivityId: id }), { refresh: REFRESH, onSuccess: close })

  return (
    <div className="grid gap-6">
      <Panel
        title={itinerary.title}
        actions={<>
          <button type="button" className="icon-btn" aria-label="Rename itinerary" onClick={() => setDialog('rename')}><Pencil size={16} /></button>
          <button type="button" className="icon-btn" aria-label="Delete itinerary" onClick={() => setDialog('delete')}><Trash2 size={16} /></button>
        </>}
      >
        <p>
          From {formatDay(params.startDate)}, {plural(summary.totalDays, 'day')} for {plural(params.groupSize, 'person').replace('persons', 'people')}.
          {' '}About <strong>{money(summary.totalEstimatedCost)}</strong> for food and entry fees,{' '}
          {summary.withinBudget ? `within the ${money(params.budget)} budget.` : <strong className="text-[var(--high)]">over the {money(params.budget)} budget.</strong>}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="primary" busy={start.isPending} onClick={() => start.mutate()}><Navigation size={17} aria-hidden /> Start live trip</Button>
          <Button busy={adapt.isPending} onClick={() => adapt.mutate()}><CloudSun size={17} aria-hidden /> Adapt to conditions</Button>
        </div>
        <p className="hint mt-3">Adapting checks the forecast, swaps outdoor stops for indoor ones on wet days, and refreshes the crowd levels.</p>
        {itinerary.updates.length > 0 && (
          <details className="mt-3"><summary className="cursor-pointer font-bold">Changes ({itinerary.updates.length})</summary>
            <ul className="mt-1 grid gap-1 pl-5 text-[15px]">{itinerary.updates.map((u) => <li key={u._id}>{u.changes}</li>)}</ul>
          </details>
        )}
      </Panel>
      {itinerary.days.map((d) => <DayPlan key={d.day} day={d} onRemove={setDialog} />)}
      {dialog === 'rename' && <RenameModal itinerary={itinerary} onClose={close} />}
      {dialog === 'delete' && <ConfirmModal title="Delete this itinerary?" confirmLabel="Delete itinerary" busy={remove.isPending} onClose={close} onConfirm={() => remove.mutate()}>{itinerary.title} will be removed. Bookings and expenses stay.</ConfirmModal>}
      {dialog?._id && <ConfirmModal title={`Remove ${dialog.title}?`} confirmLabel="Remove" busy={removeActivity.isPending} onClose={close} onConfirm={() => removeActivity.mutate(dialog._id)}>It will be taken out of the plan and the day&apos;s cost updated.</ConfirmModal>}
    </div>
  )
}
