import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alertMessage, newCheapFares } from '../scripts/flights/alert.mjs'
import { monthStarts } from '../scripts/flights/http.mjs'
import { parseRyanairDays, parseRyanairRoutes } from '../scripts/flights/ryanair.mjs'
import { summarizeFares } from '../scripts/flights/summary.mjs'
import { parseWizzRoutes, parseWizzTimetable, parseWizzVersion, readWizzCalendars } from '../scripts/flights/wizzair.mjs'

const price = (value) => ({ value, currencyCode: 'CZK' })

test('Ryanair calendar keeps only bookable days, with times and a booking link', () => {
  const answer = {
    outbound: {
      fares: [
        { day: '2027-01-15', departureDate: null, arrivalDate: null, price: null, soldOut: false, unavailable: true },
        { day: '2027-01-16', departureDate: '2027-01-16T15:30:00', arrivalDate: '2027-01-16T16:45:00', price: price(366.96), soldOut: false, unavailable: false },
        { day: '2027-01-17', departureDate: '2027-01-17T15:30:00', arrivalDate: '2027-01-17T16:45:00', price: price(400), soldOut: true, unavailable: false },
      ],
    },
  }
  const fares = parseRyanairDays(answer, 'PRG', 'BUD')
  assert.equal(fares.length, 1)
  assert.deepEqual({ ...fares[0], url: undefined }, {
    carrier: 'ryanair', from: 'PRG', to: 'BUD', date: '2027-01-16', departure: '2027-01-16T15:30', arrival: '2027-01-16T16:45',
    price: 366.96, currency: 'CZK', url: undefined,
  })
  assert.match(fares[0].url, /dateOut=2027-01-16&isReturn=false&originIata=PRG&destinationIata=BUD/)
})

test('Ryanair routes leave out connecting flights and other operators', () => {
  const airport = (code) => ({ code, name: code, country: { code: 'it' } })
  const routes = parseRyanairRoutes([
    { arrivalAirport: airport('BGY'), operator: 'FR' },
    { arrivalAirport: airport('FCO'), operator: 'FR', connectingAirport: { code: 'STN' } },
    { arrivalAirport: airport('VIE'), operator: 'OS' },
  ])
  assert.deepEqual(routes, [{ code: 'BGY', name: 'BGY', countryCode: 'IT' }])
})

test('Wizz Air version is read from the website and city-wide codes are skipped', () => {
  assert.equal(parseWizzVersion('<link href="https://be.wizzair.com/29.31.1/Api">'), '29.31.1')
  assert.throws(() => parseWizzVersion('<html></html>'))
  const map = {
    cities: [
      { iata: 'PRG', mac: null, shortName: 'Praha', countryCode: 'CZ', connections: [{ iata: 'LTN' }, { iata: 'LON' }, { iata: 'SOF', isConnected: true }] },
      { iata: 'LTN', mac: 'LON', shortName: 'Londýn  Luton\n', countryCode: 'GB', connections: [] },
      { iata: 'LON', mac: 'LON', shortName: 'Londýn (všechna letiště)', countryCode: 'GB', connections: [] },
      { iata: 'SOF', mac: null, shortName: 'Sofie', countryCode: 'BG', connections: [] },
    ],
  }
  assert.deepEqual(parseWizzRoutes(map, 'PRG'), [{ code: 'LTN', name: 'Londýn Luton', countryCode: 'GB' }])
})

test('Wizz Air timetable keeps priced days and the earliest flight of the day', () => {
  const day = (date, priceType, amount, times) => ({
    departureStation: 'PRG', arrivalStation: 'SOF', departureDate: `${date}T00:00:00`, priceType,
    price: { amount, currencyCode: 'CZK' }, departureDates: times,
  })
  const fares = parseWizzTimetable({
    outboundFlights: [
      day('2027-01-01', 'price', 279, ['2027-01-01T20:40:00', '2027-01-01T06:10:00']),
      day('2027-01-02', 'checkPrice', 0, ['2027-01-02T12:50:00']),
    ],
  })
  assert.equal(fares.length, 1)
  assert.equal(fares[0].departure, '2027-01-01T06:10')
  assert.equal(fares[0].price, 279)
  assert.equal(fares[0].url, 'https://www.wizzair.com/cs-cz/booking/select-flight/PRG/SOF/2027-01-01/null/1/0/0/null')
})

