import { CARRIERS, formatDate, formatDaysUntil, formatPrice, formatTime, isLastMinute } from './flightsData'
import type { Airport, Fare } from './types'

type Props = { fare: Fare; airport: Airport | undefined; today: string; best?: boolean }

export function CarrierBadge({ carrier }: { carrier: Fare['carrier'] }) {
  const name = CARRIERS.find((candidate) => candidate.id === carrier)?.name ?? carrier
  return <span className={`carrier-badge carrier-badge-${carrier}`}>{name}</span>
}

export function FlightCard({ fare, airport, today, best = false }: Props) {
  const carrier = CARRIERS.find((candidate) => candidate.id === fare.carrier)
  const lastMinute = isLastMinute(fare, today)
  const times = [`odlet ${formatTime(fare.departure)}`, fare.arrival && `přílet ${formatTime(fare.arrival)}`].filter(Boolean).join(' · ')

  return (
    <article className={`flight-card ${best ? 'flight-card-best' : ''}`}>
      {best && <span className="deal-ribbon">Nejlevnější</span>}
      <div className="flight-card-top">
        <CarrierBadge carrier={fare.carrier} />
        <span className={`flight-when ${lastMinute ? 'flight-when-soon' : ''}`}>
          {lastMinute ? `Last minute · ${formatDaysUntil(fare.date, today)}` : formatDaysUntil(fare.date, today)}
        </span>
      </div>

      <h3>
        <span className="flight-route">{fare.from} → {fare.to}</span>
        {airport?.name ?? fare.to}
      </h3>
      {airport?.country && <p className="flight-country">{airport.country}</p>}

      <p className="flight-date">
        <strong>{formatDate(fare.date)}</strong> {times}
      </p>

      <div className="flight-price-row">
        <strong className="deal-price">{formatPrice(fare.price)}</strong>
        <span className="flight-price-note">jednosměrně, 1 osoba</span>
      </div>

      <a className="deal-link" href={fare.url} target="_blank" rel="noreferrer">
        {carrier?.linkLabel ?? 'Vybrat let'} <span aria-hidden="true">↗</span>
      </a>
    </article>
  )
}
