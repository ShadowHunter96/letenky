// Collects the cheapest one-way flights from Prague into public/data/flights.json.
// Run with `npm run update-flights`. An airline that cannot be read keeps its previously saved fares.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { summarizeFares } from './flights/summary.mjs'
import { scrapeRyanair, SOURCE_URL as RYANAIR_URL } from './flights/ryanair.mjs'
import { scrapeWizzair, SOURCE_URL as WIZZAIR_URL } from './flights/wizzair.mjs'

const DATA_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '../public/data/flights.json')
const ORIGIN = 'PRG'
const MAX_PRICE = 300
const CARRIERS = [
  { id: 'ryanair', name: 'Ryanair', sourceUrl: RYANAIR_URL, scrape: scrapeRyanair },
  { id: 'wizzair', name: 'Wizz Air', sourceUrl: WIZZAIR_URL, scrape: scrapeWizzair },
]

async function readPrevious() {
  try {
    return JSON.parse(await readFile(DATA_FILE, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return { carriers: [], airports: {}, fares: [], lastMinute: [], cheapest: [] }
    throw error
  }
}

const previous = await readPrevious()
const now = new Date()
// Fare dates are local to Prague, so "today" is too.
const today = now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' })
const carriers = []
const fares = []
const airports = new Map()

for (const { id, name, sourceUrl, scrape } of CARRIERS) {
  try {
    const result = await scrape(ORIGIN, today)
    if (result.fares.length === 0) throw new Error('Kalendáře neobsahovaly žádné ceny.')
    for (const destination of result.destinations) {
      // Wizz Air names airports in Czech, Ryanair partly in English, so a Czech name wins.
      if (!airports.has(destination.code) || id === 'wizzair') airports.set(destination.code, destination)
    }
    fares.push(...result.fares)
    carriers.push({ id, name, sourceUrl, ok: true, fetchedAt: now.toISOString(), destinations: result.destinations.length })
    console.log(`${name}: ${result.destinations.length} destinací, ${result.fares.length} dní s cenou${result.failed ? `, ${result.failed} kalendářů selhalo` : ''}.`)
  } catch (error) {
    const last = previous.carriers.find((carrier) => carrier.id === id)
    const kept = [...previous.fares, ...previous.lastMinute, ...previous.cheapest]
      .filter((fare) => fare.carrier === id && fare.date >= today)
    fares.push(...kept)
    carriers.push({ id, name, sourceUrl, ok: false, fetchedAt: last?.fetchedAt ?? null, destinations: last?.destinations ?? 0, error: error.message })
    console.warn(`::warning::${name}: ceny se nepodařilo načíst (${error.message}). Zůstávají poslední uložené.`)
  }
}

if (carriers.every((carrier) => !carrier.ok)) {
  console.error('::error::Nepodařilo se načíst ceny žádné aerolinky, soubor zůstává beze změny.')
  process.exit(1)
}

for (const [code, airport] of Object.entries(previous.airports ?? {})) {
  if (!airports.has(code)) airports.set(code, { code, ...airport })
}
const summary = summarizeFares(fares, { today, maxPrice: MAX_PRICE })
const countries = new Intl.DisplayNames(['cs'], { type: 'region' })
const usedCodes = new Set([...summary.fares, ...summary.lastMinute, ...summary.cheapest].map((fare) => fare.to))
const airportEntries = [...usedCodes].sort().map((code) => {
  const airport = airports.get(code)
  const countryCode = airport?.countryCode ?? ''
  return [code, { name: airport?.name ?? code, countryCode, country: airport?.country ?? (countryCode ? countries.of(countryCode) : '') }]
})

const list = (items) => items.length ? `[\n${items.map((item) => `    ${JSON.stringify(item)}`).join(',\n')}\n  ]` : '[]'
await mkdir(dirname(DATA_FILE), { recursive: true })
await writeFile(DATA_FILE, `{
  "generatedAt": ${JSON.stringify(now.toISOString())},
  "origin": ${JSON.stringify(ORIGIN)},
  "maxPrice": ${MAX_PRICE},
  "carriers": ${JSON.stringify(carriers)},
  "airports": ${JSON.stringify(Object.fromEntries(airportEntries))},
  "fares": ${list(summary.fares)},
  "lastMinute": ${list(summary.lastMinute)},
  "cheapest": ${list(summary.cheapest)}
}
`)
console.log(`Uloženo ${summary.fares.length} letů do ${MAX_PRICE} Kč, ${summary.lastMinute.length} last minute a ${summary.cheapest.length} destinací.`)
if (carriers.some((carrier) => !carrier.ok)) process.exitCode = 1
