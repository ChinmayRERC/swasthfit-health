// Writes muscles.json (which muscles glow in each animation) from the app's library: yoga and Basics.
//   npx esbuild ../../src/lib/library.ts --bundle --format=esm --outfile=/tmp/library.mjs && node muscles.mjs /tmp/library.mjs
import { writeFileSync } from 'node:fs'
const { YOGA, WORKOUTS } = await import(process.argv[2])
writeFileSync(new URL('muscles.json', import.meta.url), JSON.stringify(Object.fromEntries([...YOGA, ...WORKOUTS].map((e) => [e.id, [e.primary, e.secondary]])), null, 1) + '\n')
