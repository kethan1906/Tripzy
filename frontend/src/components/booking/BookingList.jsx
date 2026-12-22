import { useState } from 'react'
import { Bus, Compass, Hotel, Plane, TrainFront } from 'lucide-react'
import { bookingsAPI } from '../../services/api'
import { useAction } from '../../hooks/useAction'
import { formatClock, formatDay, formatRange, money } from '../../utils/format'
import { Button, ConfirmModal } from '../ui'

const ICONS = { flight: Plane, train: TrainFront, bus: Bus, hotel: Hotel, tour_guide: Compass }

const describe = (b) => {
  if (b.type === 'hotel') return { title: b.hotel.name, when: formatRange(b.hotel.checkIn, b.hotel.checkOut) }
  if (b.type === 'tour_guide') return { title: b.tourGuide.name, when: formatDay(b.tourGuide.date) }
  return { title: `${b.transport.from} to ${b.transport.to}`, when: `${formatDay(b.transport.departureTime)}, ${formatClock(b.transport.departureTime)}, ${b.transport.carrier}` }
}

export default function BookingList({ bookings }) {
  const [cancelling, setCancelling] = useState(null)
  const cancel = useAction((id) => bookingsAPI.cancel(id), {
    refresh: [['bookings'], ['expenses']], success: 'Booking cancelled and its expense removed', onSuccess: () => setCancelling(null),
  })
  return (
    <>
      <ul className="m-0 grid list-none gap-3 p-0">
        {bookings.map((b) => {
          const Icon = ICONS[b.type]
          const { title, when } = describe(b)
          const cancelled = b.status === 'cancelled'
          return (
            <li key={b._id} className="rule flex flex-wrap items-center gap-3 pt-3 first:border-0 first:pt-0">
              <Icon size={22} aria-label={b.type.replace('_', ' ')} />
              <div className="min-w-0 flex-1">
                <div className={cancelled ? 'font-bold line-through' : 'font-bold'}>{title}</div>
                <div className="hint">{when}. Ref {b.bookingReference}</div>
              </div>
              <strong className="tabular-nums">{money(b.pricing.totalPrice)}</strong>
              {cancelled ? <span className="badge high">Cancelled</span> : <Button small onClick={() => setCancelling(b)}>Cancel</Button>}
            </li>
          )
        })}
      </ul>
      {cancelling && (
        <ConfirmModal title="Cancel this booking?" confirmLabel="Cancel booking" busy={cancel.isPending} onClose={() => setCancelling(null)} onConfirm={() => cancel.mutate(cancelling._id)}>
          {describe(cancelling).title} will be marked as cancelled and its expense removed from your budget.
        </ConfirmModal>
      )}
    </>
  )
}
