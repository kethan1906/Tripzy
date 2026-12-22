import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { bookingsAPI, tripsAPI } from '../../services/api'
import { useAction } from '../../hooks/useAction'
import { money, plural } from '../../utils/format'
import { Button, Field, Modal } from '../ui'
import { offerLines } from './OfferCard'

const TAX_RATE = 0.1

export default function BookingModal({ offer, params, defaultTripId, onClose }) {
  const [tripId, setTripId] = useState(defaultTripId || '')
  const [result, setResult] = useState(null)
  const trips = useQuery({ queryKey: ['trips'], queryFn: tripsAPI.getAll })
  const open = trips.data?.data.trips.filter((t) => !['completed', 'cancelled'].includes(t.status)) || []
  const book = useAction(bookingsAPI.create, { refresh: [['bookings'], ['expenses'], ['itineraries'], ['itinerary'], ['alerts']], onSuccess: setResult })
  const { title, main, detail } = offerLines(offer)
  const tax = offer.price * TAX_RATE

  if (result) {
    const { booking, itinerary } = result
    return (
      <Modal title="Booked!" onClose={onClose}>
        <div className="grid gap-4">
          <p>Reference <strong>{booking.bookingReference}</strong>. {money(booking.pricing.totalPrice)} was added to your expenses.</p>
          {itinerary && (
            <div className="caption">
              <strong>We also drafted a plan:</strong> {itinerary.title}, {plural(itinerary.days.length, 'day')}.
              <div className="mt-2"><Link className="link" to={`/itinerary/${itinerary._id}`}>Open the itinerary</Link></div>
            </div>
          )}
          <Button variant="primary" className="justify-self-end" onClick={onClose}>Done</Button>
        </div>
      </Modal>
    )
  }
  return (
    <Modal title="Confirm booking" onClose={onClose}>
      <div className="grid gap-4">
        <div><strong>{title}</strong><div>{main}</div><div className="soft">{detail}</div></div>
        <dl className="rule m-0 grid grid-cols-[1fr_auto] gap-y-1 pt-3 tabular-nums">
          <dt>Price</dt><dd className="m-0 text-right">{money(offer.price)}</dd>
          <dt>Taxes (10%)</dt><dd className="m-0 text-right">{money(tax)}</dd>
          <dt className="font-bold">Total</dt><dd className="m-0 text-right font-bold">{money(offer.price + tax)}</dd>
        </dl>
        <Field label="Trip" hint="The cost counts against the trip's budget.">
          <select className="input" value={tripId} onChange={(e) => setTripId(e.target.value)}>
            <option value="">No trip</option>{open.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
          </select>
        </Field>
        <p className="caption">This is a simulated booking. No payment is taken and no real seat or room is reserved.</p>
        <div className="flex justify-end gap-3">
          <Button onClick={onClose}>Back</Button>
          <Button variant="primary" busy={book.isPending} onClick={() => book.mutate({ type: offer.type, offerId: offer.id, params, trip: tripId || undefined })}>Confirm booking</Button>
        </div>
      </div>
    </Modal>
  )
}
