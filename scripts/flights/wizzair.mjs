// Wizz Air: the route map and the fare timetable behind the calendar on wizzair.com.
// The API sits under a version number that changes with every release of the website,
// so the current one is read from the website first.
import { getJson, request, roundPrice, wait } from './http.mjs'

export const SOURCE_URL = 'https://www.wizzair.com/cs-cz'
// The timetable answers at most about a month per request.
const WINDOW_DAYS = 30
const WINDOWS = 12
// Wizz Air answers HTTP 503 to everything for a while once it has been asked too often,
// so the calendars are read one at a time with a pause, and a 503 waits out the block.
const PAUSE_MS = 600
const COOLDOWNS_MS = [20_000, 60_000]
// After this many calendars in a row that stayed blocked even after the cooldowns, the rest is not tried.
const MAX_BLOCKED_IN_A_ROW = 3

export function parseWizzVersion(html) {
  const match = html.match(/be\.wizzair\.com\/(\d+\.\d+\.\d+)/)
  if (!match) throw new Error('Na stránce Wizz Air chybí verze API.')
  return match[1]
}

/** Direct routes from `origin` in the map answer; city-wide codes such as LON are left out. */
export function parseWizzRoutes(map, origin) {
  const cities = new Map(map.cities.map((city) => [city.iata, city]))
  const from = cities.get(origin)
  if (!from) return []
  return from.connections
    .filter((connection) => connection.isDirectFlight !== false && !connection.isConnected)
    .map((connection) => cities.get(connection.iata))
    .filter((city) => city && city.mac !== city.iata)
    .map((city) => ({
      code: city.iata,
      name: city.shortName.replace(/\s+/g, ' ').trim(),
      countryCode: city.countryCode?.toUpperCase() ?? '',
    }))
}

export function bookingUrl(origin, destination, date) {
  return `https://www.wizzair.com/cs-cz/booking/select-flight/${origin}/${destination}/${date}/null/1/0/0/null`
}

/** Days with a regular fare from a timetable answer; days marked checkPrice have no price yet. */
export function parseWizzTimetable(answer) {
  return (answer?.outboundFlights ?? [])
    .filter((day) => day.priceType === 'price' && day.price?.amount > 0)
    .map((day) => {
      const date = day.departureDate.slice(0, 10)
      const departure = [...(day.departureDates ?? [])].sort()[0] ?? day.departureDate
      return {
        carrier: 'wizzair',
        from: day.departureStation,
        to: day.arrivalStation,
        date,
        departure: departure.slice(0, 16),
        arrival: null,
        price: roundPrice(day.price.amount),
        currency: day.price.currencyCode,
        url: bookingUrl(day.departureStation, day.arrivalStation, date),
      }
    })
}

function addDays(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const isBlocked = (error) => /HTTP (429|5\d\d)/.test(error.message)

/**
 * Reads one 30-day calendar. Returns null for a window past the published timetable.
 * A blocked answer (429, 5xx) is tried again after each cooldown.
 */
export async function fetchWizzWindow(api, headers, origin, destination, start, { send = request, sleep = wait } = {}) {
  const body = JSON.stringify({
    flightList: [{ departureStation: origin, arrivalStation: destination, from: start, to: addDays(start, WINDOW_DAYS - 1) }],
    priceType: 'regular', adultCount: 1, childCount: 0, infantCount: 0,
  })
  for (let attempt = 0; ; attempt++) {
    try {
      const { status, text } = await send(`${api}/search/timetable`, {
        method: 'POST', body, headers: { ...headers, 'Content-Type': 'application/json' },
      })
      // A window past the published timetable is answered with a validation error, not a failure.
      if (status === 400) return null
      if (status !== 200) throw new Error(`HTTP ${status}`)
      return parseWizzTimetable(JSON.parse(text))
    } catch (error) {
      if (!isBlocked(error) || attempt >= COOLDOWNS_MS.length) throw error
      console.warn(`Wizz Air ${origin}→${destination} od ${start}: ${error.message}, další pokus za ${COOLDOWNS_MS[attempt] / 1000} s.`)
      await sleep(COOLDOWNS_MS[attempt])
    }
  }
}

/** Reads every destination's calendars for a year ahead, one request at a time. */
export async function readWizzCalendars(api, headers, origin, destinations, today, deps = {}) {
  const sleep = deps.sleep ?? wait
  const windows = Array.from({ length: WINDOWS }, (_, index) => addDays(today, index * WINDOW_DAYS))
  const fares = []
  let asked = 0
  let failed = 0
  let blockedInARow = 0
  for (const destination of destinations) {
    for (const start of windows) {
      if (asked > 0) await sleep(PAUSE_MS)
      asked++
      try {
        const days = await fetchWizzWindow(api, headers, origin, destination.code, start, deps)
        blockedInARow = 0
        // Later windows lie even further past the published timetable.
        if (days === null) break
        fares.push(...days)
      } catch (error) {
        failed++
        console.warn(`Wizz Air ${origin}→${destination.code} od ${start}: ${error.message}`)
        if (isBlocked(error) && ++blockedInARow >= MAX_BLOCKED_IN_A_ROW) {
          throw new Error(`Wizz Air blokuje dotazy (${error.message}), načteno ${asked - failed} kalendářů.`)
        }
      }
    }
  }
  if (failed > asked / 2) throw new Error(`Nepodařilo se načíst ${failed} z ${asked} kalendářů.`)
  return { fares: fares.filter((fare) => fare.date >= today), failed }
}

export async function scrapeWizzair(origin, today) {
  const page = await request(SOURCE_URL, { headers: { Accept: 'text/html' } })
  const api = `https://be.wizzair.com/${parseWizzVersion(page.text)}/Api`
  const headers = { Origin: 'https://www.wizzair.com', Referer: SOURCE_URL }
  const destinations = parseWizzRoutes(await getJson(`${api}/asset/map?languageCode=cs-cz`, { headers }), origin)
  if (destinations.length === 0) throw new Error('Wizz Air nevrátil žádné destinace.')
  const { fares, failed } = await readWizzCalendars(api, headers, origin, destinations, today)
  return { destinations, fares, failed }
}
