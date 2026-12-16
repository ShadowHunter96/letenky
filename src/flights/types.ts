export type CarrierId = 'ryanair' | 'wizzair'

export type Fare = {
  carrier: CarrierId
  from: string
  to: string
  /** Day of departure, YYYY-MM-DD in local time of the departure airport. */
  date: string
  /** Local departure time, YYYY-MM-DDTHH:MM. */
  departure: string
  arrival: string | null
  price: number
  currency: string
  url: string
}

export type Airport = { name: string; countryCode: string; country: string }

export type CarrierStatus = {
  id: CarrierId
  name: string
  sourceUrl: string
  ok: boolean
  fetchedAt: string | null
  destinations: number
  error?: string
}

export type FlightsData = {
  generatedAt: string
  origin: string
  maxPrice: number
  carriers: CarrierStatus[]
  airports: Record<string, Airport>
  /** Every day with a fare at or under maxPrice, cheapest first. */
  fares: Fare[]
  /** The cheapest fare to every destination departing in the next two weeks, whatever the price. */
  lastMinute: Fare[]
  /** The cheapest fare to every destination, whatever the price. */
  cheapest: Fare[]
}
