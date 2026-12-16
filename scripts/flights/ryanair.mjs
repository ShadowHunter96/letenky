// Ryanair: the destinations from an airport and the cheapest one-way fare for every day of a month,
// read from the endpoints behind the fare calendar on ryanair.com.
import { getJson, mapLimit, monthStarts, roundPrice } from './http.mjs'

export const SOURCE_URL = 'https://www.ryanair.com/cz/cs/levne-lety/praha'
const API = 'https://www.ryanair.com/api'
// Ryanair sells about a year ahead.
const MONTHS = 12

/** Direct Ryanair routes from the routes widget answer; connecting routes are left out. */
export function parseRyanairRoutes(routes) {
  return routes
    .filter((route) => route.operator === 'FR' && !route.connectingAirport && route.arrivalAirport?.code)
    .map(({ arrivalAirport: airport }) => ({
      code: airport.code,
      name: airport.name,
      countryCode: airport.country?.code?.toUpperCase() ?? '',
    }))
}

export function bookingUrl(origin, destination, date) {
  const params = new URLSearchParams({
    adults: '1', teens: '0', children: '0', infants: '0', dateOut: date, isReturn: 'false',
    originIata: origin, destinationIata: destination,
  })
  return `https://www.ryanair.com/cz/cs/trip/flights/select?${params}`
}

/** Days with a bookable fare from a cheapestPerDay answer, one fare per day. */
export function parseRyanairDays(answer, origin, destination) {
  return (answer?.outbound?.fares ?? [])
    .filter((day) => !day.unavailable && !day.soldOut && day.price?.value > 0 && day.departureDate)
    .map((day) => ({
      carrier: 'ryanair',
      from: origin,
      to: destination,
      date: day.day,
      departure: day.departureDate.slice(0, 16),
      arrival: day.arrivalDate?.slice(0, 16) ?? null,
      price: roundPrice(day.price.value),
      currency: day.price.currencyCode,
      url: bookingUrl(origin, destination, day.day),
    }))
}

export async function scrapeRyanair(origin, today) {
  const destinations = parseRyanairRoutes(await getJson(`${API}/views/locate/searchWidget/routes/cs/airport/${origin}`))
  if (destinations.length === 0) throw new Error('Ryanair nevrátil žádné destinace.')
  const months = monthStarts(today, MONTHS)
  const jobs = destinations.flatMap((destination) => months.map((month) => ({ destination, month })))
  let failed = 0
  const results = await mapLimit(jobs, 4, async ({ destination, month }) => {
    const url = `${API}/farfnd/v4/oneWayFares/${origin}/${destination.code}/cheapestPerDay?outboundMonthOfDate=${month}&currency=CZK&market=cs-cz`
    try {
      return parseRyanairDays(await getJson(url), origin, destination.code)
    } catch (error) {
      failed++
      console.warn(`Ryanair ${origin}→${destination.code} ${month.slice(0, 7)}: ${error.message}`)
      return []
    }
  })
  if (failed > jobs.length / 2) throw new Error(`Nepodařilo se načíst ${failed} z ${jobs.length} kalendářů.`)
  return { destinations, fares: results.flat().filter((fare) => fare.date >= today), failed }
}
