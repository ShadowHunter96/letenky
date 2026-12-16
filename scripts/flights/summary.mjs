// Picks what the page shows out of every day of every airline calendar.

export const LAST_MINUTE_DAYS = 14
const LAST_MINUTE_COUNT = 30

function addDays(iso, days) {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const byPrice = (a, b) => a.price - b.price || a.departure.localeCompare(b.departure) || a.to.localeCompare(b.to)

/** Removes repeated fares (the same flight kept from an earlier run and read again). */
function uniqueFares(fares) {
  const seen = new Map()
  for (const fare of fares) {
    const key = `${fare.carrier}|${fare.to}|${fare.date}`
    if (!seen.has(key) || seen.get(key).price > fare.price) seen.set(key, fare)
  }
  return [...seen.values()]
}

/** The first fare to every destination in a list sorted by price. */
function cheapestPerDestination(sortedFares) {
  const cheapest = new Map()
  for (const fare of sortedFares) {
    if (!cheapest.has(fare.to)) cheapest.set(fare.to, fare)
  }
  return [...cheapest.values()]
}

/**
 * @returns {{ fares: object[], lastMinute: object[], cheapest: object[] }}
 *   fares: every day at or under maxPrice; lastMinute: the cheapest fares departing within
 *   LAST_MINUTE_DAYS whatever their price, one per destination; cheapest: the cheapest fare to every destination.
 */
export function summarizeFares(allFares, { today, maxPrice }) {
  const fares = uniqueFares(allFares).filter((fare) => fare.date >= today).sort(byPrice)
  const lastDay = addDays(today, LAST_MINUTE_DAYS)
  return {
    fares: fares.filter((fare) => fare.price <= maxPrice),
    lastMinute: cheapestPerDestination(fares.filter((fare) => fare.date <= lastDay)).slice(0, LAST_MINUTE_COUNT),
    cheapest: cheapestPerDestination(fares),
  }
}
