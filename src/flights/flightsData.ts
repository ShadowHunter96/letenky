import type { CarrierId, Fare } from './types'

export const LAST_MINUTE_DAYS = 14

export const CARRIERS: { id: CarrierId; name: string; linkLabel: string }[] = [
  { id: 'ryanair', name: 'Ryanair', linkLabel: 'Vybrat let na ryanair.com' },
  { id: 'wizzair', name: 'Wizz Air', linkLabel: 'Vybrat let na wizzair.com' },
]

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Today in Prague as YYYY-MM-DD; fare dates are local to the departure airport. */
export function todayIso(now = new Date()) {
  return now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' })
}

export function daysUntil(date: string, today: string) {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / MS_PER_DAY)
}

export function isLastMinute(fare: Fare, today: string) {
  const days = daysUntil(fare.date, today)
  return days >= 0 && days <= LAST_MINUTE_DAYS
}

/** Fares that have not departed yet; a saved file can be a few days old. */
export function upcomingFares(fares: Fare[], today: string) {
  return fares.filter((fare) => fare.date >= today)
}

export function cheapestFare(fares: Fare[]) {
  return fares.reduce<Fare | null>((best, fare) => (!best || fare.price < best.price ? fare : best), null)
}

export function sortFares(fares: Fare[], by: 'price' | 'date') {
  return [...fares].sort((a, b) => by === 'price'
    ? a.price - b.price || a.departure.localeCompare(b.departure)
    : a.departure.localeCompare(b.departure) || a.price - b.price)
}

/** Months (YYYY-MM) that have at least one fare, in calendar order. */
export function fareMonths(fares: Fare[]) {
  return [...new Set(fares.map((fare) => fare.date.slice(0, 7)))].sort()
}

export function formatPrice(price: number) {
  return `${Math.round(price).toLocaleString('cs-CZ')} Kč`
}

const dayFormat = new Intl.DateTimeFormat('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' })
const monthFormat = new Intl.DateTimeFormat('cs-CZ', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "so 16. 1." */
export function formatDate(date: string) {
  return dayFormat.format(new Date(`${date}T00:00:00Z`))
}

/** "leden 2027" */
export function formatMonth(month: string) {
  return monthFormat.format(new Date(`${month}-01T00:00:00Z`))
}

export function formatTime(dateTime: string | null) {
  return dateTime ? dateTime.slice(11, 16) : ''
}

/** "dnes", "zítra", "za 3 dny", "za 12 dní" */
export function formatDaysUntil(date: string, today: string) {
  const days = daysUntil(date, today)
  if (days <= 0) return 'dnes'
  if (days === 1) return 'zítra'
  return days < 5 ? `za ${days} dny` : `za ${days} dní`
}

/** "1 let", "2 lety", "5 letů" */
export function formatFlightCount(count: number) {
  if (count === 1) return '1 let'
  return count >= 2 && count <= 4 ? `${count} lety` : `${count} letů`
}

export function formatDay(iso: string) {
  return new Date(iso).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Prague' })
}
