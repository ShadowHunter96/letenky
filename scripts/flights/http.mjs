// Airline fare calendars are the same JSON endpoints that the booking pages' calendars call,
// so they are asked like a browser would ask them.
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Fetches a URL with a browser user agent, a timeout and a few retries on network errors,
 * HTTP 429 and 5xx. Other statuses are returned to the caller unchanged.
 * @returns {Promise<{ status: number, text: string }>}
 */
export async function request(url, { method = 'GET', body, headers = {}, attempts = 3 } = {}) {
  let lastError
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, {
        method,
        body,
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json, text/plain, */*', 'Accept-Language': 'cs-CZ,cs;q=0.9', ...headers },
        signal: AbortSignal.timeout(30_000),
      })
      const text = await response.text()
      if (response.status === 429 || response.status >= 500) throw new Error(`HTTP ${response.status} pro ${url}`)
      return { status: response.status, text }
    } catch (error) {
      lastError = error
      if (attempt < attempts) await wait(1500 * attempt)
    }
  }
  throw lastError
}

export async function getJson(url, options) {
  const { status, text } = await request(url, options)
  if (status !== 200) throw new Error(`HTTP ${status} pro ${url}`)
  return JSON.parse(text)
}

/** Runs `task` for every item with at most `limit` running at once, keeping the order of results. */
export async function mapLimit(items, limit, task) {
  const results = new Array(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const index = next++
      results[index] = await task(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

/** First days of `count` months starting with the month of `today` (YYYY-MM-DD). */
export function monthStarts(today, count) {
  const [year, month] = today.split('-').map(Number)
  return Array.from({ length: count }, (_, offset) => {
    const date = new Date(Date.UTC(year, month - 1 + offset, 1))
    return date.toISOString().slice(0, 10)
  })
}

export function roundPrice(value) {
  return Math.round(value * 100) / 100
}
