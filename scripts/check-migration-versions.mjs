import fs from 'node:fs'
import path from 'node:path'

const directory = path.resolve('supabase/migrations')
if (!fs.existsSync(directory)) {
  console.error('[migrations] Directory not found: supabase/migrations')
  process.exit(1)
}

// Supabase orders migrations by the 14-digit timestamp prefix. Sorting by the
// complete filename therefore gives the same order; checking a separately
// sorted list for chronology would be tautological. Validate real UTC dates
// and unique version prefixes instead.
const files = fs.readdirSync(directory).filter((file) => file.endsWith('.sql')).sort()
const versions = new Map()
let failed = false

for (const file of files) {
  const match = /^([0-9]{14})_.+[.]sql$/.exec(file)
  if (!match) {
    console.error(`::error file=supabase/migrations/${file}::Migration filename must start with a valid 14-digit UTC timestamp followed by an underscore.`)
    failed = true
    continue
  }

  const version = match[1]
  const year = Number(version.slice(0, 4))
  const month = Number(version.slice(4, 6))
  const day = Number(version.slice(6, 8))
  const hour = Number(version.slice(8, 10))
  const minute = Number(version.slice(10, 12))
  const second = Number(version.slice(12, 14))
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second))
  const isValidDate = date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
    && date.getUTCHours() === hour
    && date.getUTCMinutes() === minute
    && date.getUTCSeconds() === second
  if (!isValidDate) {
    console.error(`::error file=supabase/migrations/${file}::Invalid UTC timestamp: ${version}.`)
    failed = true
  }

  const duplicate = versions.get(version)
  if (duplicate) {
    console.error(`::error file=supabase/migrations/${file}::Duplicate migration version ${version}; also used by ${duplicate}.`)
    failed = true
  } else {
    versions.set(version, file)
  }
}

if (failed) process.exit(1)
console.log(`[migrations] Validated ${files.length} migration filenames: valid UTC timestamps and unique versions (Supabase applies timestamp order).`)
