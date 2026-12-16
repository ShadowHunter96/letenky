import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fareMonths, formatDaysUntil, formatFlightCount, formatPrice, isLastMinute, sortFares, todayIso, upcomingFares } from '../src/flights/flightsData.ts'
import type { Fare } from '../src/flights/types.ts'

function fare(to: string, date: string, price: number, time = '10:00'): Fare {
  return { carrier: 'ryanair', from: 'PRG', to, date, departure: `${date}T${time}`, arrival: null, price, currency: 'CZK', url: '' }
}

const today = '2026-12-13'

test('last minute means departing within two weeks', () => {
  assert.equal(isLastMinute(fare('BUD', '2026-12-13', 1), today), true)
  assert.equal(isLastMinute(fare('BUD', '2026-12-27', 1), today), true)
  assert.equal(isLastMinute(fare('BUD', '2026-12-28', 1), today), false)
})

test('departed fares are hidden and fares sort by price or date', () => {
  const fares = [fare('BUD', '2026-12-12', 100), fare('STN', '2027-01-05', 280), fare('KRK', '2026-12-20', 290)]
  const upcoming = upcomingFares(fares, today)
  assert.deepEqual(sortFares(upcoming, 'price').map((item) => item.to), ['STN', 'KRK'])
  assert.deepEqual(sortFares(upcoming, 'date').map((item) => item.to), ['KRK', 'STN'])
  assert.deepEqual(fareMonths(upcoming), ['2026-12', '2027-01'])
})

test('Czech wording of prices, counts and days', () => {
  assert.equal(formatPrice(366.96).replace(/\s/g, ' '), '367 Kč')
  assert.deepEqual([1, 3, 5, 0].map(formatFlightCount), ['1 let', '3 lety', '5 letů', '0 letů'])
  assert.deepEqual(['2026-12-13', '2026-12-14', '2026-12-16', '2026-12-25'].map((date) => formatDaysUntil(date, today)),
    ['dnes', 'zítra', 'za 3 dny', 'za 12 dní'])
})

test('today is taken in Prague time', () => {
  assert.equal(todayIso(new Date('2026-12-13T23:30:00Z')), '2026-12-14')
})
