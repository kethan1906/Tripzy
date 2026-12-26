import { formatClock, money, plural } from '../../utils/format'
import { Button } from '../ui'

const arrivesLater = (o) => {
  const days = (Date.parse(o.arrivalTime.slice(0, 10)) - Date.parse(o.departureTime.slice(0, 10))) / 86400000
  return days > 0 ? ` (+${days} day${days > 1 ? 's' : ''})` : ''
}

export const offerLines = (o) => {
  if (o.type === 'hotel') return { title: o.name, main: `${o.roomType}, ${plural(o.nights, 'night')}`, detail: `${o.stars}-star, ${plural(o.rooms, 'room')}, ${o.amenities.join(', ')}`, unit: `${money(o.pricePerNight)} a night` }
  if (o.type === 'tour_guide') return { title: o.name, main: `${o.hours} hours`, detail: `In ${o.languages.join(', ')}`, unit: `${money(o.pricePerHour)} an hour` }
  return {
    title: `${o.carrier}${o.number ? ` ${o.number}` : ''}`,
    main: `${formatClock(o.departureTime)} to ${formatClock(o.arrivalTime)}${arrivesLater(o)}`,
    detail: [o.duration, o.class, o.stops !== undefined && (o.stops ? plural(o.stops, 'stop') : 'non-stop')].filter(Boolean).join(', '),
    unit: `${money(o.pricePerPerson)} each`,
  }
}

export default function OfferCard({ offer, onBook }) {
  const { title, main, detail, unit } = offerLines(offer)
  return (
    <article className="ticket">
      <div className="flex-1 p-5">
        <h3 className="font-bold">{title}</h3>
        <p className="mt-1 font-display text-xl font-semibold">{main}</p>
        <p className="soft text-[15px]">{detail}</p>
      </div>
      <div className="ticket-stub flex items-center justify-between gap-3">
        <div><strong className="text-lg tabular-nums">{money(offer.price)}</strong><div className="hint">{unit}</div></div>
        <Button variant="primary" small onClick={() => onBook(offer)}>Book</Button>
      </div>
    </article>
  )
}
