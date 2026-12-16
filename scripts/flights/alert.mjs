// Which fares under the price limit are new since the last run, and the notification about them.

const fareKey = (fare) => `${fare.carrier}|${fare.to}|${fare.date}`
const CARRIER_NAMES = { ryanair: 'Ryanair', wizzair: 'Wizz Air' }

/** Fares at or under the limit in `after` that `before` did not list at or under the limit. */
export function newCheapFares(before, after) {
  const known = new Set((before?.fares ?? []).map(fareKey))
  return (after.fares ?? []).filter((fare) => fare.price <= after.maxPrice && !known.has(fareKey(fare)))
}

export function alertMessage(fares, data) {
  const dayFormat = new Intl.DateTimeFormat('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })
  const lines = fares.map((fare) => {
    const airport = data.airports?.[fare.to]
    const place = airport ? `${airport.name} (${airport.country})` : fare.to
    const day = dayFormat.format(new Date(`${fare.date}T00:00:00Z`))
    return `- ${Math.round(fare.price)} Kč · ${fare.from} → ${place} · ${day} v ${fare.departure.slice(11, 16)} · ${CARRIER_NAMES[fare.carrier] ?? fare.carrier}\n  ${fare.url}`
  })
  const count = fares.length
  const noun = count === 1 ? 'nový let' : count <= 4 ? 'nové lety' : 'nových letů'
  return {
    subject: `Letenky z Prahy: ${count} ${noun} do ${data.maxPrice} Kč`,
    body: `Objevily se jednosměrné lety z Prahy do ${data.maxPrice} Kč:\n\n${lines.join('\n')}\n\n`
      + 'Ceny se mohou během dne změnit, konečnou cenu ukáže až rezervace.\n'
      + 'Přehled všech letů: https://shadowhunter96.github.io/letenky/\n',
  }
}