test('summary keeps fares under the limit, last minute and the cheapest fare per destination', () => {
  const fare = (carrier, to, date, price) => ({ carrier, from: 'PRG', to, date, departure: `${date}T10:00`, arrival: null, price, currency: 'CZK', url: '' })
  const all = [
    fare('ryanair', 'BUD', '2026-12-12', 100), // already departed
    fare('ryanair', 'BUD', '2026-12-20', 450),
    fare('ryanair', 'BUD', '2027-02-01', 250),
    fare('wizzair', 'SOF', '2026-12-15', 900),
    fare('wizzair', 'SOF', '2026-12-16', 800),
    fare('wizzair', 'SOF', '2026-12-16', 800), // kept from the previous run and read again
    fare('ryanair', 'STN', '2027-03-01', 300),
  ]
  const summary = summarizeFares(all, { today: '2026-12-13', maxPrice: 300 })
  assert.deepEqual(summary.fares.map((item) => `${item.to} ${item.price}`), ['BUD 250', 'STN 300'])
  assert.deepEqual(summary.lastMinute.map((item) => `${item.to} ${item.price}`), ['BUD 450', 'SOF 800'])
  assert.deepEqual(summary.cheapest.map((item) => `${item.to} ${item.price}`), ['BUD 250', 'STN 300', 'SOF 800'])
})

test('month starts roll over the year', () => {
  assert.deepEqual(monthStarts('2026-12-13', 3), ['2026-12-01', '2027-01-01', '2027-02-01'])
})

test('alert lists only fares under the limit that were not there before', () => {
  const fare = (to, date, price) => ({ carrier: 'ryanair', from: 'PRG', to, date, departure: `${date}T06:50`, arrival: null, price, currency: 'CZK', url: `https://example.test/${to}` })
  const before = { maxPrice: 300, fares: [fare('BUD', '2027-01-16', 290)] }
  const after = { maxPrice: 300, airports: { GDN: { name: 'Gdansk', countryCode: 'PL', country: 'Polsko' } }, fares: [fare('BUD', '2027-01-16', 280), fare('GDN', '2027-01-23', 244.8)] }
  const fresh = newCheapFares(before, after)
  assert.deepEqual(fresh.map((item) => item.to), ['GDN'])
  assert.equal(newCheapFares(null, after).length, 2)
  const message = alertMessage(fresh, after)
  assert.equal(message.subject, 'Letenky z Prahy: 1 nový let do 300 Kč')
  assert.match(message.body, /245 Kč · PRG → Gdansk \(Polsko\) · .*23\. 1\. 2027 v 06:50 · Ryanair\n  https:\/\/example\.test\/GDN/)
})

const wizzDay = (to, date, amount) => ({
  departureStation: 'PRG', arrivalStation: to, departureDate: `${date}T00:00:00`, departureDates: [`${date}T07:10:00`],
  priceType: 'price', price: { amount, currencyCode: 'CZK' },
})

test('Wizz Air waits out a 503 block and stops a route at the end of its timetable', async () => {
  const sleeps = []
  let calls = 0
  const send = async (url, { body }) => {
    calls++
    const { flightList: [{ from }] } = JSON.parse(body)
    if (calls === 2) throw new Error(`HTTP 503 pro ${url}`)
    if (from > '2027-01-01') return { status: 400, text: '{}' }
    return { status: 200, text: JSON.stringify({ outboundFlights: [wizzDay('SOF', from, 299)] }) }
  }
  const result = await readWizzCalendars('api', {}, 'PRG', [{ code: 'SOF' }], '2026-12-16', { send, sleep: async (ms) => { sleeps.push(ms) } })
  assert.equal(result.failed, 0)
  assert.deepEqual(result.fares.map((fare) => fare.date), ['2026-12-16'])
  // window 1, blocked retry of window 2 after a cooldown, window 2 past the timetable, nothing further
  assert.equal(calls, 3)
  assert.ok(sleeps.includes(20_000))
})

test('Wizz Air gives up when the block outlasts the cooldowns', async () => {
  let calls = 0
  const send = async (url) => { calls++; throw new Error(`HTTP 503 pro ${url}`) }
  const destinations = [{ code: 'SOF' }, { code: 'BCN' }]
  await assert.rejects(
    readWizzCalendars('api', {}, 'PRG', destinations, '2026-12-16', { send, sleep: async () => {} }),
    /blokuje/,
  )
  // three windows, each tried once and after both cooldowns
  assert.equal(calls, 9)
})
