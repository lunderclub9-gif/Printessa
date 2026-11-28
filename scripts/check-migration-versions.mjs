import fs from 'node:fs'
import path from 'node:path'

const directory = path.resolve('supabase/migrations')
if (!fs.existsSync(directory)) {
  console.error('[migrations] Directory not found: supabase/migrations')
  process.exit(1)
}

const files = fs.readdirSync(directory).filter((file) => file.endsWith('.sql')).sort()
const versions = new Map()
let failed = false
let previousVersion = ''

for (const file of files) {
  const match = /^(\\d{14})_.+\\.sql$/.exec(file)
  if (!match) {
    console.error(`::error file=supabase/migrations/${file}::Migration filename must start with a unique 14-digit timestamp followed by an underscore.`)
    failed = true
    continue
  }

  const version = match[1]
  const duplicate = versions.get(version)
  if (duplicate) {
    console.error(`::error file=supabase/migrations/${file}::Duplicate migration version ${version}; also used by ${duplicate}.`)
    failed = true
  } else {
    versions.set(version, file)
  }
  if (previousVersion && version < previousVersion) {
    console.error(`::error file=supabase/migrations/${file}::Migration timestamps are not in chronological order.`)
    failed = true
  }
  previousVersion = version
}

if (failed) process.exit(1)
console.log(`[migrations] Validated ${files.length} migration filenames: unique 14-digit versions in chronological order.`)
