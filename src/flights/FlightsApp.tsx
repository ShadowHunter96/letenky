import { useEffect, useMemo, useState } from 'react'
import '../index.css'
import '../shared/deals.css'
import './flights.css'
import { applyTheme, currentTheme } from '../shared/theme'
import { SiteNav } from '../site/SiteNav'
import { SitePromo } from '../site/SitePromo'
import { CarrierBadge, FlightCard } from './FlightCard'
import {
  CARRIERS, LAST_MINUTE_DAYS, cheapestFare, fareMonths, formatDate, formatDay, formatDaysUntil, formatFlightCount,
  formatMonth, formatPrice, formatTime, sortFares, todayIso, upcomingFares,
} from './flightsData'
import type { CarrierId, FlightsData } from './types'

const ALL_MONTHS = 'all'
const MAX_SHOWN = 60

export function FlightsApp() {
  const [data, setData] = useState<FlightsData | null>(null)
  const [error, setError] = useState('')
  const [hiddenCarriers, setHiddenCarriers] = useState<CarrierId[]>([])
  const [month, setMonth] = useState(ALL_MONTHS)
  const [sortBy, setSortBy] = useState<'price' | 'date'>('price')
  const [showAll, setShowAll] = useState(false)
  const [theme, setTheme] = useState(currentTheme)
  const today = useMemo(() => todayIso(), [])

  useEffect(() => {
    let cancelled = false
    fetch(new URL('data/flights.json', document.baseURI), { cache: 'no-cache' })
      .then((response) => {
        if (!response.ok) throw new Error(`Letenky se nepodařilo načíst (${response.status}).`)
        return response.json() as Promise<FlightsData>
      })
      .then((loaded) => {
        if (!cancelled) setData(loaded)
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Letenky se nepodařilo načíst.')
      })
    return () => { cancelled = true }
  }, [])

  const visible = useMemo(() => {
    const keep = (list: FlightsData['fares'] = []) =>
      upcomingFares(list, today).filter((fare) => !hiddenCarriers.includes(fare.carrier))
    return { fares: keep(data?.fares), lastMinute: keep(data?.lastMinute), cheapest: keep(data?.cheapest) }
  }, [data, hiddenCarriers, today])

  const months = useMemo(() => fareMonths(visible.fares), [visible.fares])
  const selectedMonth = months.includes(month) ? month : ALL_MONTHS
  const cheapFares = useMemo(
    () => sortFares(selectedMonth === ALL_MONTHS ? visible.fares : visible.fares.filter((fare) => fare.date.startsWith(selectedMonth)), sortBy),
    [visible.fares, selectedMonth, sortBy],
  )
  const lastMinute = useMemo(() => sortFares(visible.lastMinute, 'price'), [visible.lastMinute])
  const cheapest = useMemo(() => sortFares(visible.cheapest, 'price'), [visible.cheapest])
  const bestOverall = cheapestFare(visible.cheapest)
  const bestCheap = cheapestFare(cheapFares)
  const bestLastMinute = cheapestFare(lastMinute)
  const maxPrice = data?.maxPrice ?? 300
  const airport = (code: string) => data?.airports[code]
  const placeName = (code: string) => airport(code)?.name ?? code

  const toggleCarrier = (carrier: CarrierId) => {
    setHiddenCarriers((current) => current.includes(carrier) ? current.filter((id) => id !== carrier) : [...current, carrier])
  }

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    setTheme(next)
  }

  return (
    <div className="deals-shell flights-shell">
      <header className="deals-topbar">
        <a className="deals-brand" href="./" aria-label="Letenky z Prahy">
          <span className="deals-brand-mark flights-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" /></svg>
          </span>
          <span>Letenky <strong>z Prahy</strong></span>
        </a>
        <div className="deals-topbar-actions">
          <button
            type="button"
            className="deals-theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Přepnout na světlý režim' : 'Přepnout na tmavý režim'}
            title={theme === 'dark' ? 'Světlý režim' : 'Tmavý režim'}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {theme === 'dark' ? (
                <>
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </>
              ) : (
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              )}
            </svg>
          </button>
        </div>
      </header>

      <div className="promo-layout">
      <main>
        <section className="deals-hero">
          <p className="deals-eyebrow">Jednosměrné lety Ryanair a Wizz Air z letiště Praha</p>
          <h1>Letenky do <span>{maxPrice} Kč</span></h1>
          <p className="deals-hero-text">
            Každý den v cenových kalendářích aerolinek na rok dopředu, do všech přímých destinací z Prahy. Jen cesta tam,
            cena pro jednoho cestujícího s malým příručním zavazadlem.
          </p>
          <div className="deals-highlights">
            <a className="deals-highlight" href="#do-limitu">
              <span className="deals-highlight-title">Do {maxPrice} Kč</span>
              {data ? (
                <>
                  <strong>{formatFlightCount(visible.fares.length)}</strong>
                  <span className="deals-highlight-unit">
                    {bestCheap ? `od ${formatPrice(bestCheap.price)}` : 'teď žádný'}
                  </span>
                </>
              ) : <span className="deals-highlight-unit">načítám…</span>}
            </a>
            <a className="deals-highlight" href="#last-minute">
              <span className="deals-highlight-title">Last minute</span>
              {bestLastMinute ? (
                <>
                  <strong>{formatPrice(bestLastMinute.price)}</strong>
                  <span className="deals-highlight-unit">{placeName(bestLastMinute.to)} · {formatDaysUntil(bestLastMinute.date, today)}</span>
                </>
              ) : <span className="deals-highlight-unit">{data ? `nic do ${LAST_MINUTE_DAYS} dní` : 'načítám…'}</span>}
            </a>
            <a className="deals-highlight" href="#destinace">
              <span className="deals-highlight-title">Nejlevnější let</span>
              {bestOverall ? (
                <>
                  <strong>{formatPrice(bestOverall.price)}</strong>
                  <span className="deals-highlight-unit">{placeName(bestOverall.to)} · {formatDate(bestOverall.date)}</span>
                </>
              ) : <span className="deals-highlight-unit">{data ? 'bez dat' : 'načítám…'}</span>}
            </a>
            <a className="deals-highlight" href="#destinace">
              <span className="deals-highlight-title">Destinací</span>
              <strong>{data ? cheapest.length : '…'}</strong>
              <span className="deals-highlight-unit">přímé lety z Prahy</span>
            </a>
          </div>
        </section>

        <section className="deals-toolbar" aria-label="Aerolinky">
          <span className="deals-toolbar-label">Aerolinky</span>
          <div className="deals-store-toggles">
            {CARRIERS.map((carrier) => {
              const status = data?.carriers.find((candidate) => candidate.id === carrier.id)
              const shown = !hiddenCarriers.includes(carrier.id)
              return (
                <button
                  type="button"
                  key={carrier.id}
                  className={`deals-store-toggle ${shown ? 'is-on' : ''}`}
                  aria-pressed={shown}
                  onClick={() => toggleCarrier(carrier.id)}
                >
                  <CarrierBadge carrier={carrier.id} />
                  <span className={`deals-store-status ${status && !status.ok ? 'is-stale' : ''}`}>
                    {!status ? '…'
                      : !status.fetchedAt ? 'data zatím nejsou'
                        : status.ok ? `aktualizováno ${formatDay(status.fetchedAt)}`
                          : `poslední data z ${formatDay(status.fetchedAt)}`}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {error && <div className="deals-alert" role="alert">{error}</div>}
        {!data && !error && <div className="deals-empty">Načítám letenky…</div>}

        {data && (
          <>
            <section className="deals-category" id="do-limitu">
              <div className="deals-category-heading">
                <div>
                  <h2>Lety do {maxPrice} Kč</h2>
                  <p>Nejlevnější let daného dne do každé destinace · {sortBy === 'price' ? 'od nejlevnějšího' : 'podle data odletu'}</p>
                </div>
                <span className="deals-count">{formatFlightCount(cheapFares.length)}</span>
              </div>

              {visible.fares.length > 0 && (
                <div className="flights-filters">
                  <div className="deals-chips" role="group" aria-label="Měsíc odletu">
                    {[ALL_MONTHS, ...months].map((id) => (
                      <button
                        type="button"
                        key={id}
                        className={`deals-chip ${selectedMonth === id ? 'is-on' : ''}`}
                        aria-pressed={selectedMonth === id}
                        onClick={() => setMonth(id)}
                      >
                        {id === ALL_MONTHS ? 'Všechny měsíce' : formatMonth(id)}
                      </button>
                    ))}
                  </div>
                  <div className="deals-chips" role="group" aria-label="Řazení">
                    {(['price', 'date'] as const).map((id) => (
                      <button
                        type="button"
                        key={id}
                        className={`deals-chip ${sortBy === id ? 'is-on' : ''}`}
                        aria-pressed={sortBy === id}
                        onClick={() => setSortBy(id)}
                      >
                        {id === 'price' ? 'Podle ceny' : 'Podle data'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {cheapFares.length === 0 ? (
                <div className="deals-empty">
                  Teď žádný přímý let z Prahy nestojí {maxPrice} Kč nebo méně. Ceny se mění každý den a při výprodejích
                  aerolinek spadnou i pod tuto hranici; do té doby jsou níže nejlevnější last minute lety a nejlevnější let
                  do každé destinace.
                </div>
              ) : (
                <>
                  <div className="deals-grid">
                    {(showAll ? cheapFares : cheapFares.slice(0, MAX_SHOWN)).map((fare) => (
                      <FlightCard
                        key={`${fare.carrier}|${fare.to}|${fare.date}`}
                        fare={fare}
                        airport={airport(fare.to)}
                        today={today}
                        best={fare === bestCheap}
                      />
                    ))}
                  </div>
                  {!showAll && cheapFares.length > MAX_SHOWN && (
                    <button type="button" className="deals-chip flights-more" onClick={() => setShowAll(true)}>
                      Zobrazit všech {formatFlightCount(cheapFares.length)}
                    </button>
                  )}
                </>
              )}
            </section>

            <section className="deals-category" id="last-minute">
              <div className="deals-category-heading">
                <div>
                  <h2>Last minute</h2>
                  <p>Odlet do {LAST_MINUTE_DAYS} dní · nejlevnější let do každé destinace, bez ohledu na cenu</p>
                </div>
                <span className="deals-count">{formatFlightCount(lastMinute.length)}</span>
              </div>
              {lastMinute.length === 0 ? (
                <div className="deals-empty">V příštích {LAST_MINUTE_DAYS} dnech teď nic volného není.</div>
              ) : (
                <div className="deals-grid">
                  {lastMinute.map((fare) => (
                    <FlightCard
                      key={`${fare.carrier}|${fare.to}|${fare.date}`}
                      fare={fare}
                      airport={airport(fare.to)}
                      today={today}
                      best={fare === bestLastMinute}
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="deals-category" id="destinace">
              <div className="deals-category-heading">
                <div>
                  <h2>Nejlevnější let do každé destinace</h2>
                  <p>Nejnižší cena v celém kalendáři aerolinky, od nejlevnější destinace</p>
                </div>
                <span className="deals-count">{cheapest.length} destinací</span>
              </div>
              <div className="flights-table-wrap">
                <table className="flights-table">
                  <thead>
                    <tr>
                      <th scope="col">Destinace</th>
                      <th scope="col">Aerolinka</th>
                      <th scope="col">Nejlevnější den</th>
                      <th scope="col" className="flights-table-price">Cena</th>
                      <th scope="col"><span className="sr-only">Odkaz</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {cheapest.map((fare) => (
                      <tr key={`${fare.carrier}|${fare.to}`} className={fare.price <= maxPrice ? 'is-under' : ''}>
                        <th scope="row">
                          {placeName(fare.to)}
                          <span>{airport(fare.to)?.country} · {fare.to}</span>
                        </th>
                        <td><CarrierBadge carrier={fare.carrier} /></td>
                        <td>{formatDate(fare.date)} <span className="flights-table-time">{formatTime(fare.departure)}</span></td>
                        <td className="flights-table-price">{formatPrice(fare.price)}</td>
                        <td><a className="deal-link" href={fare.url} target="_blank" rel="noreferrer">Vybrat <span aria-hidden="true">↗</span></a></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
      <SitePromo />
      </div>

      <footer className="deals-footer">
        <SiteNav current="letenky" />
        <p>
          Ceny pocházejí z veřejných cenových kalendářů Ryanairu a Wizz Air{data ? ` (stav k ${formatDay(data.generatedAt)})` : ''} a
          jsou to nejnižší ceny dne pro jednoho dospělého bez zavazadla do podpalubí a bez výběru sedadla. Aerolinky je
          mění i během dne, konečnou cenu ukáže až rezervace.
        </p>
        <p>
          Wizz Air uvádí běžné ceny, ne levnější ceny pro členy Wizz Discount Clubu. Lety s přestupem se nezobrazují.
        </p>
      </footer>
    </div>
  )
}
