// Compares flights.json before and after `npm run update-flights` and writes a message about
// fares under the price limit that were not in the file before. Each fare is announced once.
// Usage: node scripts/flight-alert.mjs <flights.json before> <flights.json after> <message body out>
// In GitHub Actions it sets the step output `count` to the number of new fares.
import { appendFile, readFile, writeFile } from 'node:fs/promises'
import { alertMessage, newCheapFares } from './flights/alert.mjs'

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

const [beforePath, afterPath, bodyPath] = process.argv.slice(2)
const after = await readJson(afterPath)
const fares = after ? newCheapFares(await readJson(beforePath), after) : []
if (fares.length > 0) {
  const message = alertMessage(fares, after)
  await writeFile(bodyPath, message.body)
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `subject=${message.subject}\n`)
  console.log(`${message.subject}\n\n${message.body}`)
} else {
  console.log('Žádné nové lety do limitu.')
}
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `count=${fares.length}\n`)
